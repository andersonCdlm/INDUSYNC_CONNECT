// ===========================================================
// devices.js: Rutas para la gestión de dispositivos en el backend de gestión.
// ============================================================
const express = require('express');
const router = express.Router();
const { verifyToken } = require('../middleware/auth');
const attachTenantClient = require('../middleware/tenantContext');

router.use(verifyToken, attachTenantClient);

// GET /api/devices - flota de dispositivos con estado y ÚLTIMA LECTURA
// El LEFT JOIN trae temperatura/presión reales de la vista vw_ultima_lectura,
// y ultima_conexion alimenta el "hace X" de la tabla del Dashboard.
router.get('/', async (req, res) => {
  try {
    const result = await req.db.query(
      `SELECT d.id_dispositivo   AS id,
              d.id_dispositivo   AS codigo,
              d.nombre_maquina   AS nombre,
              d.ubicacion_obra   AS ubicacion,
              d.estado,
              d.fecha_instalacion,
              d.ultima_conexion,
              u.temperatura,
              u.presion
      FROM indusync.dispositivos d
      LEFT JOIN indusync.vw_ultima_lectura u ON u.id_dispositivo = d.id_dispositivo
      ORDER BY d.id_dispositivo`
    );
    res.json({ success: true, data: result.rows });
  } catch (error) {
    console.error('Error al listar dispositivos:', error);
    res.status(500).json({ success: false, message: 'Error al listar dispositivos' });
  }
});

// GET /api/devices/:id - perfil completo del activo (equipo + kpis + historiales)
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const equipoResult = await req.db.query(
      `SELECT d.id_dispositivo   AS codigo,
              d.nombre_maquina   AS nombre,
              d.ubicacion_obra   AS ubicacion,
              d.estado,
              d.fecha_instalacion,
              d.ultima_conexion,
              u.temperatura,
              u.presion,
              u.vibracion,
              u.timestamp_lectura AS ultima_lectura
       FROM indusync.dispositivos d
       LEFT JOIN indusync.vw_ultima_lectura u ON u.id_dispositivo = d.id_dispositivo
       WHERE d.id_dispositivo = $1`,
      [id]
    );

    if (equipoResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Dispositivo no encontrado' });
    }

    const kpisResult = await req.db.query(
      `SELECT mttr_horas, mtbf_horas, disponibilidad_90d, ot_abiertas
       FROM indusync.vw_kpis_mantenimiento
       WHERE id_dispositivo = $1`,
      [id]
    );

    const mantenimientosResult = await req.db.query(
      `SELECT id_mantenimiento, tipo_mantenimiento AS tipo, estado,
              fecha_apertura AS fecha_inicio, tecnico_responsable,
              descripcion_trabajo AS descripcion
       FROM indusync.mantenimientos
       WHERE id_dispositivo = $1
       ORDER BY fecha_apertura DESC
       LIMIT 10`,
      [id]
    );

    const alertasResult = await req.db.query(
      `SELECT tipo_alerta AS tipo, valor_lectura, severidad, descripcion,
              timestamp_alerta AS fecha
       FROM indusync.alertas
       WHERE id_dispositivo = $1
       ORDER BY timestamp_alerta DESC
       LIMIT 10`,
      [id]
    );

    res.json({
      success: true,
      data: {
        equipo: equipoResult.rows[0],
        kpis: kpisResult.rows[0] || {},
        mantenimientos: mantenimientosResult.rows,
        alertas: alertasResult.rows
      }
    });
  } catch (error) {
    console.error('Error al obtener dispositivo:', error);
    res.status(500).json({ success: false, message: 'Error interno del servidor' });
  }
});
module.exports = router;