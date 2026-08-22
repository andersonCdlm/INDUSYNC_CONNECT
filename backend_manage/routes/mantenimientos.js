const express = require('express');
const router = express.Router();
const { pool } = require('../config/database');
const { verifyToken } = require('../middleware/auth');

// Crear nueva OT
router.post('/', verifyToken, async (req, res) => {
  try {
    const { id_dispositivo, tipo_mantenimiento, tecnico_responsable, descripcion_trabajo } = req.body;
    
    console.log('🔧 Creando OT:', { id_dispositivo, tipo_mantenimiento, tecnico_responsable });
    
    // id_dispositivo debe ser string (ej: "ESP32-001"), no número
    const deviceId = String(id_dispositivo);
    
    const result = await pool.query(
      `INSERT INTO indusync.mantenimientos 
      (id_dispositivo, tipo_mantenimiento, tecnico_responsable, descripcion_trabajo, estado) 
      VALUES ($1, $2, $3, $4, 'ABIERTA') 
       RETURNING *`,
      [deviceId, tipo_mantenimiento, tecnico_responsable, descripcion_trabajo]
    );
    
    console.log('✅ OT creada:', result.rows[0].id_mantenimiento);
    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error('❌ Error creando OT:', error.message);
    res.status(500).json({ success: false, message: error.message });
  }
});

// Avanzar estado de OT
router.patch('/:id/avanzar', verifyToken, async (req, res) => {
  try {
    const { id } = req.params;
    
    await pool.query(
      `UPDATE indusync.mantenimientos 
      SET estado = CASE 
        WHEN estado = 'ABIERTA' THEN 'EN_PROGRESO'
        WHEN estado = 'EN_PROGRESO' THEN 'CERRADA'
        ELSE estado
      END
      WHERE id_mantenimiento = $1`,
      [id]
    );
    
    res.json({ success: true });
  } catch (error) {
    console.error('Error avanzando OT:', error.message);
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;