const { z } = require('zod');
const prisma = require('../utils/prisma');

const startBreakSchema = z.object({
  note: z.string().optional(),
  type: z.enum(['PAID', 'UNPAID']).optional(),
});

exports.startBreak = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const orgId = req.user.orgId;
    const data = startBreakSchema.parse(req.body);

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Find today's active attendance
    const attendance = await prisma.attendance.findFirst({
      where: {
        userId,
        clockIn: { gte: today, lt: tomorrow },
      },
    });

    if (!attendance) {
      return res.status(400).json({
        success: false,
        message: 'No attendance record found for today. Please clock in first.',
      });
    }

    // Check if there's already an active break
    const activeBreak = await prisma.break.findFirst({
      where: {
        userId,
        status: 'ACTIVE',
      },
    });

    if (activeBreak) {
      return res.status(400).json({
        success: false,
        message: 'You already have an active break',
        data: activeBreak,
      });
    }

    const breakRecord = await prisma.break.create({
      data: {
        userId,
        orgId,
        attendanceId: attendance.id,
        startTime: new Date(),
        type: data.type || 'UNPAID',
        note: data.note,
      },
    });

    res.status(201).json({ success: true, data: breakRecord });
  } catch (error) {
    next(error);
  }
};

exports.endBreak = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const orgId = req.user.orgId;

    const breakRecord = await prisma.break.findFirst({
      where: {
        id,
        userId,
        orgId,
        status: 'ACTIVE',
      },
    });

    if (!breakRecord) {
      return res.status(404).json({
        success: false,
        message: 'Active break not found',
      });
    }

    const endTime = new Date();
    const duration = (endTime - new Date(breakRecord.startTime)) / (1000 * 60 * 60);

    const updated = await prisma.$transaction(async (tx) => {
      const updatedBreak = await tx.break.update({
        where: { id },
        data: {
          endTime,
          duration: parseFloat(duration.toFixed(2)),
          status: 'COMPLETED',
        },
      });

      // Update attendance breakDuration
      if (breakRecord.attendanceId) {
        const attendanceBreaks = await tx.break.findMany({
          where: {
            attendanceId: breakRecord.attendanceId,
            status: 'COMPLETED',
          },
        });
        const totalBreakDuration = attendanceBreaks.reduce((sum, b) => sum + (b.duration || 0), 0);

        await tx.attendance.update({
          where: { id: breakRecord.attendanceId },
          data: { breakDuration: parseFloat(totalBreakDuration.toFixed(2)) },
        });
      }

      return updatedBreak;
    });

    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

exports.getMyBreaks = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { startDate, endDate } = req.query;

    const where = { userId };
    if (startDate || endDate) {
      where.startTime = {};
      if (startDate) where.startTime.gte = new Date(startDate);
      if (endDate) where.startTime.lte = new Date(endDate);
    }

    const breaks = await prisma.break.findMany({
      where,
      orderBy: { startTime: 'desc' },
    });

    res.json({ success: true, data: breaks });
  } catch (error) {
    next(error);
  }
};

exports.getOrgBreaks = async (req, res, next) => {
  try {
    const orgId = req.user.orgId;
    const { startDate, endDate, userId } = req.query;

    const where = { orgId };
    if (userId) where.userId = userId;
    if (startDate || endDate) {
      where.startTime = {};
      if (startDate) where.startTime.gte = new Date(startDate);
      if (endDate) where.startTime.lte = new Date(endDate);
    }

    const breaks = await prisma.break.findMany({
      where,
      include: {
        user: {
          select: { id: true, name: true, phone: true, designation: true },
        },
      },
      orderBy: { startTime: 'desc' },
    });

    res.json({ success: true, data: breaks });
  } catch (error) {
    next(error);
  }
};

exports.getTodayBreak = async (req, res, next) => {
  try {
    const userId = req.user.id;

    const breakRecord = await prisma.break.findFirst({
      where: {
        userId,
        status: 'ACTIVE',
      },
    });

    res.json({ success: true, data: breakRecord });
  } catch (error) {
    next(error);
  }
};
