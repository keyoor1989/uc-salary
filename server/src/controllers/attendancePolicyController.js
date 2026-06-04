const { z } = require('zod');
const prisma = require('../utils/prisma');

const policySchema = z.object({
  allowedMethods: z.array(z.enum(['GPS', 'QR', 'FACE', 'BIOMETRIC', 'MANUAL'])).optional(),
  requireGeofence: z.boolean().optional(),
  requireSelfie: z.boolean().optional(),
  lateThresholdMinutes: z.number().min(0).optional(),
  earlyOutThresholdMinutes: z.number().min(0).optional(),
  lateToHalfDay: z.boolean().optional(),
  earlyOutToHalfDay: z.boolean().optional(),
  maxLateMarksBeforeDeduction: z.number().min(0).optional(),
  finePerLateMark: z.number().min(0).optional(),
  overtimeEnabled: z.boolean().optional(),
  minOvertimeMinutes: z.number().min(0).optional(),
  overtimeRateMultiplier: z.number().min(1).optional(),
  autoApproveOvertime: z.boolean().optional(),
});

const userMethodsSchema = z.object({
  allowedMethods: z.array(z.enum(['GPS', 'QR', 'FACE', 'BIOMETRIC', 'MANUAL'])),
});

exports.getPolicy = async (req, res, next) => {
  try {
    const orgId = req.user.orgId;
    let policy = await prisma.attendancePolicy.findUnique({
      where: { orgId },
    });

    if (!policy) {
      policy = await prisma.attendancePolicy.create({
        data: {
          orgId,
          allowedMethods: ['GPS', 'QR', 'FACE', 'MANUAL'],
          requireGeofence: true,
          requireSelfie: true,
          lateThresholdMinutes: 15,
          earlyOutThresholdMinutes: 15,
          lateToHalfDay: false,
          earlyOutToHalfDay: false,
          maxLateMarksBeforeDeduction: 3,
          finePerLateMark: 0,
          overtimeEnabled: false,
          minOvertimeMinutes: 30,
          overtimeRateMultiplier: 1.5,
          autoApproveOvertime: false,
        },
      });
    }

    res.json({ success: true, data: policy });
  } catch (error) {
    next(error);
  }
};

exports.updatePolicy = async (req, res, next) => {
  try {
    const orgId = req.user.orgId;
    const data = policySchema.parse(req.body);

    const policy = await prisma.attendancePolicy.upsert({
      where: { orgId },
      update: data,
      create: {
        orgId,
        ...data,
      },
    });

    res.json({ success: true, data: policy });
  } catch (error) {
    next(error);
  }
};

exports.getUserMethods = async (req, res, next) => {
  try {
    const { id } = req.params;
    const orgId = req.user.orgId;

    const user = await prisma.user.findFirst({
      where: { id, orgId },
      select: { id: true, name: true, allowedMethods: true },
    });

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.json({ success: true, data: user });
  } catch (error) {
    next(error);
  }
};

exports.updateUserMethods = async (req, res, next) => {
  try {
    const { id } = req.params;
    const orgId = req.user.orgId;
    const data = userMethodsSchema.parse(req.body);

    const user = await prisma.user.updateMany({
      where: { id, orgId },
      data: { allowedMethods: data.allowedMethods },
    });

    if (user.count === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const updated = await prisma.user.findFirst({
      where: { id, orgId },
      select: { id: true, name: true, allowedMethods: true },
    });

    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};
