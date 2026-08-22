const express = require('express');
const router = express.Router();
const { verifyToken } = require('../middleware/auth');
const attachTenantClient = require('../middleware/tenantContext');
const requireRole = require('../middleware/requireRole');
const adminController = require('../controllers/adminController');

// Solo ADMIN_INDUSYNC puede entrar a cualquier ruta de este archivo
router.use(verifyToken, attachTenantClient, requireRole(['ADMIN_INDUSYNC']));

router.get('/overview', adminController.getOverview);

module.exports = router;