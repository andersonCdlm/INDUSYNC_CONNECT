const express = require('express');
const router = express.Router();
const { verifyToken } = require('../middleware/auth');
const attachTenantClient = require('../middleware/tenantContext');
const requireRole = require('../middleware/requireRole');
const adminController = require('../controllers/adminController');

// 🔒 Protección: Solo ADMIN_INDUSYNC puede acceder a estas rutas
router.use(verifyToken, attachTenantClient, requireRole(['ADMIN_INDUSYNC']));

// Resumen general del Super Admin
router.get('/overview', adminController.getOverview);

// Actualizar usuario (nombre, email, estado activo/inactivo)
router.patch('/usuarios/:id', adminController.updateUsuario);

// Actualizar empresa/suscripción (plan, precio, estado)
// ESTA ERA LA QUE FALTABA
router.patch('/empresas/:id', adminController.updateEmpresa);
router.patch('/dispositivos/:id', adminController.updateDispositivo);

module.exports = router;