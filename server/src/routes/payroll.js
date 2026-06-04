const express = require('express');
const router = express.Router();
const payrollController = require('../controllers/payrollController');
const { authenticate, authorize } = require('../middleware/auth');

router.post('/generate', authenticate, authorize('ADMIN', 'MANAGER'), payrollController.generatePayroll);
router.get('/my', authenticate, payrollController.getMyPayrolls);
router.get('/org', authenticate, authorize('ADMIN', 'MANAGER'), payrollController.getOrgPayrolls);
router.put('/:id/approve', authenticate, authorize('ADMIN'), payrollController.approvePayroll);
router.put('/:id/paid', authenticate, authorize('ADMIN'), payrollController.markPaid);
router.put('/:id/finalise', authenticate, authorize('ADMIN'), payrollController.finalisePayroll);
router.put('/:id/unfinalise', authenticate, authorize('ADMIN'), payrollController.unfinalisePayroll);
router.post('/:id/payment', authenticate, authorize('ADMIN'), payrollController.recordPayment);
router.get('/:id/payments', authenticate, authorize('ADMIN'), payrollController.getPayments);
router.get('/:id/payslip', authenticate, payrollController.generatePayslip);

module.exports = router;
