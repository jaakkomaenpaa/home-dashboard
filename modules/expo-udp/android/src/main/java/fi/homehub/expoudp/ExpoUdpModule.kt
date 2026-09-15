package fi.homehub.expoudp

import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.InetAddress
import java.net.SocketTimeoutException

private const val MAX_UDP_MESSAGE_BYTES = 65_507
private const val DEFAULT_TIMEOUT_MS = 1_500
private const val MAX_TIMEOUT_MS = 30_000

class InvalidUdpRequestException(message: String) : CodedException(message)
class UdpTransportException(message: String, cause: Throwable) : CodedException(message, cause)

class ExpoUdpModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ExpoUdp")

    AsyncFunction("sendUdp") { host: String, port: Int, message: String, timeoutMs: Int? ->
      validateRequest(host, port, message, timeoutMs)
      val resolvedTimeoutMs = timeoutMs ?: DEFAULT_TIMEOUT_MS
      val address = try {
        InetAddress.getByName(host)
      } catch (exception: Exception) {
        throw UdpTransportException("Unable to resolve UDP host", exception)
      }
      val messageBytes = message.toByteArray(Charsets.UTF_8)

      try {
        DatagramSocket().use { socket ->
          socket.soTimeout = resolvedTimeoutMs
          socket.send(DatagramPacket(messageBytes, messageBytes.size, address, port))

          val responseBytes = ByteArray(MAX_UDP_MESSAGE_BYTES)
          val responsePacket = DatagramPacket(responseBytes, responseBytes.size)
          try {
            socket.receive(responsePacket)
          } catch (_: SocketTimeoutException) {
            return@AsyncFunction null
          }

          return@AsyncFunction mapOf(
            "data" to String(responsePacket.data, responsePacket.offset, responsePacket.length, Charsets.UTF_8),
            "host" to responsePacket.address.hostAddress,
            "port" to responsePacket.port,
          )
        }
      } catch (exception: CodedException) {
        throw exception
      } catch (exception: Exception) {
        throw UdpTransportException("UDP transport failed", exception)
      }
    }
  }

  private fun validateRequest(host: String, port: Int, message: String, timeoutMs: Int?) {
    if (host.isBlank()) throw InvalidUdpRequestException("UDP host must not be blank")
    if (port !in 1..65_535) throw InvalidUdpRequestException("UDP port must be between 1 and 65535")
    if (message.isEmpty()) throw InvalidUdpRequestException("UDP message must not be empty")
    if (message.toByteArray(Charsets.UTF_8).size > MAX_UDP_MESSAGE_BYTES) {
      throw InvalidUdpRequestException("UDP message exceeds the maximum datagram size")
    }
    if (timeoutMs != null && timeoutMs !in 1..MAX_TIMEOUT_MS) {
      throw InvalidUdpRequestException("UDP timeout must be between 1 and $MAX_TIMEOUT_MS milliseconds")
    }
  }
}
