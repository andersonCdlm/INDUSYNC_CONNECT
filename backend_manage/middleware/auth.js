// ===========================================================
// auth.js: Middleware para la autenticación de usuarios en el backend de gestión.
// ============================================================
const jwt = require('jsonwebtoken');

// ============================================================================
// CONFIGURACIÓN DE SEGURIDAD
// ============================================================================
const SECRET_KEY = process.env.JWT_SECRET;

// Validar que JWT_SECRET exista (crítico para producción)
if (!SECRET_KEY) {
  console.error('ERROR CRÍTICO: JWT_SECRET no está definido en las variables de entorno');
  console.error(' Agrega JWT_SECRET=tu_clave_secreta_segura en tu archivo .env');
  // En desarrollo usamos un valor por defecto, pero en producción debería fallar
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET es obligatorio en producción');
  }
}

const FALLBACK_SECRET = 'indusync_secret_key_2026_change_in_production';
const JWT_SECRET = SECRET_KEY || FALLBACK_SECRET;

// ============================================================================
// MIDDLEWARE: Verificar Token JWT
// ============================================================================
const verifyToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Formato: "Bearer TOKEN"

  if (!token) {
    return res.status(401).json({ 
      success: false, 
      message: 'No se proporcionó token de autenticación',
      code: 'NO_TOKEN'
    });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      // Diferenciar entre token expirado y token inválido
      if (err.name === 'TokenExpiredError') {
        return res.status(401).json({ 
          success: false, 
          message: 'El token ha expirado. Por favor, inicia sesión nuevamente',
          code: 'TOKEN_EXPIRED'
        });
      }
      
      return res.status(403).json({ 
        success: false, 
        message: 'Token inválido o mal formado',
        code: 'INVALID_TOKEN'
      });
    }
    
    // Adjuntar información del usuario decodificada al request
    req.user = user;
    next();
  });
};

// ============================================================================
// MIDDLEWARE: Verificar Roles (Autorización)
// ============================================================================
const verifyRole = (roles) => {
  return (req, res, next) => {
    // Asegurar que roles sea siempre un array
    const allowedRoles = Array.isArray(roles) ? roles : [roles];
    
    // Verificar que el usuario tenga alguno de los roles permitidos
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ 
        success: false, 
        message: `No tienes permisos suficientes para acceder a este recurso. Se requiere: ${allowedRoles.join(', ')}`,
        code: 'INSUFFICIENT_PERMISSIONS'
      });
    }
    
    next();
  };
};

// ============================================================================
// MIDDLEWARE OPCIONAL: Verificar propiedad de recurso (Owner Check)
// ============================================================================
const verifyOwnership = (modelName = 'User') => {
  return (req, res, next) => {
    // Si es ADMIN_INDUSYNC, tiene acceso a todo
    if (req.user.role === 'ADMIN_INDUSYNC') {
      return next();
    }
    
    // Para otros roles, verificar que el recurso pertenezca a su empresa
    const resourceId = req.params.id || req.body.id_empresa;
    
    if (!resourceId) {
      return res.status(400).json({ 
        success: false, 
        message: 'No se puede verificar la propiedad del recurso',
        code: 'MISSING_RESOURCE_ID'
      });
    }
    
    // Si el usuario es ADMIN_EMPRESA, verificar que el recurso sea de su empresa
    if (req.user.role === 'ADMIN_EMPRESA' && req.user.id_empresa) {
      if (parseInt(resourceId) !== parseInt(req.user.id_empresa)) {
        return res.status(403).json({ 
          success: false, 
          message: 'No tienes acceso a este recurso de otra empresa',
          code: 'CROSS_COMPANY_ACCESS_DENIED'
        });
      }
    }
    
    next();
  };
};

// ============================================================================
// EXPORTS
// ============================================================================
module.exports = { 
  verifyToken, 
  verifyRole, 
  verifyOwnership,
  JWT_SECRET 
};