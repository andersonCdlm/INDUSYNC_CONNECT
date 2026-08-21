const express = require('express');
const router = express.Router();
const { verifyToken } = require('../middleware/auth');
const attachTenantClient = require('../middleware/tenantContext');

router.use(verifyToken, attachTenantClient);

// GET /api/alerts - últimas alertas (pendientes primero)
router.get('/', async (req, res) => {
  try {
    const result = await req.db.query(
      `SELECT id_alerta AS id,
              tipo_alerta AS tipo,
              descripcion,
              severidad,
              resuelto,
              id_dispositivo,
              timestamp_alerta AS fecha
      FROM indusync.alertas
      ORDER BY resuelto ASC, timestamp_alerta DESC
      LIMIT 20`
    );
    res.json({ success: true, data: result.rows });
  } catch (error) {
    console.error('Error al listar alertas:', error);
    res.status(500).json({ success: false, message: 'Error al listar alertas' });
  }
});

module.exports = router;