const { z } = require('zod');
const prisma = require('../utils/prisma');

const requestCorrectionSchema = z.object({
  attendanceId: z.string().uuid(),
  requestedClockIn: z.string().datetime().optional(),
  requestedClockOut: z.string().datetime().optional(),
  reason: z.string().min(1),
});

const actionSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED']),
  notes: z.string().optional(),
});

exports.requestCorrection = async (req, res, next) => {
  try {
    const data = requestCorrectionSchema.parse(req.body);
    const userId = req.user.id;
    const orgId = req.user.orgId;

    // Verify attendance belongs to current user and org
    const attendance = await prisma.attendance.findFirst({
      where: {
        id: data.attendanceId,
        userId,
        orgId,
      },
    });

    if (!attendance) {
      return res.status(404).json({ success: false, message: 'Attendance record not found' });
    }

    const correction = await prisma.attendanceCorrection.create({
      data: {
        userId,
        orgId,
        attendanceId: data.attendanceId,
        requestedClockIn: data.requestedClockIn ? new Date(data.requestedClockIn) : null,
        requestedClockOut: data.requestedClockOut ? new Date(data.requestedClockOut) : null,
        reason: data.reason,
      },
      include: {
        attendance: true,
      },
    });

    res.status(201).json({ success: true, data: correction });
  } catch (error) {
    next(error);
  }
};

exports.getMyCorrections = async (req, res, next) => {
  try {
    const userId = req.user.id;

    const corrections = await prisma.attendanceCorrection.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        attendance: true,
      },
    });

    res.json({ success: true, data: corrections });
  } catch (error) {
    next(error);
  }
};

exports.getOrgCorrections = async (req, res, next) => {
  try {
    const orgId = req.user.orgId;
    const { status } = req.query;

    const corrections = await prisma.attendanceCorrection.findMany({
      where: {
        orgId,
        ...(status && { status }),
      },
      include: {
        user: {
          select: { id: true, name: true, phone: true, designation: true },
        },
        attendance: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, data: corrections });
  } catch (error) {
    next(error);
  }
};

exports.actionOnCorrection = async (req, res, next) => {
  try {
    const { id } = req.params;
    const data = actionSchema.parse(req.body);
    const correctedBy = req.user.id;
    const orgId = req.user.orgId;

    const correction = await prisma.attendanceCorrection.findFirst({
      where: {
        id,
        orgId,
        status: 'PENDING',
      },
    });

    if (!correction) {
      return res.status(404).json({ success: false, message: 'Correction request not found or already processed' });
    }

    const updated = await prisma.attendanceCorrection.update({
      where: { id },
      data: {
        status: data.status,
        correctedBy,
        correctedAt: new Date(),
        notes: data.notes || correction.notes,
      },
      include: {
        user: {
          select: { id: true, name: true, phone: true, designation: true },
        },
        attendance: true,
      },
    });

    // If APPROVED, also update the attendance record
    if (data.status === 'APPROVED') {
      const updateData = {};
      if (correction.requestedClockIn) updateData.clockIn = correction.requestedClockIn;
      if (correction.requestedClockOut) {
        updateData.clockOut = correction.requestedClockOut;
        // Recalculate workHours if both clockIn and clockOut are present
        const clockIn = correction.requestedClockIn || correction.attendance?.clockIn;
        if (clockIn) {
          const workHours = (new Date(correction.requestedClockOut) - new Date(clockIn)) / (1000 * 60 * 60);
          updateData.workHours = parseFloat(workHours.toFixed(2));
        }
      }

      if (Object.keys(updateData).length > 0) {
        await prisma.attendance.update({
          where: { id: correction.attendanceId },
          data: updateData,
        });
      }
    }

    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};
