const { z } = require('zod');
const prisma = require('../utils/prisma');
const { applyAttendanceRules, calculateOvertime, getAttendanceTiming } = require('../services/attendanceRules');

const correctAttendanceSchema = z.object({
  clockIn: z.string().datetime().optional(),
  clockOut: z.string().datetime().optional(),
  status: z.enum(['PRESENT', 'ABSENT', 'HALF_DAY', 'LATE', 'ON_LEAVE']).optional(),
  note: z.string().optional(),
});

const clockInSchema = z.object({
  lat: z.coerce.number().optional(),
  lng: z.coerce.number().optional(),
  note: z.string().optional(),
  method: z.enum(['GPS', 'QR', 'FACE', 'BIOMETRIC', 'MANUAL']).optional(),
  branchId: z.string().optional(),
});

const clockOutSchema = z.object({
  lat: z.coerce.number().optional(),
  lng: z.coerce.number().optional(),
  method: z.enum(['GPS', 'QR', 'FACE', 'BIOMETRIC', 'MANUAL']).optional(),
  branchId: z.string().optional(),
});

// Calculate distance in meters between two coordinates
function getDistanceFromLatLngInMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function parseTime(timeStr) {
  const [hours, minutes] = timeStr.split(':').map(Number);
  return { hours, minutes };
}

function isLate(timing, clockInTime) {
  if (!timing?.startTime) return false;
  const { hours, minutes } = parseTime(timing.startTime);
  const shiftStart = new Date(clockInTime);
  shiftStart.setHours(hours, minutes, 0, 0);
  const graceEnd = new Date(shiftStart.getTime() + timing.gracePeriod * 60000);
  return clockInTime > graceEnd;
}

exports.clockIn = async (req, res, next) => {
  try {
    const data = clockInSchema.parse(req.body);
    const userId = req.user.id;
    const orgId = req.user.orgId;

    // Check if already clocked in today
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const existing = await prisma.attendance.findFirst({
      where: {
        userId,
        clockIn: { gte: today, lt: tomorrow },
      },
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'Already clocked in today',
        data: existing,
      });
    }

    // Fetch org, user shift, and attendance policy for geofencing + shift check + method validation
    const [org, user, policy] = await Promise.all([
      prisma.organization.findUnique({ where: { id: orgId } }),
      prisma.user.findUnique({
        where: { id: userId },
        include: { shift: true },
      }),
      prisma.attendancePolicy.findUnique({ where: { orgId } }),
    ]);

    // Validate attendance method
    if (data.method && !user.allowedMethods.includes(data.method)) {
      return res.status(400).json({
        success: false,
        message: 'Attendance method not allowed for this employee',
      });
    }

    // Validate geofence requirement from policy
    if (policy?.requireGeofence && (data.lat == null || data.lng == null)) {
      return res.status(400).json({
        success: false,
        message: 'Geofence location is required',
      });
    }

    // Validate selfie requirement from policy
    if (policy?.requireSelfie && !req.file) {
      return res.status(400).json({
        success: false,
        message: 'Selfie is required for attendance',
      });
    }

    let status = 'PRESENT';
    let outsideGeofence = false;

    // Geofence check
    if (org?.lat != null && org?.lng != null && data.lat != null && data.lng != null) {
      const distance = getDistanceFromLatLngInMeters(org.lat, org.lng, data.lat, data.lng);
      if (distance > org.geofenceRadius) {
        outsideGeofence = true;
        status = 'LATE';
      }
    }

    // Shift-based late detection
    const now = new Date();
    if (isLate(getAttendanceTiming(user), now)) {
      status = 'LATE';
    }

    const branchId = data.branchId || user?.branchId || null;
    if (branchId) {
      const branch = await prisma.branch.findFirst({
        where: { id: branchId, orgId, isActive: true },
      });
      if (!branch) {
        return res.status(400).json({
          success: false,
          message: 'Invalid branch for attendance',
        });
      }
    }

    const selfieUrl = req.file ? `/uploads/${req.file.filename}` : null;

    let attendance = await prisma.attendance.create({
      data: {
        userId,
        orgId,
        branchId,
        clockIn: now,
        clockInLat: data.lat,
        clockInLng: data.lng,
        clockInSelfieUrl: selfieUrl,
        status,
        method: data.method || 'GPS',
        note: data.note || (outsideGeofence ? 'Outside geofence' : undefined),
      },
    });

    // Apply attendance policy rules (late threshold, etc.)
    const ruleResult = await applyAttendanceRules(attendance, policy);
    if (ruleResult.status !== attendance.status || ruleResult.notes.length > 0) {
      attendance = await prisma.attendance.update({
        where: { id: attendance.id },
        data: {
          status: ruleResult.status,
          note: [attendance.note, ...ruleResult.notes].filter(Boolean).join(' | '),
        },
      });
    }

    res.status(201).json({
      success: true,
      data: attendance,
      meta: {
        outsideGeofence,
        geofenceRadius: org?.geofenceRadius,
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.clockOut = async (req, res, next) => {
  try {
    const data = clockOutSchema.parse(req.body);
    const userId = req.user.id;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const attendance = await prisma.attendance.findFirst({
      where: {
        userId,
        clockIn: { gte: today, lt: tomorrow },
        clockOut: null,
      },
    });

    if (!attendance) {
      return res.status(400).json({
        success: false,
        message: 'No active clock-in found for today',
      });
    }

    const orgId = req.user.orgId;

    // Fetch user and policy for method validation
    const [user, policy] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, include: { shift: true } }),
      prisma.attendancePolicy.findUnique({ where: { orgId } }),
    ]);

    // Validate attendance method
    if (data.method && !user.allowedMethods.includes(data.method)) {
      return res.status(400).json({
        success: false,
        message: 'Attendance method not allowed for this employee',
      });
    }

    // Validate geofence requirement from policy
    if (policy?.requireGeofence && (data.lat == null || data.lng == null)) {
      return res.status(400).json({
        success: false,
        message: 'Geofence location is required',
      });
    }

    // Validate selfie requirement from policy
    if (policy?.requireSelfie && !req.file) {
      return res.status(400).json({
        success: false,
        message: 'Selfie is required for attendance',
      });
    }

    const clockOut = new Date();
    const workHours = (clockOut - new Date(attendance.clockIn)) / (1000 * 60 * 60);
    const selfieUrl = req.file ? `/uploads/${req.file.filename}` : null;

    // Calculate overtime
    let overtimeMinutes = 0;
    let isOvertimeApproved = false;
    const userTiming = getAttendanceTiming(user);

    if (policy?.overtimeEnabled && userTiming?.endTime) {
      overtimeMinutes = calculateOvertime(
        { ...attendance, clockOut },
        userTiming,
        policy
      );

      if (overtimeMinutes > 0) {
        isOvertimeApproved = policy.autoApproveOvertime;

        // Create overtime record
        await prisma.overtimeRecord.create({
          data: {
            userId,
            orgId,
            attendanceId: attendance.id,
            date: new Date(clockOut.setHours(0, 0, 0, 0)),
            minutes: overtimeMinutes,
            status: policy.autoApproveOvertime ? 'APPROVED' : 'PENDING',
            approvedBy: policy.autoApproveOvertime ? userId : null,
            approvedAt: policy.autoApproveOvertime ? new Date() : null,
          },
        });
      }
    }

    let updated = await prisma.attendance.update({
      where: { id: attendance.id },
      data: {
        clockOut,
        clockOutLat: data.lat,
        clockOutLng: data.lng,
        clockOutSelfieUrl: selfieUrl,
        workHours: parseFloat(workHours.toFixed(2)),
        overtimeMinutes,
        isOvertimeApproved,
      },
    });

    // Apply attendance policy rules (early out threshold, etc.)
    const ruleResult = await applyAttendanceRules(updated, policy);
    if (ruleResult.status !== updated.status || ruleResult.notes.length > 0) {
      updated = await prisma.attendance.update({
        where: { id: updated.id },
        data: {
          status: ruleResult.status,
          note: [updated.note, ...ruleResult.notes].filter(Boolean).join(' | '),
        },
      });
    }

    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

exports.getTodayAttendance = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const attendance = await prisma.attendance.findFirst({
      where: {
        userId,
        clockIn: { gte: today, lt: tomorrow },
      },
    });

    res.json({ success: true, data: attendance });
  } catch (error) {
    next(error);
  }
};

exports.getMyAttendance = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { startDate, endDate } = req.query;

    const where = { userId };
    if (startDate || endDate) {
      where.clockIn = {};
      if (startDate) where.clockIn.gte = new Date(startDate);
      if (endDate) where.clockIn.lte = new Date(endDate);
    }

    const attendance = await prisma.attendance.findMany({
      where,
      orderBy: { clockIn: 'desc' },
    });

    res.json({ success: true, data: attendance });
  } catch (error) {
    next(error);
  }
};

exports.getOrgAttendance = async (req, res, next) => {
  try {
    const orgId = req.user.orgId;
    const { date, branchId } = req.query;

    const targetDate = date ? new Date(date) : new Date();
    targetDate.setHours(0, 0, 0, 0);
    const nextDay = new Date(targetDate);
    nextDay.setDate(nextDay.getDate() + 1);

    const scopedBranchId = req.user.branchId || branchId;
    if (scopedBranchId) {
      const branch = await prisma.branch.findFirst({
        where: { id: scopedBranchId, orgId, isActive: true },
      });
      if (!branch) {
        return res.status(400).json({ success: false, message: 'Invalid branch' });
      }
    }

    const attendance = await prisma.attendance.findMany({
      where: {
        orgId,
        ...(scopedBranchId ? { branchId: scopedBranchId } : {}),
        clockIn: { gte: targetDate, lt: nextDay },
      },
      include: {
        branch: true,
        user: {
          select: { id: true, name: true, phone: true, designation: true, profileImageUrl: true, branchId: true, branch: true },
        },
      },
      orderBy: { clockIn: 'desc' },
    });

    res.json({ success: true, data: attendance });
  } catch (error) {
    next(error);
  }
};

exports.correctAttendance = async (req, res, next) => {
  try {
    const { id } = req.params;
    const data = correctAttendanceSchema.parse(req.body);
    const orgId = req.user.orgId;

    const attendance = await prisma.attendance.findFirst({
      where: { id, orgId },
    });

    if (!attendance) {
      return res.status(404).json({ success: false, message: 'Attendance record not found' });
    }

    const updateData = {};
    if (data.clockIn !== undefined) updateData.clockIn = new Date(data.clockIn);
    if (data.clockOut !== undefined) updateData.clockOut = new Date(data.clockOut);
    if (data.status !== undefined) updateData.status = data.status;
    if (data.note !== undefined) updateData.note = data.note;

    // Recalculate workHours if clockOut is being set and clockIn exists
    if (data.clockOut !== undefined || data.clockIn !== undefined) {
      const clockIn = updateData.clockIn || attendance.clockIn;
      const clockOut = updateData.clockOut || attendance.clockOut;
      if (clockIn && clockOut) {
        const workHours = (new Date(clockOut) - new Date(clockIn)) / (1000 * 60 * 60);
        updateData.workHours = parseFloat(workHours.toFixed(2));
      }
    }

    const updated = await prisma.attendance.update({
      where: { id },
      data: updateData,
    });

    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};
