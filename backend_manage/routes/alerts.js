const express = require('express');
const pool = require('../config/database');
const { verifyToken } = require('../middleware/auth');

const router = express.Router();

// GET /api/alerts - últimas alertas (pendientes primero)
router.get('/', verifyToken, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id_alerta AS id,
              tipo_alerta AS tipo,
              descripcion,
              severidad,
              resuelto,
              id_dispositivo,
              timestamp_alerta AS fecha
       FROM indusync.alertas
       ORDER BY resuelto ASC, timestamp_alerta DESC
       LIMIT 8`
    );
    res.json({ success: true, data: result.rows });
  } catch (error) {
    console.error('Error listando alertas:', error);
    res.status(500).json({ success: false, message: 'Error interno del servidor' });
  }
});

module.exports = router;