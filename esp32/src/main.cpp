#include <Arduino.h>
#include <HTTPClient.h>
#include <WiFi.h>
#include <secrets.h>

// Network config
const char* ssid = WIFI_SSID;
const char* password = WIFI_PASSWORD;

// Tablet endpoint
const char* tabletIp = TABLET_IP;
const int tabletPort = TABLET_PORT;

// Hardware pins & timing
#define PIR_PIN 4
const unsigned long COOLDOWN_MS = 30000;
unsigned long lastTriggerTime = 0;

void sendMotionWebhook() {
    if (WiFi.status() == WL_CONNECTED) {
        HTTPClient http;

        String url = "http://" + String(tabletIp) + ":" + String(tabletPort) +
                     "/motion-detected";

        http.begin(url);
        http.addHeader("Content-Type", "application/json");

        String jsonPayload =
            "{\"event\":\"motion_detected\",\"device\":\"esp32_alarm\"}";
        int httpResponseCode = http.POST(jsonPayload);

        if (httpResponseCode > 0) {
            Serial.print("Tablet HTTP Response Code: ");
            Serial.println(httpResponseCode);
        } else {
            Serial.print("HTTP Request Failed. Error code: ");
            Serial.println(httpResponseCode);
        }

        http.end();
    } else {
        Serial.println("Error: Wi-Fi disconnected!");
    }
}

void setup() {
    Serial.begin(115200);
    pinMode(PIR_PIN, INPUT);

    // Connect to wifi
    Serial.print("Connecting to Wi-Fi: ");
    Serial.println(ssid);
    WiFi.begin(ssid, password);

    while (WiFi.status() != WL_CONNECTED) {
        delay(500);
        Serial.print(".");
    }

    Serial.println("\nWi-Fi Connected!");
    Serial.print("ESP32 IP Address: ");
    Serial.println(WiFi.localIP());

    // PIR sensor warm-up period
    Serial.println("Warming up PIR sensor (30 seconds)...");
    delay(30000);
    Serial.println(">>> SYSTEM READY: Monitoring for motion <<<");
}

void loop() {
    int motionState = digitalRead(PIR_PIN);
    unsigned long currentTime = millis();

    // Trigger only if motion is HIGH and cooldown period has elapsed
    if (motionState == HIGH && (currentTime - lastTriggerTime > COOLDOWN_MS)) {
        Serial.println("\nMotion detected! Sending HTTP request to tablet...");

        sendMotionWebhook();

        lastTriggerTime = currentTime;
    }

    delay(200);
}
