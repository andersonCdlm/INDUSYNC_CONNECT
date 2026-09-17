// ===========================================================
// tenantContext.js: Middleware para adjuntar el cliente de la base de datos según el tenant (empresa) y el rol del usuario.
// ============================================================

const { pool } = require('../config/database');

const attachTenantClient = async (req, res, next) => {
  let client;
  try {
    client = await pool.connect();
    const esAdmin = req.user.role === 'ADMIN_INDUSYNC';
    const idEmpresa = req.user.id_empresa;

    await client.query("SELECT set_config('app.es_admin', $1, false)", [esAdmin ? 'true' : 'false']);
    
    if (idEmpresa !== null && idEmpresa !== undefined) {
      await client.query("SELECT set_config('app.id_empresa', $1, false)", [String(idEmpresa)]);
    } else {
      await client.query("SELECT set_config('app.id_empresa', NULL, false)");
    }

    req.db = client;

    // GARANTÍA DE LIBERACIÓN DE CONEXIÓN
    const originalJson = res.json.bind(res);
    res.json = function (data) {
      if (client) { client.release(); client = null; }
      return originalJson(data);
    };

    res.on('close', () => {
      if (client) { client.release(); client = null; }
    });

    next();
  } catch (err) {
    if (client) { client.release(); }
    console.error('💥 Error en attachTenantClient:', err.message);
    next(err);
  }
};

module.exports = attachTenantClient;