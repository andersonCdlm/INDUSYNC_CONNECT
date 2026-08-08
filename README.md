# INDUSYNC CONNECT 🏗️📡

Plataforma SaaS de IoT y analítica predictiva para el monitoreo en tiempo real
de maquinaria industrial (bombas de concreto), dirigida a Micro, Pequeñas y
Medianas empresas del sector construcción.

**SOLUCIONES INDUSYNC S.A.S.** — Bogotá, Colombia
_SENA — Análisis y Desarrollo de Software — Ficha 2977389_

## 🏗️ Arquitectura (dirigida por eventos)

```
ESP32 (sensores 10 Hz) → MQTT (Mosquitto) → backend_manage (suscriptor Node.js)
→ PostgreSQL → backend_analytics (modelos Python) → WebSockets → React + Grafana
```

## 📁 Estructura del repositorio.👽

| Carpeta              | Servicio                                | Tecnología          |
| -------------------- | --------------------------------------- | ------------------- |
| `frontend/`          | Dashboard de Control de Flota           | React + Vite        |
| `backend_manage/`    | API REST + WebSockets + suscriptor MQTT | Node.js / Express   |
| `backend_analytics/` | Modelos predictivos y KPIs (MTBF/MTTR)  | Python / FastAPI    |
| `db/`                | Esquema de base de datos (`init.sql`)   | PostgreSQL 15       |
| `mosquitto/`         | Broker MQTT (config/data/log)           | Eclipse Mosquitto 2 |
| `grafana/`           | Provisioning y dashboards               | Grafana             |
| `iot_firmware/`      | Firmware ESP32                          | MicroPython + MQTT  |

## 🚀 Levantamiento completo

### Prerrequisitos

- Docker ≥ 24 y Docker Compose ≥ 2

### 1. Variables de entorno

```bash
cp example.env .env
# Edita .env con tus credenciales (DB_USER, DB_PASSWORD, etc.)
```

### 2. Construir y levantar todos los servicios

```bash
docker compose up --build
```

### 3. Verificar

```bash
docker compose ps
```

## 🔌 Servicios y puertos

| Servicio              | URL / Puerto                       |
| --------------------- | ---------------------------------- |
| Frontend (React)      | http://localhost:5173              |
| API backend_manage    | http://localhost:3000              |
| API backend_analytics | http://localhost:8000              |
| PostgreSQL            | localhost:5442 ❌ → localhost:5432 |
| Broker MQTT           | tcp://localhost:1883               |
| Grafana               | http://localhost:3001              |

## 📟 Firmware ESP32

Código en `iot_firmware/esp32_mqtt`. Publica telemetría JSON
(presión, temperatura, vibración) a 10 Hz vía MQTT, con almacenamiento
local (SD/flash) y sincronización automática ante pérdida de conexión.

## 🧪 Pruebas

```bash
cd backend_manage && npm test
cd backend_analytics && python -m pytest
```

## 📄 Contacto

SOLUCIONES INDUSYNC S.A.S. — www.indusync.com.co — Bogotá D.C.
