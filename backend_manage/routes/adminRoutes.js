const express = require('express');
const router = express.Router();
const { verifyToken } = require('../middleware/auth');
const adminController = require('../controllers/adminController');

// Proteger todas las rutas de admin exigiendo un token válido
router.use(verifyToken);

// Endpoint que el frontend está solicitando
router.get('/overview', adminController.getOverview);

module.exports = router;