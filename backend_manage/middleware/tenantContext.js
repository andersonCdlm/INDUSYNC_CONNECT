const { pool } = require('../config/database');

// Debe ir DESPUÉS de verifyToken en la cadena de middlewares,
// porque necesita req.user ya decodificado del JWT.
const attachTenantClient = async (req, res, next) => {
  let released = false;
  try {
    const client = await pool.connect();
    const releaseOnce = () => {
      if (!released) { released = true; client.release(); }
    };
    res.on('finish', releaseOnce);
    res.on('close', releaseOnce);

    const esAdmin = req.user.role === 'ADMIN_INDUSYNC';
    const idEmpresa = req.user.id_empresa; // null si es ADMIN_INDUSYNC

    // Configurar el contexto de sesión para RLS
    await client.query("SELECT set_config('app.es_admin', $1, false)", [esAdmin ? 'true' : 'false']);
    
    // IMPORTANTE: Solo establecer id_empresa si NO es admin global
    // ADMIN_INDUSYNC debe tener app.id_empresa = NULL para ver todo
    if (idEmpresa !== null && idEmpresa !== undefined) {
      await client.query("SELECT set_config('app.id_empresa', $1, false)", [String(idEmpresa)]);
    } else {
      // Asegurar que sea NULL, no string vacío
      await client.query("SELECT set_config('app.id_empresa', NULL, false)");
    }

    req.db = client; // los controllers usan req.db.query(...) en vez de db.query(...)
    next();
  } catch (err) {
    next(err);
  }
};

module.exports = attachTenantClient;