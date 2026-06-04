require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const authRoutes = require('./routes/auth');
const attendanceRoutes = require('./routes/attendance');
const userRoutes = require('./routes/users');
const shiftRoutes = require('./routes/shifts');
const leaveRoutes = require('./routes/leaves');
const payrollRoutes = require('./routes/payroll');
const advanceRoutes = require('./routes/advances');
const payrollRuleRoutes = require('./routes/payrollRules');
const attendancePolicyRoutes = require('./routes/attendancePolicy');
const branchRoutes = require('./routes/branches');
const qrKioskRoutes = require('./routes/qrKiosk');
const faceRoutes = require('./routes/face');
const breakRoutes = require('./routes/breaks');
const correctionRoutes = require('./routes/corrections');
const rosterRoutes = require('./routes/roster');
const overtimeRoutes = require('./routes/overtime');
const reportRoutes = require('./routes/reports');
const errorHandler = require('./middleware/errorHandler');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/users', userRoutes);
app.use('/api/shifts', shiftRoutes);
app.use('/api/leaves', leaveRoutes);
app.use('/api/payroll', payrollRoutes);
app.use('/api/advances', advanceRoutes);
app.use('/api/payroll-rules', payrollRuleRoutes);
app.use('/api/attendance-policy', attendancePolicyRoutes);
app.use('/api/branches', branchRoutes);
app.use('/api/qr-kiosk', qrKioskRoutes);
app.use('/api/face', faceRoutes);
app.use('/api/breaks', breakRoutes);
app.use('/api/corrections', correctionRoutes);
app.use('/api/roster', rosterRoutes);
app.use('/api/overtime', overtimeRoutes);
app.use('/api/reports', reportRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

// Error handler
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`🚀 SalaryBox API running on http://localhost:${PORT}`);
});
