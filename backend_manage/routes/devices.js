const express = require('express');
const pool = require('../config/database');
const { verifyToken } = require('../middleware/auth');

const router = express.Router();

// GET /api/devices - flota de dispositivos con estado
router.get('/', verifyToken, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id_dispositivo AS id,
              id_dispositivo AS codigo,
              nombre_maquina AS nombre,
              ubicacion_obra AS ubicacion,
              estado,
              fecha_instalacion
       FROM indusync.dispositivos
       ORDER BY nombre_maquina`
    );
    res.json({ success: true, data: result.rows });
  } catch (error) {
    console.error('Error listando dispositivos:', error);
    res.status(500).json({ success: false, message: 'Error interno del servidor' });
  }
});

module.exports = router;