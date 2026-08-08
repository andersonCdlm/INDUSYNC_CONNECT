const jwt = require('jsonwebtoken');

const SECRET_KEY = process.env.JWT_SECRET || 'indusync_secret_key_2026_change_in_production';

// Middleware para verificar token JWT
const verifyToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({ 
      success: false, 
      message: 'No se proporcionó token de autenticación' 
    });
  }

  jwt.verify(token, SECRET_KEY, (err, user) => {
    if (err) {
      return res.status(403).json({ 
        success: false, 
        message: 'Token inválido o expirado' 
      });
    }
    req.user = user;
    next();
  });
};

// Middleware para verificar roles
const verifyRole = (roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ 
        success: false, 
        message: 'No tienes permisos suficientes' 
      });
    }
    next();
  };
};

module.exports = { verifyToken, verifyRole, SECRET_KEY };