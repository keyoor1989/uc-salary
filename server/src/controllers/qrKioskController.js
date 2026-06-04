const { z } = require('zod');
const prisma = require('../utils/prisma');
const crypto = require('crypto');

function generateQrCode() {
  return crypto.randomBytes(16).toString('hex').toUpperCase();
}

exports.generateQr = async (req, res, next) => {
  try {
    const schema = z.object({
      type: z.enum(['IN', 'OUT']),
      branchId: z.string().optional(),
      expiresInMinutes: z.coerce.number().int().min(1).max(1440).optional(),
    });
    const data = schema.parse(req.body);
    const orgId = req.user.orgId;

    // Deactivate old QR codes of same type
    await prisma.qrKiosk.updateMany({
      where: { orgId, type: data.type, isActive: true },
      data: { isActive: false },
    });

    const code = generateQrCode();
    const expiresAt = new Date(Date.now() + (data.expiresInMinutes || 60) * 60000);

    const qr = await prisma.qrKiosk.create({
      data: {
        orgId,
        branchId: data.branchId,
        code,
        type: data.type,
        expiresAt,
      },
    });

    res.status(201).json({ success: true, data: qr });
  } catch (error) {
    next(error);
  }
};

exports.getActiveQr = async (req, res, next) => {
  try {
    const orgId = req.user.orgId;
    const qrs = await prisma.qrKiosk.findMany({
      where: {
        orgId,
        isActive: true,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: qrs });
  } catch (error) {
    next(error);
  }
};

exports.scanQr = async (req, res, next) => {
  try {
    const schema = z.object({
      code: z.string().min(1),
      lat: z.coerce.number().optional(),
      lng: z.coerce.number().optional(),
    });
    const data = schema.parse(req.body);
    const userId = req.user.id;
    const orgId = req.user.orgId;

    // Find valid QR code
    const qr = await prisma.qrKiosk.findFirst({
      where: {
        code: data.code,
        orgId,
        isActive: true,
        expiresAt: { gt: new Date() },
      },
    });

    if (!qr) {
      return res.status(400).json({ success: false, message: 'Invalid or expired QR code' });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    if (qr.type === 'IN') {
      // Check if already clocked in
      const existing = await prisma.attendance.findFirst({
        where: {
          userId,
          clockIn: { gte: today, lt: tomorrow },
        },
      });

      if (existing) {
        return res.status(400).json({ success: false, message: 'Already clocked in today' });
      }

      const attendance = await prisma.attendance.create({
        data: {
          userId,
          orgId,
          branchId: qr.branchId,
          clockIn: new Date(),
          clockInLat: data.lat,
          clockInLng: data.lng,
          status: 'PRESENT',
          method: 'QR',
        },
      });

      res.status(201).json({ success: true, data: attendance, message: 'Clock In successful via QR' });
    } else {
      // Clock out
      const attendance = await prisma.attendance.findFirst({
        where: {
          userId,
          clockIn: { gte: today, lt: tomorrow },
          clockOut: null,
        },
      });

      if (!attendance) {
        return res.status(400).json({ success: false, message: 'No active clock-in found' });
      }

      const clockOut = new Date();
      const workHours = (clockOut - new Date(attendance.clockIn)) / (1000 * 60 * 60);

      const updated = await prisma.attendance.update({
        where: { id: attendance.id },
        data: {
          clockOut,
          clockOutLat: data.lat,
          clockOutLng: data.lng,
          workHours: parseFloat(workHours.toFixed(2)),
          method: 'QR',
        },
      });

      res.json({ success: true, data: updated, message: 'Clock Out successful via QR' });
    }
  } catch (error) {
    next(error);
  }
};
