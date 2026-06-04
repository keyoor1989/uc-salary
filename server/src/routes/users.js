const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { authenticate, authorize } = require('../middleware/auth');

router.post('/', authenticate, authorize('ADMIN', 'MANAGER'), userController.createUser);
router.get('/', authenticate, authorize('ADMIN', 'MANAGER'), userController.getUsers);
router.get('/:id', authenticate, authorize('ADMIN', 'MANAGER'), userController.getUser);
router.put('/:id', authenticate, authorize('ADMIN', 'MANAGER'), userController.updateUser);
router.delete('/:id', authenticate, authorize('ADMIN'), userController.deleteUser);

module.exports = router;
