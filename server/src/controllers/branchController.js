const { z } = require('zod');
const prisma = require('../utils/prisma');

const branchSchema = z.object({
  name: z.string().min(1),
  address: z.string().optional(),
  lat: z.coerce.number().optional(),
  lng: z.coerce.number().optional(),
  geofenceRadius: z.coerce.number().int().min(10).max(5000).optional(),
});

exports.createBranch = async (req, res, next) => {
  try {
    const data = branchSchema.parse(req.body);
    const orgId = req.user.orgId;

    const branch = await prisma.branch.create({
      data: {
        name: data.name,
        address: data.address,
        lat: data.lat,
        lng: data.lng,
        geofenceRadius: data.geofenceRadius ?? 100,
        orgId,
      },
    });

    res.status(201).json({ success: true, data: branch });
  } catch (error) {
    next(error);
  }
};

exports.getBranches = async (req, res, next) => {
  try {
    const orgId = req.user.orgId;
    const branches = await prisma.branch.findMany({
      where: { orgId, isActive: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: branches });
  } catch (error) {
    next(error);
  }
};

exports.updateBranch = async (req, res, next) => {
  try {
    const { id } = req.params;
    const orgId = req.user.orgId;
    const data = branchSchema.partial().parse(req.body);

    const branch = await prisma.branch.updateMany({
      where: { id, orgId },
      data,
    });

    if (branch.count === 0) {
      return res.status(404).json({ success: false, message: 'Branch not found' });
    }

    res.json({ success: true, message: 'Branch updated' });
  } catch (error) {
    next(error);
  }
};

exports.deleteBranch = async (req, res, next) => {
  try {
    const { id } = req.params;
    const orgId = req.user.orgId;

    const branch = await prisma.branch.updateMany({
      where: { id, orgId },
      data: { isActive: false },
    });

    if (branch.count === 0) {
      return res.status(404).json({ success: false, message: 'Branch not found' });
    }

    res.json({ success: true, message: 'Branch deactivated' });
  } catch (error) {
    next(error);
  }
};
