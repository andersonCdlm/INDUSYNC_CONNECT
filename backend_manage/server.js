const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const http = require('http');
const { Server } = require('socket.io');
const mqtt = require('mqtt');
const authRoutes = require('./routes/auth');
const db = require('./config/database');
const devicesRoutes = require('./routes/devices');
const alertsRoutes = require('./routes/alerts');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rutas
app.use('/api/auth', authRoutes);
app.use('/api/devices', devicesRoutes);
app.use('/api/alerts', alertsRoutes);
// Ruta de prueba
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'INDUSYNC CONNECT API está funcionando',
    timestamp: new Date().toISOString()
  });
});

// ============================================================================
// TIEMPO REAL (Sección 3.8): ESP32 -> Mosquitto -> aquí -> PostgreSQL -> React
// ============================================================================
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: process.env.FRONTEND_URL || 'http://localhost:5173', credentials: true }
});

const MQTT_URL = `mqtt://${process.env.MQTT_BROKER || 'mosquitto'}:${process.env.MQTT_PORT || 1883}`;
const mqttClient = mqtt.connect(MQTT_URL);

mqttClient.on('connect', () => {
  mqttClient.subscribe('indusync/telemetry/+');
  console.log('✅ Suscrito a MQTT: indusync/telemetry/+');
});

mqttClient.on('message', async (topic, message) => {
  try {
    const d = JSON.parse(message.toString());

    // 1) Persistir en la tabla particionada (claves del firmware -> columnas del init.sql)
    await db.query(
      `INSERT INTO indusync.telemetria
         (timestamp_lectura, id_dispositivo, datos_sensores,
          rms_vibracion, temperatura_max, presion_max, corriente_avg, estado_conexion)
       VALUES (NOW(), $1, $2, $3, $4, $5, $6, $7)`,
      [d.id_dispositivo, JSON.stringify(d),
       d.vibracion_g, d.temperatura_c, d.presion_bar, d.corriente_a,
       d.estado_conexion || 'EN_LINEA']
    );

    // 2) Evaluar umbrales de la Ficha Técnica N°1 (220 Bar / 90 °C / 1.5 g)
    const UMBRALES = { PRESION: 220, TEMPERATURA: 90, VIBRACION: 1.5 };
    let tipo = null, valor = 0;
    if (d.presion_bar > UMBRALES.PRESION) { tipo = 'PRESION'; valor = d.presion_bar; }
    else if (d.temperatura_c > UMBRALES.TEMPERATURA) { tipo = 'TEMPERATURA'; valor = d.temperatura_c; }
    else if (d.vibracion_g > UMBRALES.VIBRACION) { tipo = 'VIBRACION'; valor = d.vibracion_g; }

    if (tipo) {
      const r = await db.query(
        `INSERT INTO indusync.alertas (id_dispositivo, tipo_alerta, descripcion, severidad)
         VALUES ($1, $2, $3, 'CRITICA') RETURNING *`,
        [d.id_dispositivo, tipo, `Umbral ${tipo} superado: ${valor}`]
      );
      io.emit('nueva_alerta', r.rows[0]);    // ⚡ alerta al Dashboard en < 5 s
    }

    // 3) Telemetría en vivo al Dashboard
    io.emit('telemetria', d);
  } catch (err) {
    console.error('Error procesando telemetría:', err.message);
  }
});

server.listen(PORT, () => {
  console.log(`✅ Servidor corriendo en http://localhost:${PORT}`);
  console.log(`✅ API Health: http://localhost:${PORT}/api/health`);
});