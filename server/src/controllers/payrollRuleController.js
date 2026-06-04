const { z } = require('zod');
const prisma = require('../utils/prisma');

const ruleSchema = z.object({
  epfRate: z.number().min(0).max(1).optional(),
  esicRate: z.number().min(0).max(1).optional(),
  esicEmployerRate: z.number().min(0).max(1).optional(),
  esicThreshold: z.number().min(0).optional(),
  ptEnabled: z.boolean().optional(),
  ptSlabs: z.array(z.object({ min: z.number(), max: z.number(), amount: z.number() })).optional(),
});

exports.getRules = async (req, res, next) => {
  try {
    const orgId = req.user.orgId;
    let rules = await prisma.payrollRule.findUnique({
      where: { orgId },
    });

    if (!rules) {
      // Create default rules
      rules = await prisma.payrollRule.create({
        data: {
          orgId,
          epfRate: 0.12,
          esicRate: 0.0075,
          esicEmployerRate: 0.0325,
          esicThreshold: 21000,
          ptEnabled: true,
          ptSlabs: [
            { min: 0, max: 15000, amount: 0 },
            { min: 15001, max: 20000, amount: 150 },
            { min: 20001, max: 999999999, amount: 200 },
          ],
        },
      });
    }

    res.json({ success: true, data: rules });
  } catch (error) {
    next(error);
  }
};

exports.updateRules = async (req, res, next) => {
  try {
    const orgId = req.user.orgId;
    const data = ruleSchema.parse(req.body);

    const rules = await prisma.payrollRule.upsert({
      where: { orgId },
      update: data,
      create: {
        orgId,
        ...data,
      },
    });

    res.json({ success: true, data: rules });
  } catch (error) {
    next(error);
  }
};
