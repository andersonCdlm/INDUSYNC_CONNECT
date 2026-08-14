// Suscriptor MQTT idempotente para INDUSYNC CONNECT.
// - Un solo consumidor, un solo escritor.
// - ON CONFLICT DO NOTHING absorbe duplicados de QoS 1 y del buffer offline.
// - Solo notifica al frontend si la inserción fue nueva (rowCount > 0).
const mqtt = require('mqtt');
const { Pool } = require('pg');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

function startMqttSubscriber(broadcast) {
  const client = mqtt.connect(`mqtt://${process.env.MQTT_BROKER}:${process.env.MQTT_PORT}`, {
    clientId: `indusync_manage_${process.pid}`,
    reconnectPeriod: 5000,
  });

  client.on('connect', () => {
    console.log('[MQTT] Conectado al broker');
    client.subscribe(['indusync/+/telemetria', 'indusync/+/estado'], () =>
      console.log('[MQTT] Suscrito a telemetría y estado')
    );
  });

  client.on('message', async (topic, payload) => {
    try {
      const d = JSON.parse(payload.toString());
      if (topic.endsWith('/telemetria')) await procesarTelemetria(d, broadcast);
      else if (topic.endsWith('/estado')) await procesarEstado(d);
    } catch (err) {
      console.error('[MQTT] Error:', err.message);
    }
  });

  return client;
}

async function procesarTelemetria(d, broadcast) {
  const id = d.maq || d.id_dispositivo;

  // Defensa: ignora lecturas con timestamp del futuro (reloj desincronizado del ESP32)
  if (d.ts && d.ts > Math.floor(Date.now() / 1000) + 60) {
    console.warn('[MQTT] Timestamp futuro ignorado:', d.ts, 'en dispositivo', id);
    return;
  }

  // 1) Lectura idempotente (ON CONFLICT DO NOTHING sobre idx_telemetria_dedupe)
  await pool.query(
    `INSERT INTO indusync.telemetria (timestamp_lectura, id_dispositivo, payload_raw)
    VALUES (to_timestamp($1), $2, $3::jsonb)
    ON CONFLICT DO NOTHING`,
    [d.ts, id, JSON.stringify(d)]
  );
  broadcast({ evento: 'TELEMETRIA', ...d });

  // 2) Alerta deduplicada por minuto (idx_alertas_dedupe)
  if (d.alerta) {
    const m = (d.motivo || '').match(/(PRESION|TEMPERATURA|VIBRACION|CORRIENTE)/);
    const tipo = m ? m[1] : 'GENERAL';
    const valor = {
      PRESION: d.presion,
      TEMPERATURA: d.temperatura,
      VIBRACION: d.vibracion,
      CORRIENTE: d.corriente
    }[tipo] ?? null;
    const sev = {
      BAJO: 'BAJA',
      MEDIO: 'MEDIA',
      ALTO: 'ALTA',
      CRITICO: 'CRITICA'
    }[d.nivel_riesgo] || 'MEDIA';

    const res = await pool.query(
      `INSERT INTO indusync.alertas (id_dispositivo, tipo_alerta, valor_lectura, descripcion, severidad)
      VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT DO NOTHING
      RETURNING *`,
      [id, tipo, valor, d.motivo, sev]
    );
    if (res.rowCount > 0) broadcast({ evento: 'ALERTA', ...res.rows[0] });
  }
}

async function procesarEstado(d) {
  await pool.query(
    `UPDATE indusync.dispositivos SET ultima_conexion = to_timestamp($1)
    WHERE id_dispositivo = $2`,
    [d.ts, d.maq || d.id_dispositivo]
  );
}

module.exports = { startMqttSubscriber };