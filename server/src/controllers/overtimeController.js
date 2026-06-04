const { z } = require('zod');
const prisma = require('../utils/prisma');

const actionSchema = z.object({
  note: z.string().optional(),
});

exports.getMyOvertime = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { startDate, endDate, status } = req.query;

    const where = { userId };
    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date.gte = new Date(startDate);
      if (endDate) where.date.lte = new Date(endDate);
    }
    if (status) where.status = status;

    const records = await prisma.overtimeRecord.findMany({
      where,
      orderBy: { date: 'desc' },
    });

    res.json({ success: true, data: records });
  } catch (error) {
    next(error);
  }
};

exports.getOrgOvertime = async (req, res, next) => {
  try {
    const orgId = req.user.orgId;
    const { startDate, endDate, status, userId } = req.query;

    const where = { orgId };
    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date.gte = new Date(startDate);
      if (endDate) where.date.lte = new Date(endDate);
    }
    if (status) where.status = status;
    if (userId) where.userId = userId;

    const records = await prisma.overtimeRecord.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, designation: true } },
      },
      orderBy: { date: 'desc' },
    });

    res.json({ success: true, data: records });
  } catch (error) {
    next(error);
  }
};

exports.approveOvertime = async (req, res, next) => {
  try {
    const { id } = req.params;
    const orgId = req.user.orgId;
    const adminId = req.user.id;
    const data = actionSchema.parse(req.body || {});

    const record = await prisma.overtimeRecord.findFirst({
      where: { id, orgId },
    });

    if (!record) {
      return res.status(404).json({ success: false, message: 'Overtime record not found' });
    }

    if (record.status !== 'PENDING') {
      return res.status(400).json({ success: false, message: 'Overtime record is not pending' });
    }

    const updated = await prisma.$transaction([
      prisma.overtimeRecord.update({
        where: { id },
        data: {
          status: 'APPROVED',
          approvedBy: adminId,
          approvedAt: new Date(),
          note: data.note || record.note,
        },
      }),
      prisma.attendance.update({
        where: { id: record.attendanceId },
        data: { isOvertimeApproved: true },
      }),
    ]);

    res.json({ success: true, data: updated[0] });
  } catch (error) {
    next(error);
  }
};

exports.rejectOvertime = async (req, res, next) => {
  try {
    const { id } = req.params;
    const orgId = req.user.orgId;
    const adminId = req.user.id;
    const data = actionSchema.parse(req.body || {});

    const record = await prisma.overtimeRecord.findFirst({
      where: { id, orgId },
    });

    if (!record) {
      return res.status(404).json({ success: false, message: 'Overtime record not found' });
    }

    if (record.status !== 'PENDING') {
      return res.status(400).json({ success: false, message: 'Overtime record is not pending' });
    }

    const updated = await prisma.overtimeRecord.update({
      where: { id },
      data: {
        status: 'REJECTED',
        approvedBy: adminId,
        approvedAt: new Date(),
        note: data.note || record.note,
      },
    });

    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};
