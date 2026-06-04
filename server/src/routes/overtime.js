const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const controller = require('../controllers/overtimeController');

router.get('/my', authenticate, controller.getMyOvertime);
router.get('/org', authenticate, authorize('ADMIN', 'MANAGER'), controller.getOrgOvertime);
router.put('/:id/approve', authenticate, authorize('ADMIN', 'MANAGER'), controller.approveOvertime);
router.put('/:id/reject', authenticate, authorize('ADMIN', 'MANAGER'), controller.rejectOvertime);

module.exports = router;
