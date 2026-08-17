/**
 * subscribers/mqttSubscriber.js
 * Suscriptor MQTT DUAL: broker local (Docker) + broker público (Wokwi).
 * Autor: Luis Anderson Tique Pinto
 *
 * ¿Por qué dos brokers?
 * El simulador Wokwi publica en broker.mqttdashboard.com (sin TLS, funciona
 * siempre para la demo) y nuestro mosquitto local replica la arquitectura
 * productiva. Este módulo se conecta a AMBOS con la misma lógica, así la
 * plataforma recibe telemetría sin importar de dónde venga.
 */
const mqtt = require('mqtt');
const pool = require('../config/database');

// Fábrica de conexiones: la usamos una vez por broker para no repetir código.
function conectarBroker(url, broadcast) {
  const client = mqtt.connect(url, {
    // clientId único por proceso: evita que dos instancias se pisen la sesión
    // (si el broker ve el mismo id, desconecta al anterior y se cae la demo).
    clientId: `indusync_${process.pid}_${Math.random().toString(16).slice(2, 7)}`,
    // Si el broker se cae, reintentamos cada 5 s sin romper el proceso.
    reconnectPeriod: 5000,
  });

  client.on('connect', () => {
    console.log(`[MQTT] Conectado a ${url}`);
    // Nos suscribimos a los 3 topics del contrato de datos del firmware:
    // telemetría (lecturas), estado (vitalidad del equipo) y metricas (edge).
    client.subscribe(['indusync/+/telemetria', 'indusync/+/estado', 'indusync/+/metricas']);
  });

  // Cada mensaje que llega se enruta según el topic que lo trajo.
  client.on('message', async (topic, payload) => {
    try {
      const d = JSON.parse(payload.toString());
      if (topic.endsWith('/telemetria')) await procesarTelemetria(d, broadcast);
      else if (topic.endsWith('/estado')) await procesarEstado(d);
      else console.log('[MQTT] Métricas edge:', d); // KPIs calculados en el ESP32
    } catch (err) {
      // Un mensaje corrupto NO debe tumbar el suscriptor: se registra y sigue.
      console.error(`[MQTT] Error en mensaje (${topic}):`, err.message);
    }
  });

  client.on('error', (err) => console.error(`[MQTT] Error en ${url}:`, err.message));
  return client;
}

async function procesarTelemetria(d, broadcast) {
  // El id viene del firmware como "maq"; si no llega, no inventamos: 'desconocido'.
  const id = d.maq || d.id_dispositivo || 'desconocido';
  const ahora = Math.floor(Date.now() / 1000);
  // Validamos el timestamp del edge: si el ESP32 no sincronizó NTP y manda un
  // ts absurdo, usamos la hora del servidor (defensa de datos).
  const ts = (d.ts && d.ts > 1500000000 && d.ts < ahora + 60) ? d.ts : ahora;

  // INSERT idempotente: si por reconexiones del broker el mismo ts llega dos
  // veces, ON CONFLICT DO NOTHING ignora el duplicado (único por equipo+ts).
  await pool.query(
    `INSERT INTO indusync.telemetria (timestamp_lectura, id_dispositivo, payload_raw)
    VALUES (to_timestamp($1), $2, $3::jsonb)
    ON CONFLICT DO NOTHING`,
    [ts, id, JSON.stringify(d)]
  );

  // Cada lectura refresca ultima_conexion: así la tabla del Dashboard muestra
  // "hace X s" VIVO mientras el equipo publica, y envejece si se desconecta.
  await pool.query(
    `UPDATE indusync.dispositivos SET ultima_conexion = to_timestamp($1)
    WHERE id_dispositivo = $2`,
    [ts, id]
  );

  // Avisamos al frontend por WebSocket para que pinte el evento al instante,
  // sin esperar al siguiente polling de 5 segundos.
  if (typeof broadcast === 'function') broadcast({ evento: 'TELEMETRIA', id_dispositivo: id, ...d });

  // ---------- AUTO-RESOLUCIÓN (punto 3 del documento de ajustes) ----------
  // Lógica inversa de la alerta: si el sensor VOLVIÓ a rango normal, cerramos
  // cualquier alerta abierta de ese tipo. Esto evita que "Alertas Activas"
  // crezca para siempre y le da sentido al ciclo falla→recuperación.
  // Revisamos cada sensor por separado (no el flag general d.alerta).
  const sensores = [
    { tipo: 'PRESION',     valor: d.presion,     fuera: v => v > 220 },  // umbral del firmware
    { tipo: 'TEMPERATURA', valor: d.temperatura, fuera: v => v > 90 },
    { tipo: 'VIBRACION',   valor: d.vibracion != null ? Math.abs(d.vibracion) : null, fuera: v => v > 1.5 },
    { tipo: 'CORRIENTE',   valor: d.corriente,   fuera: v => v > 100 },
  ];
  for (const s of sensores) {
    if (s.valor != null && !s.fuera(s.valor)) {
      // Marcamos resuelta la alerta abierta de ese tipo y dejamos la hora de
      // resolución (alimenta métricas de MTTR en las vistas SQL).
      await pool.query(
        `UPDATE indusync.alertas
        SET resuelto = TRUE, timestamp_resolucion = NOW()
        WHERE id_dispositivo = $1 AND tipo_alerta = $2 AND resuelto = FALSE`,
        [id, s.tipo]
      );
    }
  }

  if (d.alerta) {
    // El motivo viaja como texto ("[ALTA PRESION]", "[SOBRECALENTAMIENTO]"...).
    // Lo mapeamos a un tipo canónico para poder agrupar y resolver después.
    // Se normaliza a MAYÚSCULAS para que la comparación de abajo y el índice
    // parcial (id_dispositivo, tipo_alerta) sean consistentes sin importar
    // el casing con que llegue el motivo desde el edge.
    const m = String(d.motivo || '').match(/PRESION|TEMPERATURA|SOBRECALENTAMIENTO|VIBRACION|CORRIENTE/i);
    const tipoRaw = m ? String(m[0]).toUpperCase() : 'GENERAL';
    // Unificamos: SOBRECALENTAMIENTO es una alerta de TEMPERATURA (así la
    // auto-resolución de arriba la cierra cuando la temperatura baja).
    const tipo = tipoRaw === 'SOBRECALENTAMIENTO' ? 'TEMPERATURA' : tipoRaw;
    // Guardamos el valor del sensor que disparó, para trazabilidad del evento.
    const valor = { PRESION: d.presion, TEMPERATURA: d.temperatura,
                    VIBRACION: d.vibracion, CORRIENTE: d.corriente }[tipo] ?? null;
    // Traducimos el nivel de riesgo del edge a la severidad de la plataforma.
    const sev = { BAJO: 'BAJA', MEDIO: 'MEDIA', ALTO: 'MEDIA', CRITICO: 'CRITICA' }[d.nivel_riesgo] || 'MEDIA';

    // Idempotencia también en alertas: gracias al índice parcial
    // (id_dispositivo, tipo_alerta) WHERE resuelto = FALSE, mientras exista una
    // alerta ABIERTA del mismo tipo, los reenvíos no crean filas nuevas.
    const res = await pool.query(
      `INSERT INTO indusync.alertas (id_dispositivo, tipo_alerta, valor_lectura, descripcion, severidad)
      VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT DO NOTHING
       RETURNING *`,
      [id, tipo, valor, d.motivo || 'Alerta de sensor', sev]
    );
    // Solo broadcasteamos si REALMENTE se insertó (rowCount > 0): así el
    // Dashboard no repite la campana por cada lectura fuera de rango.
    if (res.rowCount > 0 && typeof broadcast === 'function') broadcast({ evento: 'ALERTA', ...res.rows[0] });
  }
}

// Los mensajes de /estado también refrescan ultima_conexion (transiciones
// OPERATIVO↔FALLA), por si el equipo publica estado sin telemetría.
async function procesarEstado(d) {
  const id = d.maq || d.id_dispositivo || 'desconocido';
  const ts = (d.ts && d.ts > 1500000000) ? d.ts : Math.floor(Date.now() / 1000);
  await pool.query(
    `UPDATE indusync.dispositivos SET ultima_conexion = to_timestamp($1) WHERE id_dispositivo = $2`,
    [ts, id]
  );
}

// Arranque del suscriptor dual: local primero (arquitectura productiva) y
// público después (canal de la demo con Wokwi).
function startMqttSubscriber(broadcast) {
  conectarBroker(`mqtt://${process.env.MQTT_BROKER || 'mosquitto'}:${process.env.MQTT_PORT || 1883}`, broadcast);
  conectarBroker('mqtt://broker.mqttdashboard.com:1883', broadcast);
}

module.exports = { startMqttSubscriber };