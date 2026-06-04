const express = require('express');
const router = express.Router();
const advanceController = require('../controllers/advanceController');
const { authenticate, authorize } = require('../middleware/auth');

router.post('/', authenticate, advanceController.createAdvance);
router.get('/my', authenticate, advanceController.getMyAdvances);
router.get('/org', authenticate, authorize('ADMIN', 'MANAGER'), advanceController.getOrgAdvances);
router.put('/:id/action', authenticate, authorize('ADMIN', 'MANAGER'), advanceController.actionAdvance);

module.exports = router;
