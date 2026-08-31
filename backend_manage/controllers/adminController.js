// ============================================================================
// GET /api/admin/overview
// ============================================================================
exports.getOverview = async (req, res) => {
  try {
    // Usa req.db (NO pool.query): es la conexión específica de este request,
    // ya configurada por tenantContext.js con SET app.es_admin / app.id_empresa.
    // pool.query tomaría una conexión aleatoria del pool SIN ese contexto RLS.

    // 1. Empresas y Suscripciones
    const empresasRes = await req.db.query(`
      SELECT e.id_empresa, e.nombre_empresa, e.nit, e.activo,
            s.plan, s.estado AS estado_suscripcion, s.fecha_renovacion, s.precio_mensual
      FROM indusync.empresas e
      LEFT JOIN indusync.suscripciones s ON s.id_empresa = e.id_empresa AND s.estado = 'ACTIVA'
      ORDER BY e.nombre_empresa
    `);

    // 2. Métricas MRR
    const mrrRes = await req.db.query(`SELECT * FROM indusync.vw_mrr`);

    // 3. Flota Global
    const flotaRes = await req.db.query(`
      SELECT COUNT(*)::int AS total,
            COUNT(*) FILTER (WHERE estado = 'ACTIVO')::int AS activos,
            COUNT(*) FILTER (WHERE estado = 'MANTENIMIENTO')::int AS en_mantenimiento
      FROM indusync.dispositivos
    `);

    // 4. Máquinas Mudas — JOIN con dispositivos Y empresas para incluir nombre_empresa y nit
    const mudasRes = await req.db.query(`
      SELECT vw.*, 
             d.estado, 
             d.id_empresa,
             e.nombre_empresa, 
             e.nit
      FROM indusync.vw_maquinas_mudas vw
      JOIN indusync.dispositivos d ON d.id_dispositivo = vw.id_dispositivo
      LEFT JOIN indusync.empresas e ON e.id_empresa = d.id_empresa
      ORDER BY vw.ultima_conexion ASC
    `);

    // 5. Alertas Críticas
    const alertasRes = await req.db.query(
      `SELECT * FROM indusync.vw_alertas_pendientes WHERE severidad IN ('CRITICA','ALTA') LIMIT 10`
    );

    // 6. Usuarios (Array plano)
    const usuariosRes = await req.db.query(`
      SELECT u.id_usuario, u.nombre_usuario, u.email, u.activo, u.id_empresa,
            r.nombre_rol,
            COALESCE(e.nombre_empresa, 'SOLUCIONES INDUSYNC S.A.S.') AS empresa
      FROM indusync.usuarios u
      LEFT JOIN indusync.empresas e ON u.id_empresa = e.id_empresa
      JOIN indusync.roles r ON u.id_rol = r.id_rol
      ORDER BY empresa, r.nombre_rol, u.nombre_usuario
    `);

    // Agrupar usuarios por empresa (para compatibilidad con componentes que lo esperan así)
    const usuariosAgrupados = {};
    usuariosRes.rows.forEach(u => {
      const nombreEmpresa = u.empresa || 'SIN EMPRESA';
      if (!usuariosAgrupados[nombreEmpresa]) {
        usuariosAgrupados[nombreEmpresa] = {
          id_empresa: u.id_empresa,
          nombre_empresa: nombreEmpresa,
          usuarios: []
        };
      }
      usuariosAgrupados[nombreEmpresa].usuarios.push({
        id_usuario: u.id_usuario,
        nombre_usuario: u.nombre_usuario,
        email: u.email,
        nombre_rol: u.nombre_rol,
        activo: u.activo
      });
    });

    // 7. Facturación en Riesgo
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
      console.log('⚠️ Tabla facturas no existe o error, usando array vacío');
    }

    res.json({
      success: true,
      data: {
        empresas: empresasRes.rows,
        mrr: mrrRes.rows[0] || {},
        facturacionRiesgo,
        flota: flotaRes.rows[0],
        maquinasMudas: mudasRes.rows,           // ✅ Ahora incluye nombre_empresa y nit
        alertasCriticas: alertasRes.rows,
        usuarios: usuariosRes.rows,             // ← ARRAY PLANO (lo que espera SuperAdminDashboard.jsx)
        usuariosPorEmpresa: Object.values(usuariosAgrupados) // ← AGRUPADO (por compatibilidad)
      }
    });
  } catch (error) {
    console.error('💥 ERROR EN GETOVERVIEW:', error.message);
    res.status(500).json({ success: false, message: 'Error interno del servidor' });
  }
};

// ============================================================================
// PATCH /api/admin/usuarios/:id
// ============================================================================
exports.updateUsuario = async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre_usuario, email, nombre_rol, activo } = req.body;

    const campos = [];
    const valores = [];
    let i = 1;

    if (nombre_usuario !== undefined) {
      campos.push(`nombre_usuario = $${i++}`);
      valores.push(nombre_usuario);
    }
    if (email !== undefined) {
      campos.push(`email = $${i++}`);
      valores.push(email);
    }
    if (activo !== undefined) {
      campos.push(`activo = $${i++}`);
      valores.push(activo);
    }
    if (nombre_rol !== undefined) {
      const rolRes = await req.db.query(
        `SELECT id_rol FROM indusync.roles WHERE nombre_rol = $1`,
        [nombre_rol]
      );
      if (rolRes.rows.length) {
        campos.push(`id_rol = $${i++}`);
        valores.push(rolRes.rows[0].id_rol);
      }
    }

    if (!campos.length) {
      return res.status(400).json({ success: false, message: 'No hay campos para actualizar' });
    }

    valores.push(id);
    const query = `
      UPDATE indusync.usuarios
      SET ${campos.join(', ')}
      WHERE id_usuario = $${i}
      RETURNING id_usuario, nombre_usuario, email, activo
    `;

    const result = await req.db.query(query, valores);

    if (!result.rows.length) {
      return res.status(404).json({ success: false, message: 'Usuario no encontrado' });
    }

    res.json({ success: true, data: result.rows[0], message: 'Usuario actualizado correctamente' });
  } catch (error) {
    console.error('💥 ERROR EN UPDATE USUARIO:', error.message);
    res.status(500).json({ success: false, message: 'Error interno del servidor' });
  }
};

// ============================================================================
// PATCH /api/admin/empresas/:id
// ============================================================================
exports.updateEmpresa = async (req, res) => {
  try {
    const { id } = req.params; // id_empresa

    // NOMBRES CORREGIDOS: deben coincidir exactamente con lo que envía
    // SuscripcionesTable.jsx (frontend) — antes decían "estado" y "mensualidad"
    // y por eso los cambios de precio/estado no se guardaban.
    const { plan, estado_suscripcion, fecha_renovacion, precio_mensual } = req.body;

    const query = `
      UPDATE indusync.suscripciones
      SET plan = COALESCE($1, plan),
          estado = COALESCE($2, estado),
          fecha_renovacion = COALESCE($3, fecha_renovacion),
          precio_mensual = COALESCE($4, precio_mensual)
      WHERE id_empresa = $5
      RETURNING id_empresa, plan, estado, fecha_renovacion, precio_mensual
    `;

    const result = await req.db.query(query, [
      plan,
      estado_suscripcion,
      fecha_renovacion,
      precio_mensual,
      id
    ]);

    if (!result.rows.length) {
      return res.status(404).json({ success: false, message: 'Suscripción no encontrada para esta empresa' });
    }

    res.json({ success: true, data: result.rows[0], message: 'Suscripción actualizada correctamente' });
  } catch (error) {
    console.error('💥 ERROR EN UPDATE EMPRESA:', error.message);
    res.status(500).json({ success: false, message: 'Error interno del servidor' });
  }
};

// ============================================================================
// PATCH /api/admin/dispositivos/:id
// ============================================================================
exports.updateDispositivo = async (req, res) => {
  try {
    const { id } = req.params; // id_dispositivo
    const { nombre_maquina, ubicacion_obra, estado } = req.body;

    const campos = [];
    const valores = [];
    let i = 1;

    if (nombre_maquina !== undefined) {
      campos.push(`nombre_maquina = $${i++}`);
      valores.push(nombre_maquina);
    }
    if (ubicacion_obra !== undefined) {
      campos.push(`ubicacion_obra = $${i++}`);
      valores.push(ubicacion_obra);
    }
    if (estado !== undefined) {
      campos.push(`estado = $${i++}`);
      valores.push(estado);
    }

    if (!campos.length) {
      return res.status(400).json({ success: false, message: 'No hay campos para actualizar' });
    }

    valores.push(id);
    const query = `
      UPDATE indusync.dispositivos
      SET ${campos.join(', ')}
      WHERE id_dispositivo = $${i}
      RETURNING id_dispositivo, nombre_maquina, ubicacion_obra, estado
    `;

    const result = await req.db.query(query, valores);

    if (!result.rows.length) {
      return res.status(404).json({ success: false, message: 'Dispositivo no encontrado' });
    }

    res.json({ success: true, data: result.rows[0], message: 'Dispositivo actualizado correctamente' });
  } catch (error) {
    console.error('💥 ERROR EN UPDATE DISPOSITIVO:', error.message);
    res.status(500).json({ success: false, message: 'Error interno del servidor' });
  }
};

// ============================================================================
// DELETE /api/admin/dispositivos/:id
// ============================================================================
exports.deleteDispositivo = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await req.db.query(
      `DELETE FROM indusync.dispositivos WHERE id_dispositivo = $1 RETURNING id_dispositivo, nombre_maquina`,
      [id]
    );

    if (!result.rows.length) {
      return res.status(404).json({ success: false, message: 'Dispositivo no encontrado' });
    }

    res.json({ 
      success: true, 
      message: `Dispositivo "${result.rows[0].nombre_maquina}" eliminado correctamente` 
    });
  } catch (error) {
    console.error('💥 ERROR EN DELETE DISPOSITIVO:', error.message);
    res.status(500).json({ success: false, message: 'Error interno del servidor' });
  }
};