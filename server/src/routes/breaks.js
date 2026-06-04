const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const controller = require('../controllers/breakController');

router.post('/start', authenticate, controller.startBreak);
router.post('/:id/end', authenticate, controller.endBreak);
router.get('/my', authenticate, controller.getMyBreaks);
router.get('/org', authenticate, authorize('ADMIN', 'MANAGER'), controller.getOrgBreaks);
router.get('/today', authenticate, controller.getTodayBreak);

module.exports = router;
