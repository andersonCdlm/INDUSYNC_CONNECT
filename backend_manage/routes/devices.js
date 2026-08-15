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
              d.ultima_conexion,          -- ← NUEVO: para timeAgo()
              u.temperatura,              -- ← NUEVO: última temp real
              u.presion                   -- ← NUEVO: última presión real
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

module.exports = router;