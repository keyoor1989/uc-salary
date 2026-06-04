const { z } = require('zod');
const prisma = require('../utils/prisma');

const createSchema = z.object({
  amount: z.coerce.number().positive(),
  reason: z.string().optional(),
});

const actionSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED']),
});

exports.createAdvance = async (req, res, next) => {
  try {
    const data = createSchema.parse(req.body);
    const userId = req.user.id;
    const orgId = req.user.orgId;

    const advance = await prisma.advance.create({
      data: {
        userId,
        orgId,
        amount: data.amount,
        reason: data.reason,
      },
    });

    res.status(201).json({ success: true, data: advance });
  } catch (error) {
    next(error);
  }
};

exports.getMyAdvances = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const advances = await prisma.advance.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: advances });
  } catch (error) {
    next(error);
  }
};

exports.getOrgAdvances = async (req, res, next) => {
  try {
    const orgId = req.user.orgId;
    const { status } = req.query;

    const advances = await prisma.advance.findMany({
      where: {
        orgId,
        ...(status && { status }),
      },
      include: {
        user: {
          select: { id: true, name: true, phone: true, designation: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, data: advances });
  } catch (error) {
    next(error);
  }
};

exports.actionAdvance = async (req, res, next) => {
  try {
    const { id } = req.params;
    const data = actionSchema.parse(req.body);
    const approverId = req.user.id;
    const orgId = req.user.orgId;

    const advance = await prisma.advance.updateMany({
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

    if (advance.count === 0) {
      return res.status(404).json({ success: false, message: 'Advance request not found or already processed' });
    }

    res.json({ success: true, message: `Advance ${data.status.toLowerCase()}` });
  } catch (error) {
    next(error);
  }
};
