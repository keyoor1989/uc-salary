const express = require('express');
const router = express.Router();
const leaveController = require('../controllers/leaveController');
const { authenticate, authorize } = require('../middleware/auth');

router.post('/', authenticate, leaveController.createLeave);
router.get('/my', authenticate, leaveController.getMyLeaves);
router.get('/org', authenticate, authorize('ADMIN', 'MANAGER'), leaveController.getOrgLeaves);
router.put('/:id/action', authenticate, authorize('ADMIN', 'MANAGER'), leaveController.actionLeave);
router.put('/:id/cancel', authenticate, leaveController.cancelLeave);

module.exports = router;
