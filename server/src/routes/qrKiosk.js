const express = require('express');
const router = express.Router();
const qrKioskController = require('../controllers/qrKioskController');
const { authenticate, authorize } = require('../middleware/auth');

router.post('/generate', authenticate, authorize('ADMIN', 'MANAGER'), qrKioskController.generateQr);
router.get('/active', authenticate, qrKioskController.getActiveQr);
router.post('/scan', authenticate, qrKioskController.scanQr);

module.exports = router;
