/**
 * subscribers/mqttSubscriber.js
 * Suscriptor MQTT DUAL: broker local (Docker) + broker público (Wokwi).
 */
const mqtt = require('mqtt');
const pool = require('../config/database');

function conectarBroker(url, broadcast) {
  const client = mqtt.connect(url, {
    clientId: `indusync_${process.pid}_${Math.random().toString(16).slice(2, 7)}`,
    reconnectPeriod: 5000,
  });

  client.on('connect', () => {
    console.log(`[MQTT] Conectado a ${url}`);
    client.subscribe(['indusync/+/telemetria', 'indusync/+/estado', 'indusync/+/metricas']);
  });

  client.on('message', async (topic, payload) => {
    try {
      const d = JSON.parse(payload.toString());
      if (topic.endsWith('/telemetria')) await procesarTelemetria(d, broadcast);
      else if (topic.endsWith('/estado')) await procesarEstado(d);
      else console.log('[MQTT] Métricas edge:', d);
    } catch (err) {
      console.error(`[MQTT] Error en mensaje (${topic}):`, err.message);
    }
  });

  client.on('error', (err) => console.error(`[MQTT] Error en ${url}:`, err.message));
  return client;
}

async function procesarTelemetria(d, broadcast) {
  const id = d.maq || d.id_dispositivo || 'desconocido';
  const ahora = Math.floor(Date.now() / 1000);
  const ts = (d.ts && d.ts > 1500000000 && d.ts < ahora + 60) ? d.ts : ahora;

  await pool.query(
    `INSERT INTO indusync.telemetria (timestamp_lectura, id_dispositivo, payload_raw)
    VALUES (to_timestamp($1), $2, $3::jsonb)
    ON CONFLICT DO NOTHING`,
    [ts, id, JSON.stringify(d)]
  );

  // ← NUEVO: cada lectura refresca la última conexión del equipo.
  // Mientras el ESP32 publique, la tabla del Dashboard dirá "hace X s".
  await pool.query(
    `UPDATE indusync.dispositivos SET ultima_conexion = to_timestamp($1)
    WHERE id_dispositivo = $2`,
    [ts, id]
  );

  if (typeof broadcast === 'function') broadcast({ evento: 'TELEMETRIA', id_dispositivo: id, ...d });

  if (d.alerta) {
    const m = String(d.motivo || '').match(/PRESION|TEMPERATURA|VIBRACION|CORRIENTE/i);
    const tipo = m ? m[0] : 'GENERAL';
    const valor = { PRESION: d.presion, TEMPERATURA: d.temperatura,
                    VIBRACION: d.vibracion, CORRIENTE: d.corriente }[tipo] ?? null;
    const sev = { BAJO: 'BAJA', MEDIO: 'MEDIA', ALTO: 'MEDIA', CRITICO: 'CRITICA' }[d.nivel_riesgo] || 'MEDIA';

    const res = await pool.query(
      `INSERT INTO indusync.alertas (id_dispositivo, tipo_alerta, valor_lectura, descripcion, severidad)
      VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT DO NOTHING
       RETURNING *`,
      [id, tipo, valor, d.motivo || 'Alerta de sensor', sev]
    );
    if (res.rowCount > 0 && typeof broadcast === 'function') broadcast({ evento: 'ALERTA', ...res.rows[0] });
  }
}

async function procesarEstado(d) {
  const id = d.maq || d.id_dispositivo || 'desconocido';
  const ts = (d.ts && d.ts > 1500000000) ? d.ts : Math.floor(Date.now() / 1000);
  await pool.query(
    `UPDATE indusync.dispositivos SET ultima_conexion = to_timestamp($1) WHERE id_dispositivo = $2`,
    [ts, id]
  );
}

function startMqttSubscriber(broadcast) {
  conectarBroker(`mqtt://${process.env.MQTT_BROKER || 'mosquitto'}:${process.env.MQTT_PORT || 1883}`, broadcast);
  conectarBroker('mqtt://broker.mqttdashboard.com:1883', broadcast);
}

module.exports = { startMqttSubscriber };