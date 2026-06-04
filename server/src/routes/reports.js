const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middleware/auth');
const controller = require('../controllers/reportController');

router.get('/daily-attendance', authenticate, authorize('ADMIN', 'MANAGER'), controller.dailyAttendance);
router.get('/attendance-detailed', authenticate, authorize('ADMIN', 'MANAGER'), controller.attendanceDetailed);
router.get('/attendance-summary', authenticate, authorize('ADMIN', 'MANAGER'), controller.attendanceSummary);
router.get('/late-arrivals', authenticate, authorize('ADMIN', 'MANAGER'), controller.lateArrivals);
router.get('/early-leavings', authenticate, authorize('ADMIN', 'MANAGER'), controller.earlyLeavings);
router.get('/overtime', authenticate, authorize('ADMIN', 'MANAGER'), controller.overtime);
router.get('/leaves', authenticate, authorize('ADMIN', 'MANAGER'), controller.leaves);
router.get('/roster', authenticate, authorize('ADMIN', 'MANAGER'), controller.roster);
router.get('/salary-sheet', authenticate, authorize('ADMIN', 'MANAGER'), controller.salarySheet);

module.exports = router;
