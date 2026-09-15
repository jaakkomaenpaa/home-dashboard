package fi.homehub.expomotionhttp

import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.BufferedInputStream
import java.io.BufferedOutputStream
import java.net.ServerSocket
import java.net.Socket
import java.net.SocketException
import java.net.NetworkInterface
import java.nio.charset.StandardCharsets
import java.security.MessageDigest
import java.time.Instant
import java.util.Locale
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import org.json.JSONObject

private const val MOTION_EVENT_NAME = "onMotionDetected"
private const val MOTION_PATH = "/motion-detected"
private const val SECRET_HEADER = "x-home-hub-key"
private const val MAX_HEADER_LINE_BYTES = 8_192
private const val MAX_BODY_BYTES = 4_096
private const val CLIENT_TIMEOUT_MS = 3_000

class InvalidMotionListenerConfigurationException(message: String) : CodedException(message)
class MotionListenerStartException(message: String, cause: Throwable) : CodedException(message, cause)

class ExpoMotionHttpModule : Module() {
  private val lock = Any()
  private var serverSocket: ServerSocket? = null
  private var acceptExecutor: ExecutorService? = null
  private var clientExecutor: ExecutorService? = null
  private var activePort: Int? = null
  private var activeSecret: ByteArray? = null
  private var lastError: String? = null

  override fun definition() = ModuleDefinition {
    Name("ExpoMotionHttp")
    Events(MOTION_EVENT_NAME)

    Function("getStatus") { status() }
    Function("getLocalIpAddress") { getLocalIpAddress() }

    AsyncFunction("start") { port: Int, sharedSecret: String ->
      validateConfiguration(port, sharedSecret)
      synchronized(lock) {
        if (serverSocket?.isClosed == false && activePort == port) {
          activeSecret = sharedSecret.toByteArray(StandardCharsets.UTF_8)
          return@AsyncFunction status()
        }
        stopLocked()
        try {
          val newServerSocket = ServerSocket(port)
          newServerSocket.reuseAddress = true
          serverSocket = newServerSocket
          activePort = port
          activeSecret = sharedSecret.toByteArray(StandardCharsets.UTF_8)
          lastError = null
          acceptExecutor = Executors.newSingleThreadExecutor()
          clientExecutor = Executors.newCachedThreadPool()
          acceptExecutor?.execute { acceptRequests(newServerSocket) }
        } catch (exception: Exception) {
          stopLocked()
          lastError = "Unable to listen on port $port"
          throw MotionListenerStartException(lastError!!, exception)
        }
      }
      status()
    }

    AsyncFunction("stop") {
      synchronized(lock) { stopLocked() }
      status()
    }

    OnDestroy { synchronized(lock) { stopLocked() } }
  }

  private fun validateConfiguration(port: Int, sharedSecret: String) {
    if (port !in 1..65_535) {
      throw InvalidMotionListenerConfigurationException("Motion listener port must be between 1 and 65535")
    }
    if (sharedSecret.isBlank()) {
      throw InvalidMotionListenerConfigurationException("Motion listener shared secret must not be blank")
    }
  }

  private fun acceptRequests(socket: ServerSocket) {
    while (!socket.isClosed) {
      try {
        val client = socket.accept()
        clientExecutor?.execute { handleClient(client) } ?: client.close()
      } catch (exception: SocketException) {
        if (!socket.isClosed) recordServerError("Motion listener socket failed")
      } catch (_: Exception) {
        recordServerError("Motion listener failed to accept a request")
      }
    }
  }

  private fun handleClient(socket: Socket) {
    socket.use { client ->
      try {
        client.soTimeout = CLIENT_TIMEOUT_MS
        val input = BufferedInputStream(client.getInputStream())
        val output = BufferedOutputStream(client.getOutputStream())
        val requestLine = readHttpLine(input) ?: return
        val requestParts = requestLine.split(' ')
        if (requestParts.size != 3) {
          writeResponse(output, 400, "Bad Request")
          return
        }

        val headers = readHeaders(input)
        val method = requestParts[0]
        val path = requestParts[1].substringBefore('?')
        when {
          path != MOTION_PATH -> writeResponse(output, 404, "Not Found")
          method != "POST" -> writeResponse(output, 405, "Method Not Allowed")
          !isAuthorized(headers[SECRET_HEADER]) -> writeResponse(output, 401, "Unauthorized")
          !headers["content-type"].orEmpty().lowercase(Locale.US).startsWith("application/json") ->
            writeResponse(output, 400, "Bad Request")
          else -> handleMotionBody(input, output, headers)
        }
      } catch (_: Exception) {
        try {
          writeResponse(BufferedOutputStream(client.getOutputStream()), 400, "Bad Request")
        } catch (_: Exception) {
          // The client may already have disconnected.
        }
      }
    }
  }

  private fun handleMotionBody(
    input: BufferedInputStream,
    output: BufferedOutputStream,
    headers: Map<String, String>,
  ) {
    val contentLength = headers["content-length"]?.toIntOrNull()
    if (contentLength == null || contentLength !in 1..MAX_BODY_BYTES) {
      writeResponse(output, 400, "Bad Request")
      return
    }
    val bodyBytes = readExactBody(input, contentLength)
    if (bodyBytes == null) {
      writeResponse(output, 400, "Bad Request")
      return
    }
    val body = try {
      JSONObject(String(bodyBytes, StandardCharsets.UTF_8))
    } catch (_: Exception) {
      writeResponse(output, 400, "Bad Request")
      return
    }
    val device = body.optString("device", "").trim()
    if (body.optString("event", "") != "motion_detected" || device.isEmpty()) {
      writeResponse(output, 400, "Bad Request")
      return
    }

    val receivedAt = Instant.now().toString()
    writeResponse(output, 202, "Accepted")
    sendEvent(MOTION_EVENT_NAME, mapOf("device" to device, "receivedAt" to receivedAt))
  }

  private fun readExactBody(input: BufferedInputStream, contentLength: Int): ByteArray? {
    val body = ByteArray(contentLength)
    var offset = 0
    while (offset < contentLength) {
      val bytesRead = input.read(body, offset, contentLength - offset)
      if (bytesRead == -1) return null
      offset += bytesRead
    }
    return body
  }

  private fun readHeaders(input: BufferedInputStream): Map<String, String> {
    val headers = mutableMapOf<String, String>()
    while (true) {
      val line = readHttpLine(input) ?: throw IllegalArgumentException("Incomplete HTTP headers")
      if (line.isEmpty()) return headers
      val separator = line.indexOf(':')
      if (separator <= 0) throw IllegalArgumentException("Invalid HTTP header")
      headers[line.substring(0, separator).trim().lowercase(Locale.US)] =
        line.substring(separator + 1).trim()
    }
  }

  private fun readHttpLine(input: BufferedInputStream): String? {
    val bytes = ArrayList<Byte>()
    while (bytes.size <= MAX_HEADER_LINE_BYTES) {
      val next = input.read()
      if (next == -1) return if (bytes.isEmpty()) null else throw IllegalArgumentException("Incomplete HTTP line")
      if (next == '\n'.code) {
        if (bytes.isNotEmpty() && bytes.last() == '\r'.code.toByte()) bytes.removeAt(bytes.lastIndex)
        return bytes.toByteArray().toString(StandardCharsets.US_ASCII)
      }
      bytes.add(next.toByte())
    }
    throw IllegalArgumentException("HTTP header line is too large")
  }

  private fun isAuthorized(providedSecret: String?): Boolean {
    val expectedSecret = synchronized(lock) { activeSecret?.copyOf() } ?: return false
    val providedBytes = providedSecret?.toByteArray(StandardCharsets.UTF_8) ?: ByteArray(0)
    return MessageDigest.isEqual(expectedSecret, providedBytes)
  }

  private fun writeResponse(output: BufferedOutputStream, statusCode: Int, reason: String) {
    val response = "HTTP/1.1 $statusCode $reason\r\nContent-Length: 0\r\nConnection: close\r\n\r\n"
    output.write(response.toByteArray(StandardCharsets.US_ASCII))
    output.flush()
  }

  private fun recordServerError(message: String) {
    synchronized(lock) { lastError = message }
  }

  private fun status(): Map<String, Any?> = synchronized(lock) {
    mapOf(
      "isRunning" to (serverSocket?.isClosed == false),
      "port" to activePort,
      "lastError" to lastError,
    )
  }

  private fun getLocalIpAddress(): String? = try {
    NetworkInterface.getNetworkInterfaces().toList()
      .flatMap { it.inetAddresses.toList() }
      .firstOrNull { !it.isLoopbackAddress && it.hostAddress?.contains(':') == false }
      ?.hostAddress
  } catch (_: Exception) {
    null
  }

  private fun stopLocked() {
    serverSocket?.close()
    acceptExecutor?.shutdownNow()
    clientExecutor?.shutdownNow()
    serverSocket = null
    acceptExecutor = null
    clientExecutor = null
    activePort = null
    activeSecret?.fill(0)
    activeSecret = null
  }
}
