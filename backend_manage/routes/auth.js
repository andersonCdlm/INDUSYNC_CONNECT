// ===========================================================
// auth.js: Rutas para la autenticación de usuarios en el backend de gestión.
// ============================================================
const express = require('express');
const router = express.Router();
const { verifyToken } = require('../middleware/auth');
const attachTenantClient = require('../middleware/tenantContext');
const authController = require('../controllers/authController');

// LOGIN: SIN verifyToken/attachTenantClient — todavía no existe token.
router.post('/login', authController.login);

// A partir de aquí SÍ existe token → aplica el contexto de tenant normal.
router.use(verifyToken, attachTenantClient);

router.get('/verify', authController.verify);
router.post('/logout', authController.logout);
router.put('/change-password', authController.changePassword);

module.exports = router;