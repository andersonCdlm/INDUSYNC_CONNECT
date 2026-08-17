const express = require('express');
const pool = require('../config/database');
const { verifyToken } = require('../middleware/auth');

const router = express.Router();

// GET /api/devices - flota de dispositivos con estado y ÚLTIMA LECTURA
// El LEFT JOIN trae temperatura/presión reales de la vista vw_ultima_lectura,
// y ultima_conexion alimenta el "hace X" de la tabla del Dashboard.
router.get('/', verifyToken, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT d.id_dispositivo   AS id,
              d.id_dispositivo   AS codigo,
              d.nombre_maquina   AS nombre,
              d.ubicacion_obra   AS ubicacion,
              d.estado,
              d.fecha_instalacion,
              d.ultima_conexion,          -- para timeAgo()
              u.temperatura,              -- última temp real
              u.presion                   -- última presión real
      FROM indusync.dispositivos d
      LEFT JOIN indusync.vw_ultima_lectura u
        ON u.id_dispositivo = d.id_dispositivo
      ORDER BY d.nombre_maquina`
    );
    res.json({ success: true, data: result.rows });
  } catch (error) {
    console.error('Error listando dispositivos:', error);
    res.status(500).json({ success: false, message: 'Error interno del servidor' });
  }
});

// GET /api/devices/:id - HOJA DE VIDA de la máquina (Asset Profile real)
// Une en una sola respuesta: ficha + última lectura + KPIs + historiales.
router.get('/:id', verifyToken, async (req, res) => {
  const id = req.params.id;
  try {
    // 1) Ficha del equipo + última lectura real
    const dev = await pool.query(
      `SELECT d.id_dispositivo AS id, d.id_dispositivo AS codigo,
              d.nombre_maquina AS nombre, d.ubicacion_obra AS ubicacion,
              d.estado, d.fecha_instalacion, d.ultima_conexion,
              u.temperatura, u.presion, u.vibracion,
              u.timestamp_lectura AS ultima_lectura
      FROM indusync.dispositivos d
      LEFT JOIN indusync.vw_ultima_lectura u ON u.id_dispositivo = d.id_dispositivo
      WHERE d.id_dispositivo = $1`,
      [id]
    );
    if (dev.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Equipo no encontrado' });
    }

    // 2) KPIs de confiabilidad de ESTA máquina
    const kpis = await pool.query(
      `SELECT mttr_horas, mtbf_horas, disponibilidad_90d, ot_abiertas
      FROM indusync.vw_kpis_mantenimiento
      WHERE id_dispositivo = $1`,
      [id]
    );

    // 3) Historial de mantenimientos (últimos 10)
    const mantenimientos = await pool.query(
      `SELECT tipo_mantenimiento AS tipo,
              estado,
              COALESCE(fecha_cierre, fecha_apertura) AS fecha_inicio,
              descripcion_trabajo AS descripcion
      FROM indusync.mantenimientos
      WHERE id_dispositivo = $1
      ORDER BY fecha_apertura DESC
      LIMIT 10`,
      [id]
    );

    // 4) Historial de alertas (últimas 10)
    const alertas = await pool.query(
      `SELECT * FROM indusync.alertas
      WHERE id_dispositivo = $1 LIMIT 10`,
      [id]
    );

    res.json({
      success: true,
      data: {
        equipo: dev.rows[0],
        kpis: kpis.rows[0] || null,
        mantenimientos: mantenimientos.rows,
        alertas: alertas.rows,
      },
    });
  } catch (error) {
    console.error('Error en hoja de vida:', error);
    res.status(500).json({ success: false, message: 'Error interno del servidor' });
  }
});

module.exports = router;