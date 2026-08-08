# pylint: disable=import-error, missing-module-docstring, missing-function-docstring, redefined-outer-name, unspecified-encoding, no-member
# ============================================================================
# INDUSYNC CONNECT - Firmware ESP32 (MicroPython + MQTT)
# Autor: Luis Anderson Tique Pinto - Ficha 2977389
# SENA - Análisis y Desarrollo de Software (2026)
# ============================================================================
# Flujo (Sección 3.8): ESP32 -> MQTT (Mosquitto) -> backend_manage -> PostgreSQL
# Frecuencia de envío: 10 Hz / 100 ms (Ficha Técnica N°1)
# Almacenamiento local en flash con sincronización automática
# (mitigación del riesgo "Dependencia de Conectividad", sección 7.2)
# ============================================================================

import network, time, json, os, math
import onewire, ds18x20
from umqtt.simple import MQTTClient
from machine import I2C, Pin, ADC

# --------------------------- CONFIGURACIÓN ----------------------------------
WIFI_SSID      = "MI_RED_WIFI"
WIFI_PASS      = "MI_CONTRASENA"
BROKER_HOST    = "192.168.0.10"          # IP del PC donde corre Docker
BROKER_PORT    = 1883
ID_DISPOSITIVO = "ESP32-001"             # = indusync.dispositivos (init.sql)
TOPIC          = "indusync/telemetry/{}".format(ID_DISPOSITIVO)
TOPIC_STATUS   = "indusync/status/{}".format(ID_DISPOSITIVO)

FRECUENCIA_HZ  = 10                      # 10 Hz = 100 ms
PERIODO_MS     = int(1000 / FRECUENCIA_HZ)
BUF_FILE       = "buffer.json"           # Almacenamiento local (flash)

# --------------------------- HARDWARE ---------------------------------------
adc_presion   = ADC(Pin(34)); adc_presion.atten(ADC.ATTN_11DB)    # 4-20 mA
adc_corriente = ADC(Pin(35)); adc_corriente.atten(ADC.ATTN_11DB)  # SCT-013

ow   = onewire.OneWire(Pin(4))                                   # DS18B20
ds   = ds18x20.DS18X20(ow)
roms = ds.scan()

i2c = I2C(0, scl=Pin(22), sda=Pin(21), freq=400000)               # MPU6050
MPU = 0x68
i2c.writeto_mem(MPU, 0x6B, b'\x00')                              # Despertar

led = Pin(2, Pin.OUT)

# --------------------------- LECTURA DE SENSORES ----------------------------
def leer_presion_bar():
    raw = adc_presion.read()
    corriente_ma = (raw / 4095) * 25.0                 # escala 0-25 mA (ejemplo)
    return max(0.0, round((corriente_ma - 4.0) * (250.0 / 16.0), 2))   # 0-250 Bar

def leer_corriente_a():
    return round((adc_corriente.read() / 4095) * 100.0, 2)        # 0-100 A

def leer_vibracion_g():
    d  = i2c.readfrom_mem(MPU, 0x3B, 14)      # ±2g -> 16384 LSB/g
    ax = int.from_bytes(d[0:2], 'big', True) / 16384.0
    ay = int.from_bytes(d[2:4], 'big', True) / 16384.0
    az = int.from_bytes(d[4:6], 'big', True) / 16384.0
    return round(math.sqrt(ax*ax + ay*ay + az*az), 3)

# --------------------------- CONECTIVIDAD -----------------------------------
def conectar_wifi():
    wlan = network.WLAN(network.STA_IF)
    wlan.active(True)
    if not wlan.isconnected():
        wlan.connect(WIFI_SSID, WIFI_PASS)
        while not wlan.isconnected():
            time.sleep_ms(500)
    print("WiFi OK:", wlan.ifconfig())

def guardar_en_buffer(payload):
    try:
        with open(BUF_FILE, "a") as f:
            f.write(json.dumps(payload) + "\n")
    except OSError:
        pass

def sincronizar_buffer(client):
    try:
        with open(BUF_FILE) as f:
            lineas = f.readlines()
        for l in lineas:
            client.publish(TOPIC, l.strip())   # reenvía lecturas offline
        os.remove(BUF_FILE)
        print("Buffer sincronizado: {} lecturas".format(len(lineas)))
    except OSError:
        pass

# --------------------------- PROGRAMA PRINCIPAL -----------------------------
conectar_wifi()
client = MQTTClient(ID_DISPOSITIVO, BROKER_HOST, port=BROKER_PORT)
client.set_last_will(TOPIC_STATUS, "OFFLINE", retain=True)
client.connect()
client.publish(TOPIC_STATUS, "EN_LINEA", retain=True)
sincronizar_buffer(client)
print("Conectado al broker:", BROKER_HOST)

ciclo = 0
temp_cache = 0.0
ultimo = time.ticks_ms()

while True:
    # DS18B20 es lento (~750 ms): conversión 1 vez por segundo,
    # lectura 800 ms después (el resto del tiempo usa el último valor)
    if ciclo % 10 == 0 and roms:
        ds.convert_temp()
    if ciclo % 10 == 8 and roms:
        temp_cache = round(ds.read_temp(roms[0]), 2)

    payload = {
        "id_dispositivo": ID_DISPOSITIVO,
        "presion_bar":    leer_presion_bar(),      # umbral: 220 Bar
        "temperatura_c":  temp_cache,              # umbral: 90 °C
        "vibracion_g":    leer_vibracion_g(),      # umbral: 1.5 g
        "corriente_a":    leer_corriente_a(),
        "estado_conexion": "EN_LINEA"
    }

    try:
        client.publish(TOPIC, json.dumps(payload))
        if ciclo % 10 == 0:                        # latido del LED 1 vez/seg
            led.value(not led.value())
    except OSError:
        guardar_en_buffer(payload)                 # sin WiFi -> flash
        try:
            conectar_wifi()
            client = MQTTClient(ID_DISPOSITIVO, BROKER_HOST, port=BROKER_PORT)
            client.connect()
            sincronizar_buffer(client)             # auto-sync al reconectar
        except OSError:
            pass

    # Control de frecuencia 10 Hz
    dt = time.ticks_diff(time.ticks_ms(), ultimo)
    if dt < PERIODO_MS:
        time.sleep_ms(PERIODO_MS - dt)
    ultimo = time.ticks_ms()
    ciclo += 1
