/**
 * Middleware para verificar que el usuario tenga al menos uno de los roles permitidos.
 * 
 * Uso:
 *
 *    router.post('/maquinas', verifyToken, attachTenantClient, requireRole(['ADMIN_INDUSYNC', 'ADMIN_EMPRESA']), crearMaquina);
 * 
 * @param {string[]} rolesPermitidos - Array de roles que tienen acceso (ej: ['ADMIN_INDUSYNC', 'ADMIN_EMPRESA'])
 * @returns {Function} Middleware de Express
 **/
const requireRole = (rolesPermitidos) => {
  return (req, res, next) => {
    // Verificar que req.user exista (debe venir después de verifyToken)
    if (!req.user || !req.user.role) {
      return res.status(401).json({
        success: false,
        message: 'No autenticado'
      });
    }

    // Verificar si el rol del usuario está en la lista de roles permitidos
    if (!rolesPermitidos.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Acceso denegado. Se requiere uno de los siguientes roles: ${rolesPermitidos.join(', ')}`
      });
    }

    // El usuario tiene el rol necesario, continuar
    next();
  };
};

module.exports = requireRole;