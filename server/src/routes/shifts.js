const express = require('express');
const router = express.Router();
const shiftController = require('../controllers/shiftController');
const { authenticate, authorize } = require('../middleware/auth');

router.post('/', authenticate, authorize('ADMIN', 'MANAGER'), shiftController.createShift);
router.get('/', authenticate, shiftController.getShifts);
router.put('/:id', authenticate, authorize('ADMIN', 'MANAGER'), shiftController.updateShift);
router.delete('/:id', authenticate, authorize('ADMIN', 'MANAGER'), shiftController.deleteShift);
router.post('/assign', authenticate, authorize('ADMIN', 'MANAGER'), shiftController.assignShift);

module.exports = router;
