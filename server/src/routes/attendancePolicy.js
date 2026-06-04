const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const controller = require('../controllers/attendancePolicyController');

router.get('/', authenticate, authorize('ADMIN', 'MANAGER'), controller.getPolicy);
router.put('/', authenticate, authorize('ADMIN', 'MANAGER'), controller.updatePolicy);
router.get('/users/:id/attendance-methods', authenticate, authorize('ADMIN', 'MANAGER'), controller.getUserMethods);
router.put('/users/:id/attendance-methods', authenticate, authorize('ADMIN', 'MANAGER'), controller.updateUserMethods);

module.exports = router;
