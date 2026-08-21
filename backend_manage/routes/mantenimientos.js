// routes/mantenimientos.js
const express = require('express');
const router = express.Router();

const { verifyToken } = require('../middleware/auth');
const attachTenantClient = require('../middleware/tenantContext');

router.use(verifyToken, attachTenantClient);

router.post('/mantenimientos', async (req, res) => {
  try {
    const { id_dispositivo, tipo_mantenimiento, tecnico_responsable, descripcion_trabajo } = req.body;

    const result = await req.db.query(
      `INSERT INTO indusync.mantenimientos
        (id_dispositivo, tipo_mantenimiento, tecnico_responsable, descripcion_trabajo, estado)
      VALUES ($1, $2, $3, $4, 'ABIERTA')
       RETURNING *`,
      [id_dispositivo, tipo_mantenimiento, tecnico_responsable, descripcion_trabajo]
    );

    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error('Error al crear mantenimiento:', error);
    res.status(500).json({ success: false, message: 'Error interno del servidor' });
  }
});

router.patch('/mantenimientos/:id/avanzar', async (req, res) => {
  try {
    const actual = await req.db.query(
      `SELECT estado FROM indusync.mantenimientos WHERE id_mantenimiento = $1`,
      [req.params.id]
    );

    if (actual.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Mantenimiento no encontrado' });
    }

    const estadoActual = actual.rows[0].estado;

    if (estadoActual === 'ABIERTA') {
      await req.db.query(
        `UPDATE indusync.mantenimientos SET estado = 'EN_PROGRESO' WHERE id_mantenimiento = $1`,
        [req.params.id]
      );
    } else if (estadoActual === 'EN_PROGRESO') {
      await req.db.query(
        `UPDATE indusync.mantenimientos SET estado = 'CERRADA', fecha_cierre = NOW() WHERE id_mantenimiento = $1`,
        [req.params.id]
      );
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Error al avanzar mantenimiento:', error);
    res.status(500).json({ success: false, message: 'Error interno del servidor' });
  }
});

module.exports = router;