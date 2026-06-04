const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const correctionController = require('../controllers/attendanceCorrectionController');

router.post('/', authenticate, correctionController.requestCorrection);
router.get('/my', authenticate, correctionController.getMyCorrections);
router.get('/org', authenticate, authorize('ADMIN', 'MANAGER'), correctionController.getOrgCorrections);
router.put('/:id/action', authenticate, authorize('ADMIN', 'MANAGER'), correctionController.actionOnCorrection);

module.exports = router;
