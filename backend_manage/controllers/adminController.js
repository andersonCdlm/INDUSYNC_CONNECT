// ===========================================================
// adminController.js: Controlador para las rutas de administración del backend.
// ============================================================
const bcrypt = require('bcryptjs');

// ============================================================================
// GET /api/admin/overview
// ============================================================================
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

    const mudasRes = await req.db.query(`
      SELECT vw.*, d.estado, d.id_empresa, e.nombre_empresa, e.nit
      FROM indusync.vw_maquinas_mudas vw
      JOIN indusync.dispositivos d ON d.id_dispositivo = vw.id_dispositivo
      LEFT JOIN indusync.empresas e ON e.id_empresa = d.id_empresa
      ORDER BY vw.ultima_conexion ASC
    `);

    // Consulta directa a las tablas para evitar conflictos con la vista existente
    const alertasRes = await req.db.query(`
      SELECT 
        a.id_alerta,
        a.tipo_alerta,
        a.descripcion,
        a.severidad,
        a.resuelto,
        a.timestamp_alerta,
        COALESCE(d.nombre_maquina, 'Dispositivo #' || a.id_dispositivo) AS dispositivo,
        e.nombre_empresa,
        d.id_empresa
      FROM indusync.alertas a
      LEFT JOIN indusync.dispositivos d ON a.id_dispositivo = d.id_dispositivo
      LEFT JOIN indusync.empresas e ON d.id_empresa = e.id_empresa
      WHERE a.resuelto = false
        AND a.severidad IN ('CRITICA', 'ALTA')
      ORDER BY a.timestamp_alerta DESC
      LIMIT 10
    `);

    const usuariosRes = await req.db.query(`
      SELECT u.id_usuario, u.nombre_usuario, u.email, u.activo, u.id_empresa,
            r.nombre_rol,
            COALESCE(e.nombre_empresa, 'SOLUCIONES INDUSYNC S.A.S.') AS empresa
      FROM indusync.usuarios u
      LEFT JOIN indusync.empresas e ON u.id_empresa = e.id_empresa
      JOIN indusync.roles r ON u.id_rol = r.id_rol
      ORDER BY empresa, r.nombre_rol, u.nombre_usuario
    `);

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
        maquinasMudas: mudasRes.rows,
        alertasCriticas: alertasRes.rows,
        usuarios: usuariosRes.rows,
        usuariosPorEmpresa: Object.values(usuariosAgrupados)
      }
    });
  } catch (error) {
    console.error('💥 ERROR EN GETOVERVIEW:', error.message);
    res.status(500).json({ success: false, message: 'Error interno del servidor' });
  }
};

// ============================================================================
// GET /api/admin/usuarios - Listar todos los usuarios
// ============================================================================
exports.listUsuarios = async (req, res) => {
  try {
    const query = `
      SELECT u.id_usuario, u.nombre_usuario, u.email, u.activo, u.id_empresa,
            r.nombre_rol,
            COALESCE(e.nombre_empresa, 'SIN EMPRESA') AS empresa
      FROM indusync.usuarios u
      LEFT JOIN indusync.empresas e ON u.id_empresa = e.id_empresa
      JOIN indusync.roles r ON u.id_rol = r.id_rol
      ORDER BY u.nombre_usuario
    `;
    const result = await req.db.query(query);
    res.json({ success: true, data: result.rows });
  } catch (error) {
    console.error('💥 ERROR EN LIST USUARIOS:', error.message);
    res.status(500).json({ success: false, message: 'Error al listar usuarios' });
  }
};

// ============================================================================
// POST /api/admin/usuarios - Crear nuevo usuario (con límite por plan)
// ============================================================================
exports.createUsuario = async (req, res) => {
  try {
    const { nombre_usuario, email, password, id_rol, id_empresa } = req.body;

    if (req.user.role !== 'ADMIN_INDUSYNC' && String(req.user.id_empresa) !== String(id_empresa)) {
      return res.status(403).json({ success: false, message: 'No tienes permiso para crear usuarios en esta empresa' });
    }

    const emailCheck = await req.db.query('SELECT id_usuario FROM indusync.usuarios WHERE email = $1', [email]);
    if (emailCheck.rows.length > 0) {
      return res.status(400).json({ success: false, message: 'El correo electrónico ya está registrado' });
    }

    const planRes = await req.db.query(`
      SELECT s.plan FROM indusync.suscripciones s 
      WHERE s.id_empresa = $1 AND s.estado = 'ACTIVA' LIMIT 1
    `, [id_empresa]);

    const plan = planRes.rows.length > 0 ? planRes.rows[0].plan.toUpperCase() : 'BASICO';
    const limites = { 'BASICO': 3, 'PRO': 10, 'ENTERPRISE': 999 };
    const limitePermitido = limites[plan] || 3;

    const usuariosActivosRes = await req.db.query(
      'SELECT COUNT(*)::int as total FROM indusync.usuarios WHERE id_empresa = $1 AND activo = true',
      [id_empresa]
    );
    
    if (usuariosActivosRes.rows[0].total >= limitePermitido) {
      return res.status(403).json({ 
        success: false, 
        message: `Has alcanzado el límite de ${limitePermitido} usuarios para tu plan (${plan}).` 
      });
    }

    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(password, salt);

    const result = await req.db.query(`
      INSERT INTO indusync.usuarios (nombre_usuario, email, password_hash, id_rol, id_empresa, activo)
      VALUES ($1, $2, $3, $4, $5, true)
      RETURNING id_usuario, nombre_usuario, email, activo
    `, [nombre_usuario, email, password_hash, id_rol, id_empresa]);

    res.status(201).json({ success: true, data: result.rows[0], message: 'Usuario creado exitosamente' });
  } catch (error) {
    console.error('💥 ERROR EN CREATE USUARIO:', error.message);
    res.status(500).json({ success: false, message: 'Error interno al crear el usuario' });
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

    if (nombre_usuario !== undefined) { campos.push(`nombre_usuario = $${i++}`); valores.push(nombre_usuario); }
    if (email !== undefined) { campos.push(`email = $${i++}`); valores.push(email); }
    if (activo !== undefined) { campos.push(`activo = $${i++}`); valores.push(activo); }
    if (nombre_rol !== undefined) {
      const rolRes = await req.db.query(`SELECT id_rol FROM indusync.roles WHERE nombre_rol = $1`, [nombre_rol]);
      if (rolRes.rows.length) { campos.push(`id_rol = $${i++}`); valores.push(rolRes.rows[0].id_rol); }
    }

    if (!campos.length) return res.status(400).json({ success: false, message: 'No hay campos para actualizar' });

    valores.push(id);
    const query = `UPDATE indusync.usuarios SET ${campos.join(', ')} WHERE id_usuario = $${i} RETURNING id_usuario, nombre_usuario, email, activo`;
    const result = await req.db.query(query, valores);

    if (!result.rows.length) return res.status(404).json({ success: false, message: 'Usuario no encontrado' });
    res.json({ success: true, data: result.rows[0], message: 'Usuario actualizado correctamente' });
  } catch (error) {
    console.error('💥 ERROR EN UPDATE USUARIO:', error.message);
    res.status(500).json({ success: false, message: 'Error interno del servidor' });
  }
};

// ============================================================================
// DELETE /api/admin/usuarios/:id
// ============================================================================
exports.deleteUsuario = async (req, res) => {
  try {
    const { id } = req.params;

    if (String(req.user.id) === String(id)) {
      return res.status(400).json({ success: false, message: 'No puedes eliminar tu propia cuenta' });
    }

    const userCheck = await req.db.query(`SELECT id_empresa, nombre_usuario FROM indusync.usuarios WHERE id_usuario = $1`, [id]);
    if (userCheck.rows.length === 0) return res.status(404).json({ success: false, message: 'Usuario no encontrado' });

    if (req.user.role !== 'ADMIN_INDUSYNC' && String(req.user.id_empresa) !== String(userCheck.rows[0].id_empresa)) {
      return res.status(403).json({ success: false, message: 'No tienes permiso para eliminar este usuario' });
    }

    const result = await req.db.query('DELETE FROM indusync.usuarios WHERE id_usuario = $1 RETURNING id_usuario, nombre_usuario', [id]);
    res.json({ success: true, message: `El usuario "${result.rows[0].nombre_usuario}" ha sido eliminado correctamente` });
  } catch (error) {
    console.error('💥 ERROR EN DELETE USUARIO:', error.message);
    res.status(500).json({ success: false, message: 'Error interno al eliminar el usuario' });
  }
};

// ============================================================================
// PATCH /api/admin/empresas/:id
// ============================================================================
exports.updateEmpresa = async (req, res) => {
  try {
    const { id } = req.params;
    const { plan, estado_suscripcion, fecha_renovacion, precio_mensual } = req.body;

    const query = `
      UPDATE indusync.suscripciones
      SET plan = COALESCE($1, plan), estado = COALESCE($2, estado),
          fecha_renovacion = COALESCE($3, fecha_renovacion), precio_mensual = COALESCE($4, precio_mensual)
      WHERE id_empresa = $5
      RETURNING id_empresa, plan, estado, fecha_renovacion, precio_mensual
    `;
    const result = await req.db.query(query, [plan, estado_suscripcion, fecha_renovacion, precio_mensual, id]);

    if (!result.rows.length) return res.status(404).json({ success: false, message: 'Suscripción no encontrada' });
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
    const { id } = req.params;
    const { nombre_maquina, ubicacion_obra, estado } = req.body;
    const campos = [];
    const valores = [];
    let i = 1;

    if (nombre_maquina !== undefined) { campos.push(`nombre_maquina = $${i++}`); valores.push(nombre_maquina); }
    if (ubicacion_obra !== undefined) { campos.push(`ubicacion_obra = $${i++}`); valores.push(ubicacion_obra); }
    if (estado !== undefined) { campos.push(`estado = $${i++}`); valores.push(estado); }

    if (!campos.length) return res.status(400).json({ success: false, message: 'No hay campos para actualizar' });

    valores.push(id);
    const query = `UPDATE indusync.dispositivos SET ${campos.join(', ')} WHERE id_dispositivo = $${i} RETURNING id_dispositivo, nombre_maquina, ubicacion_obra, estado`;
    const result = await req.db.query(query, valores);

    if (!result.rows.length) return res.status(404).json({ success: false, message: 'Dispositivo no encontrado' });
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
      `DELETE FROM indusync.dispositivos WHERE id_dispositivo = $1 RETURNING id_dispositivo, nombre_maquina`, [id]
    );

    if (!result.rows.length) return res.status(404).json({ success: false, message: 'Dispositivo no encontrado' });
    res.json({ success: true, message: `Dispositivo "${result.rows[0].nombre_maquina}" eliminado correctamente` });
  } catch (error) {
    console.error('💥 ERROR EN DELETE DISPOSITIVO:', error.message);
    res.status(500).json({ success: false, message: 'Error interno del servidor' });
  }
};