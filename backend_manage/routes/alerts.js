// ===========================================================
// alerts.js: Rutas para la gestión de alertas en el backend de gestión.
// ============================================================
const express = require('express');
const router = express.Router();
const { verifyToken } = require('../middleware/auth');
const attachTenantClient = require('../middleware/tenantContext');

router.use(verifyToken, attachTenantClient);

// GET /api/alerts - últimas alertas (pendientes primero)
router.get('/', async (req, res) => {
  try {
    console.log('🔍 [ALERTAS] Iniciando consulta...');
    console.log('🔍 [ALERTAS] req.db existe:', !!req.db);
    
    if (!req.db) {
      console.error('❌ [ALERTAS] req.db no está definido');
      return res.status(500).json({ 
        success: false, 
        message: 'Error de configuración: conexión a base de datos no disponible' 
      });
    }


    // El JOIN ahora usa 'e.id_empresa' en lugar de 'e.id' para coincidir con tu esquema.
    const query = `
      SELECT 
        a.id_alerta AS id,
        a.tipo_alerta AS tipo,
        a.descripcion,
        a.severidad,
        a.resuelto,
        a.id_dispositivo,
        COALESCE(d.nombre_maquina, 'Dispositivo #' || a.id_dispositivo) AS dispositivo,
        a.timestamp_alerta AS fecha,
        e.nombre_empresa,  
        d.id_empresa
      FROM indusync.alertas a
      LEFT JOIN indusync.dispositivos d ON a.id_dispositivo = d.id_dispositivo
      LEFT JOIN indusync.empresas e ON d.id_empresa = e.id_empresa  
      ORDER BY a.resuelto ASC, a.timestamp_alerta DESC
      LIMIT 50
    `;

    console.log('🚀 [ALERTAS] Ejecutando query...');
    const result = await req.db.query(query);
    
    console.log(`✅ [ALERTAS] Éxito. Filas encontradas: ${result.rows.length}`);
    if (result.rows.length > 0) {
      console.log('📦 [ALERTAS] Primera fila:', result.rows[0]);
    }
    
    res.json({ success: true, data: result.rows });
    
  } catch (error) {
    console.error('💥 [ALERTAS] Error detallado:', error);
    console.error('💥 [ALERTAS] Código SQL:', error.code);
    console.error('📝 [ALERTAS] Detalle:', error.detail);
    
    let errorMessage = 'Error interno al listar alertas';
    let statusCode = 500;
    
    if (error.code === '42P01') {
      errorMessage = 'Tabla no encontrada';
    } else if (error.code === '42703') {
      errorMessage = 'Columna no encontrada';
    } else if (error.code === '3F000') {
      errorMessage = 'Schema "indusync" no existe';
    }
    
    res.status(statusCode).json({ 
      success: false, 
      message: errorMessage,
      debug: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

module.exports = router;