const express = require('express');
const router = express.Router();
const controller = require('../controllers/payrollRuleController');
const { authenticate, authorize } = require('../middleware/auth');

router.get('/', authenticate, controller.getRules);
router.put('/', authenticate, authorize('ADMIN'), controller.updateRules);

module.exports = router;
