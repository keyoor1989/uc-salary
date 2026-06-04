const { z } = require('zod');
const prisma = require('../utils/prisma');
const { sendPushToUser } = require('../utils/notifications');

const createLeaveSchema = z.object({
  type: z.enum(['CASUAL', 'SICK', 'EARNED', 'UNPAID', 'MATERNITY', 'PATERNITY', 'OTHER']),
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
  reason: z.string().optional(),
});

const actionSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED']),
});

exports.createLeave = async (req, res, next) => {
  try {
    const data = createLeaveSchema.parse(req.body);
    const userId = req.user.id;
    const orgId = req.user.orgId;

    const start = new Date(data.startDate);
    const end = new Date(data.endDate);
    const days = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1;

    if (days <= 0) {
      return res.status(400).json({ success: false, message: 'Invalid date range' });
    }

    const leave = await prisma.leave.create({
      data: {
        userId,
        orgId,
        type: data.type,
        startDate: start,
        endDate: end,
        days,
        reason: data.reason,
      },
    });

    res.status(201).json({ success: true, data: leave });
  } catch (error) {
    next(error);
  }
};

exports.getMyLeaves = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const leaves = await prisma.leave.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: leaves });
  } catch (error) {
    next(error);
  }
};

exports.getOrgLeaves = async (req, res, next) => {
  try {
    const orgId = req.user.orgId;
    const { status } = req.query;

    const leaves = await prisma.leave.findMany({
      where: {
        orgId,
        ...(status && { status }),
      },
      include: {
        user: {
          select: { id: true, name: true, phone: true, designation: true },
        },
        approver: {
          select: { id: true, name: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, data: leaves });
  } catch (error) {
    next(error);
  }
};

exports.actionLeave = async (req, res, next) => {
  try {
    const { id } = req.params;
    const data = actionSchema.parse(req.body);
    const approverId = req.user.id;
    const orgId = req.user.orgId;

    const leave = await prisma.leave.updateMany({
      where: {
        id,
        orgId,
        status: 'PENDING',
      },
      data: {
        status: data.status,
        approvedBy: approverId,
        approvedAt: new Date(),
      },
    });

    if (leave.count === 0) {
      return res.status(404).json({ success: false, message: 'Leave request not found or already processed' });
    }

    // Get leave details for notification
    const leaveRecord = await prisma.leave.findUnique({
      where: { id },
      select: { userId: true, type: true },
    });

    if (leaveRecord) {
      await sendPushToUser(
        prisma,
        leaveRecord.userId,
        `Leave ${data.status}`,
        `Your ${leaveRecord.type.toLowerCase().replace('_', ' ')} leave request has been ${data.status.toLowerCase()}.`
      );
    }

    res.json({ success: true, message: `Leave ${data.status.toLowerCase()}` });
  } catch (error) {
    next(error);
  }
};

exports.cancelLeave = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    const leave = await prisma.leave.updateMany({
      where: {
        id,
        userId,
        status: 'PENDING',
      },
      data: { status: 'CANCELLED' },
    });

    if (leave.count === 0) {
      return res.status(404).json({ success: false, message: 'Leave not found or cannot be cancelled' });
    }

    res.json({ success: true, message: 'Leave cancelled' });
  } catch (error) {
    next(error);
  }
};
