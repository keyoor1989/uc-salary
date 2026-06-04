const { z } = require('zod');
const prisma = require('../utils/prisma');

const shiftSchema = z.object({
  name: z.string().min(1),
  startTime: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
  endTime: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
  gracePeriod: z.number().int().min(0).max(120).optional(),
});

exports.createShift = async (req, res, next) => {
  try {
    const data = shiftSchema.parse(req.body);
    const orgId = req.user.orgId;

    const shift = await prisma.shift.create({
      data: {
        name: data.name,
        startTime: data.startTime,
        endTime: data.endTime,
        gracePeriod: data.gracePeriod ?? 15,
        orgId,
      },
    });

    res.status(201).json({ success: true, data: shift });
  } catch (error) {
    next(error);
  }
};

exports.getShifts = async (req, res, next) => {
  try {
    const orgId = req.user.orgId;
    const shifts = await prisma.shift.findMany({
      where: { orgId, isActive: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: shifts });
  } catch (error) {
    next(error);
  }
};

exports.updateShift = async (req, res, next) => {
  try {
    const { id } = req.params;
    const orgId = req.user.orgId;
    const data = shiftSchema.partial().parse(req.body);

    const shift = await prisma.shift.updateMany({
      where: { id, orgId },
      data,
    });

    if (shift.count === 0) {
      return res.status(404).json({ success: false, message: 'Shift not found' });
    }

    res.json({ success: true, message: 'Shift updated' });
  } catch (error) {
    next(error);
  }
};

exports.deleteShift = async (req, res, next) => {
  try {
    const { id } = req.params;
    const orgId = req.user.orgId;

    const shift = await prisma.shift.updateMany({
      where: { id, orgId },
      data: { isActive: false },
    });

    if (shift.count === 0) {
      return res.status(404).json({ success: false, message: 'Shift not found' });
    }

    res.json({ success: true, message: 'Shift deactivated' });
  } catch (error) {
    next(error);
  }
};

exports.assignShift = async (req, res, next) => {
  try {
    const { userId, shiftId } = req.body;
    const orgId = req.user.orgId;

    const user = await prisma.user.updateMany({
      where: { id: userId, orgId },
      data: { shiftId },
    });

    if (user.count === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.json({ success: true, message: 'Shift assigned' });
  } catch (error) {
    next(error);
  }
};
