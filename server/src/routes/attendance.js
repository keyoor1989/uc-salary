const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const attendanceController = require('../controllers/attendanceController');
const { authenticate, authorize } = require('../middleware/auth');

const uploadsDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname)}`;
    cb(null, unique);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Only image files are allowed'));
  },
});

router.post('/clock-in', authenticate, upload.single('selfie'), attendanceController.clockIn);
router.post('/clock-out', authenticate, upload.single('selfie'), attendanceController.clockOut);
router.get('/today', authenticate, attendanceController.getTodayAttendance);
router.get('/my', authenticate, attendanceController.getMyAttendance);
router.get('/org', authenticate, authorize('ADMIN', 'MANAGER'), attendanceController.getOrgAttendance);
router.put('/:id/correct', authenticate, authorize('ADMIN', 'MANAGER'), attendanceController.correctAttendance);

module.exports = router;
