const { pool } = require('../config/database');

exports.getOverview = async (req, res) => {
  try {
    console.log('🔍 Iniciando getOverview...');
    
    // 1. Empresas (SOLO columnas que SÍ existen: id_empresa, nombre_empresa, nit, direccion, telefono, email_contacto, fecha_registro, activo)
    const empresasRes = await pool.query(`
      SELECT id_empresa, nombre_empresa, nit, direccion, telefono, email_contacto, fecha_registro, activo
      FROM indusync.empresas
      ORDER BY nombre_empresa
    `);
    const empresas = empresasRes.rows;
    console.log(`✅ Empresas cargadas: ${empresas.length}`);

    // 2. MRR y ARPU (datos simulados por ahora, ya que no hay tabla de suscripciones/planes)
    const mrrData = {
      clientes_activos: empresas.filter(e => e.activo).length,
      mrr: empresas.length * 500000, // Valor estimado
      arpu: 500000
    };
    console.log(`💰 MRR: ${mrrData.mrr}, ARPU: ${mrrData.arpu}`);

    // 3. Flota Global
    const flotaRes = await pool.query(`
      SELECT COUNT(*)::int as total
      FROM indusync.dispositivos
    `);
    const flota = flotaRes.rows[0] || { total: 0 };
    console.log(` Flota total: ${flota.total}`);

    // 4. Máquinas Mudas (> 30 min sin reportar)
    const mudasRes = await pool.query(`
      SELECT id_dispositivo, nombre_maquina, ubicacion_obra, ultima_conexion
      FROM indusync.dispositivos
      WHERE ultima_conexion < NOW() - INTERVAL '30 minutes'
      ORDER BY ultima_conexion DESC
      LIMIT 10
    `);
    const maquinasMudas = mudasRes.rows;
    console.log(`🔇 Máquinas mudas: ${maquinasMudas.length}`);

    // 5. Alertas Críticas
    const alertasRes = await pool.query(`
      SELECT a.id_alerta, d.nombre_maquina, a.tipo_alerta, a.severidad, a.timestamp_alerta
      FROM indusync.alertas a
      JOIN indusync.dispositivos d ON a.id_dispositivo = d.id_dispositivo
      WHERE a.severidad IN ('CRITICA', 'ALTA')
      ORDER BY a.timestamp_alerta DESC
      LIMIT 10
    `);
    const alertasCriticas = alertasRes.rows;
    console.log(` Alertas críticas: ${alertasCriticas.length}`);

    // 6. Usuarios por Empresa
    const usuariosRes = await pool.query(`
      SELECT e.nombre_empresa as empresa, r.nombre_rol, COUNT(u.id_usuario)::int as total
      FROM indusync.usuarios u
      JOIN indusync.empresas e ON u.id_empresa = e.id_empresa
      JOIN indusync.roles r ON u.id_rol = r.id_rol
      GROUP BY e.nombre_empresa, r.nombre_rol
      ORDER BY e.nombre_empresa, r.nombre_rol
    `);
    const usuarios = usuariosRes.rows;
    console.log(`👥 Usuarios: ${usuarios.length}`);

    // 7. Facturación en Riesgo (tabla puede no existir)
    let facturacionRiesgo = [];
    try {
      const factRes = await pool.query(`
        SELECT id_factura, nombre_empresa, monto, estado, fecha
        FROM indusync.facturas
        WHERE estado IN ('PENDIENTE', 'VENCIDA', 'FALLIDA')
        ORDER BY fecha DESC
      `);
      facturacionRiesgo = factRes.rows;
    } catch (e) {
      console.log('⚠️ Tabla facturas no existe, usando array vacío');
    }

    res.json({
      success: true,
      data: {
        empresas,
        mrr: mrrData,
        facturacionRiesgo,
        flota,
        maquinasMudas,
        alertasCriticas,
        usuarios
      }
    });
    
  } catch (error) {
    console.error('💥 ERROR EN GETOVERVIEW:', error.message);
    console.error('Stack:', error.stack);
    res.status(500).json({ success: false, message: error.message });
  }
};