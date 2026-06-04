const express = require('express');
const router = express.Router();
const branchController = require('../controllers/branchController');
const { authenticate, authorize } = require('../middleware/auth');

router.post('/', authenticate, authorize('ADMIN'), branchController.createBranch);
router.get('/', authenticate, branchController.getBranches);
router.put('/:id', authenticate, authorize('ADMIN'), branchController.updateBranch);
router.delete('/:id', authenticate, authorize('ADMIN'), branchController.deleteBranch);

module.exports = router;
