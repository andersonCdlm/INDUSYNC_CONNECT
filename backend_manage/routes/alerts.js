const express = require('express');
const router = express.Router();
const { verifyToken } = require('../middleware/auth');
const attachTenantClient = require('../middleware/tenantContext');

router.use(verifyToken, attachTenantClient);

// GET /api/alerts - últimas alertas (pendientes primero)
router.get('/', async (req, res) => {
  try {
    //Agregamos LEFT JOIN para obtener el nombre real de la máquina
    // en lugar de mostrar solo el ID en el frontend.
    const result = await req.db.query(
      `SELECT a.id_alerta AS id,
              a.tipo_alerta AS tipo,
              a.descripcion,
              a.severidad,
              a.resuelto,
              a.id_dispositivo,
              COALESCE(d.nombre_maquina, 'Dispositivo #' || a.id_dispositivo) AS dispositivo,
              a.timestamp_alerta AS fecha,
              a.id_empresa
      FROM indusync.alertas a
      LEFT JOIN indusync.dispositivos d ON a.id_dispositivo = d.id_dispositivo
      ORDER BY a.resuelto ASC, a.timestamp_alerta DESC
      LIMIT 50`
    );
    
    res.json({ success: true, data: result.rows });
  } catch (error) {
    console.error('💥 Error al listar alertas:', error);
    res.status(500).json({ success: false, message: 'Error interno al listar alertas' });
  }
});

module.exports = router;