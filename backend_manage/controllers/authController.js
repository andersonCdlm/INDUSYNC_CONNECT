const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/database');
const { SECRET_KEY } = require('../middleware/auth');

// LOGIN — aún no existe token/req.user en este punto (chicken-and-egg).
// Contexto elevado SOLO para esta consulta, dentro de una transacción
// que se revierte sola al hacer COMMIT (is_local = true).
exports.login = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ success: false, message: 'Email y contraseña son requeridos' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT set_config('app.es_admin', 'true', true)");

    const result = await client.query(
      `SELECT u.id_usuario, u.email, u.password_hash, u.nombre_usuario,
              u.id_empresa, r.nombre_rol
      FROM indusync.usuarios u
      JOIN indusync.roles r ON r.id_rol = u.id_rol
      WHERE u.email = $1 AND u.activo = true`,
      [email]
    );

    await client.query('COMMIT');

    if (result.rows.length === 0) {
      return res.status(401).json({ success: false, message: 'Credenciales inválidas' });
    }

    const user = result.rows[0];
    const isValidPassword = await bcrypt.compare(password, user.password_hash);
    if (!isValidPassword) {
      return res.status(401).json({ success: false, message: 'Credenciales inválidas' });
    }

    const token = jwt.sign(
      { id: user.id_usuario, email: user.email, role: user.nombre_rol, id_empresa: user.id_empresa },
      SECRET_KEY,
      { expiresIn: '8h' }
    );

    res.json({
      success: true,
      message: 'Inicio de sesión exitoso',
      data: {
        token,
        user: {
          id: user.id_usuario, email: user.email, full_name: user.nombre_usuario,
          role: user.nombre_rol, id_empresa: user.id_empresa
        }
      }
    });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Error en login:', error);
    res.status(500).json({ success: false, message: 'Error interno del servidor' });
  } finally {
    client.release();
  }
};

// Estas 3 SÍ pasan antes por verifyToken + attachTenantClient (en routes/auth.js),
// por eso usan req.db en vez de pool directo.

exports.verify = async (req, res) => {
  try {
    const result = await req.db.query(
      `SELECT u.id_usuario, u.email, u.nombre_usuario, u.id_empresa, r.nombre_rol
      FROM indusync.usuarios u
      JOIN indusync.roles r ON r.id_rol = u.id_rol
      WHERE u.id_usuario = $1`,
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Usuario no encontrado' });
    }

    const user = result.rows[0];
    res.json({
      success: true,
      data: {
        user: {
          id: user.id_usuario, email: user.email, full_name: user.nombre_usuario,
          role: user.nombre_rol, id_empresa: user.id_empresa
        }
      }
    });
  } catch (error) {
    console.error('Error verificando token:', error);
    res.status(500).json({ success: false, message: 'Error interno del servidor' });
  }
};

exports.logout = async (req, res) => {
  res.json({ success: true, message: 'Sesión cerrada correctamente' });
};

exports.changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  try {
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'Todos los campos son requeridos' });
    }

    const result = await req.db.query(
      'SELECT password_hash FROM indusync.usuarios WHERE id_usuario = $1',
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Usuario no encontrado' });
    }

    const isValidPassword = await bcrypt.compare(currentPassword, result.rows[0].password_hash);
    if (!isValidPassword) {
      return res.status(401).json({ success: false, message: 'Contraseña actual incorrecta' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);

    await req.db.query(
      'UPDATE indusync.usuarios SET password_hash = $1 WHERE id_usuario = $2',
      [hashedPassword, req.user.id]
    );

    res.json({ success: true, message: 'Contraseña actualizada correctamente' });
  } catch (error) {
    console.error('Error cambiando contraseña:', error);
    res.status(500).json({ success: false, message: 'Error interno del servidor' });
  }
};