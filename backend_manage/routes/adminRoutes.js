// ===========================================================
// adminRoutes.js: Rutas para la gestión de usuarios, empresas y dispositivos en el backend de gestión.
// ============================================================
const express = require('express');
const router = express.Router();
const { verifyToken } = require('../middleware/auth');
const attachTenantClient = require('../middleware/tenantContext');
const requireRole = require('../middleware/requireRole');
const adminController = require('../controllers/adminController');

// CORREGIDO: ADMIN_INDUSYNC y ADMIN_EMPRESA pueden acceder
router.use(verifyToken, attachTenantClient, requireRole(['ADMIN_INDUSYNC', 'ADMIN_EMPRESA']));

// ============================================================================
// RUTAS DE CONSULTA (GET)
// ============================================================================

// Resumen general del Super Admin (KPIs, métricas, flota, etc.)
router.get('/overview', adminController.getOverview);

// Listar todos los usuarios del sistema
router.get('/usuarios', adminController.listUsuarios);

// ============================================================================
// RUTAS DE ACTUALIZACIÓN (PATCH)
// ============================================================================

// Actualizar usuario (nombre, email, rol, estado activo/inactivo)
router.patch('/usuarios/:id', adminController.updateUsuario);

// Actualizar empresa/suscripción (plan, precio, estado, fecha de renovación)
router.patch('/empresas/:id', adminController.updateEmpresa);

// Actualizar dispositivo (nombre de máquina, ubicación, estado)
router.patch('/dispositivos/:id', adminController.updateDispositivo);

// ============================================================================
// RUTAS DE ELIMINACIÓN (DELETE)
// ============================================================================

// Eliminar dispositivo
router.delete('/dispositivos/:id', adminController.deleteDispositivo);

module.exports = router;