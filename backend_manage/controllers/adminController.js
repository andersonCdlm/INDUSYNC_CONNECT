exports.getOverview = async (req, res) => {
  try {
    const empresasRes = await req.db.query(`
      SELECT e.id_empresa, e.nombre_empresa, e.nit, e.activo,
            s.plan, s.estado AS estado_suscripcion, s.fecha_renovacion, s.precio_mensual
      FROM indusync.empresas e
      LEFT JOIN indusync.suscripciones s ON s.id_empresa = e.id_empresa AND s.estado = 'ACTIVA'
      ORDER BY e.nombre_empresa
    `);

    const mrrRes = await req.db.query(`SELECT * FROM indusync.vw_mrr`);

    const flotaRes = await req.db.query(`
      SELECT COUNT(*)::int AS total,
            COUNT(*) FILTER (WHERE estado = 'ACTIVO')::int AS activos,
            COUNT(*) FILTER (WHERE estado = 'MANTENIMIENTO')::int AS en_mantenimiento
      FROM indusync.dispositivos
    `);

    const mudasRes = await req.db.query(`SELECT * FROM indusync.vw_maquinas_mudas`);

    const alertasRes = await req.db.query(
      `SELECT * FROM indusync.vw_alertas_pendientes WHERE severidad IN ('CRITICA','ALTA') LIMIT 10`
    );

    const usuariosRes = await req.db.query(`
      SELECT COALESCE(e.nombre_empresa, 'SOLUCIONES INDUSYNC S.A.S.') AS empresa,
            r.nombre_rol, COUNT(u.id_usuario)::int AS total
      FROM indusync.usuarios u
      LEFT JOIN indusync.empresas e ON u.id_empresa = e.id_empresa
      JOIN indusync.roles r ON u.id_rol = r.id_rol
      GROUP BY empresa, r.nombre_rol ORDER BY empresa, r.nombre_rol
    `);

    let facturacionRiesgo = [];
    try {
      const factRes = await req.db.query(`
        SELECT f.id_factura, e.nombre_empresa, f.monto, f.metodo_pago, f.estado, f.fecha
        FROM indusync.facturas f
        JOIN indusync.empresas e ON e.id_empresa = f.id_empresa
        WHERE f.estado IN ('PENDIENTE', 'FALLIDA')
        ORDER BY f.fecha DESC
      `);
      facturacionRiesgo = factRes.rows;
    } catch (e) {
      console.log('⚠️ Tabla facturas no existe, usando array vacío');
    }

    res.json({
      success: true,
      data: {
        empresas: empresasRes.rows,
        mrr: mrrRes.rows[0] || {},
        facturacionRiesgo,
        flota: flotaRes.rows[0],
        maquinasMudas: mudasRes.rows,
        alertasCriticas: alertasRes.rows,
        usuarios: usuariosRes.rows
      }
    });
  } catch (error) {
    console.error('💥 ERROR EN GETOVERVIEW:', error.message);
    res.status(500).json({ success: false, message: 'Error interno del servidor' });
  }
};