
require('dotenv').config();

//las librerías externas
const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');

//leerán las variables de entorno)
const authRoutes = require('./routes/auth');
const devicesRoutes = require('./routes/devices');
const alertsRoutes = require('./routes/alerts');
const { startMqttSubscriber } = require('./subscribers/mqttSubscriber');
const mantenimientosRoutes = require('./routes/mantenimientos');

const app = express();
const PORT = process.env.PORT || 3000;

// ============================================================================
// MIDDLEWARE
// ============================================================================
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ============================================================================
// RUTAS REST
// ============================================================================
app.use('/api/auth', authRoutes);
app.use('/api/devices', devicesRoutes);
app.use('/api/alerts', alertsRoutes);
app.use('/api', mantenimientosRoutes);

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'INDUSYNC CONNECT API está funcionando',
    timestamp: new Date().toISOString()
  });
});

// ============================================================================
// TIEMPO REAL — socket.io (único puente al frontend)
// ============================================================================
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true
  }
});

io.on('connection', (socket) => {
  console.log(`🔌 Cliente conectado: ${socket.id}`);
  socket.on('disconnect', () => console.log(`🔌 Cliente desconectado: ${socket.id}`));
});

// ============================================================================
// SUSCRIPTOR MQTT IDEMPOTENTE (único consumidor de telemetría)
//   - Inserta con ON CONFLICT DO NOTHING (absorbe duplicados QoS 1 y del buffer offline)
//   - Emite eventos al frontend vía socket.io
// ============================================================================
startMqttSubscriber((msg) => {
  if (msg.evento === 'TELEMETRIA') io.emit('telemetria', msg);
  if (msg.evento === 'ALERTA')     io.emit('nueva_alerta', msg);
});

// ============================================================================
// ARRANQUE
// ============================================================================
server.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
  console.log(`API Health: http://localhost:${PORT}/api/health`);
  console.log(`Socket.IO listo en el mismo puerto`);
  console.log(`Suscriptor MQTT idempotente activo`);
});
