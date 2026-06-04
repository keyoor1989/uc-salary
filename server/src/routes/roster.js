const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const controller = require('../controllers/rosterController');

router.post('/', authenticate, authorize('ADMIN', 'MANAGER'), controller.createRoster);
router.post('/bulk', authenticate, authorize('ADMIN', 'MANAGER'), controller.createBulkRoster);
router.get('/', authenticate, authorize('ADMIN', 'MANAGER'), controller.getRoster);
router.put('/:id', authenticate, authorize('ADMIN', 'MANAGER'), controller.updateRoster);
router.delete('/:id', authenticate, authorize('ADMIN', 'MANAGER'), controller.deleteRoster);
router.post('/week-offs', authenticate, authorize('ADMIN', 'MANAGER'), controller.assignWeekOffs);
router.get('/export', authenticate, authorize('ADMIN', 'MANAGER'), controller.exportRoster);
router.post('/import', authenticate, authorize('ADMIN', 'MANAGER'), controller.importRoster);

module.exports = router;
