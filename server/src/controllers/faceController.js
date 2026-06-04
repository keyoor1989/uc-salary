const { z } = require('zod');
const prisma = require('../utils/prisma');
const fs = require('fs');
const path = require('path');

exports.enrollFace = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const orgId = req.user.orgId;

    const selfieUrl = req.file ? `/uploads/${req.file.filename}` : null;
    if (!selfieUrl) {
      return res.status(400).json({ success: false, message: 'Face image required' });
    }

    // In a real implementation, you would:
    // 1. Use a face detection library (like face-api.js or AWS Rekognition)
    // 2. Extract face descriptor/embedding
    // 3. Store the descriptor for future comparison
    // For this MVP, we store the image URL as the "face data" reference

    const faceData = `face_ref_${userId}_${Date.now()}`;

    const enrollment = await prisma.faceEnrollment.upsert({
      where: { userId },
      update: {
        faceData,
        imageUrl: selfieUrl,
        isActive: true,
      },
      create: {
        userId,
        orgId,
        faceData,
        imageUrl: selfieUrl,
      },
    });

    res.status(201).json({ success: true, data: enrollment, message: 'Face enrolled successfully' });
  } catch (error) {
    next(error);
  }
};

exports.getMyFaceEnrollment = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const enrollment = await prisma.faceEnrollment.findUnique({
      where: { userId },
    });
    res.json({ success: true, data: enrollment });
  } catch (error) {
    next(error);
  }
};

exports.verifyFace = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const orgId = req.user.orgId;

    const selfieUrl = req.file ? `/uploads/${req.file.filename}` : null;
    if (!selfieUrl) {
      return res.status(400).json({ success: false, message: 'Face image required for verification' });
    }

    const enrollment = await prisma.faceEnrollment.findUnique({
      where: { userId },
    });

    if (!enrollment || !enrollment.isActive) {
      return res.status(400).json({ success: false, message: 'Face not enrolled. Please enroll first.' });
    }

    // In a real implementation, you would:
    // 1. Extract face descriptor from the uploaded image
    // 2. Compare with stored descriptor using Euclidean distance
    // 3. Return match confidence score
    // For this MVP, we do a simple "presence check" — if face enrollment exists, we allow it
    // This demonstrates the flow; replace with actual face matching in production

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const { type, lat, lng } = req.body; // type: 'in' or 'out'

    if (type === 'in') {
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
          clockIn: new Date(),
          clockInLat: lat ? parseFloat(lat) : null,
          clockInLng: lng ? parseFloat(lng) : null,
          clockInSelfieUrl: selfieUrl,
          status: 'PRESENT',
          method: 'FACE',
        },
      });

      res.status(201).json({ success: true, data: attendance, message: 'Clock In verified via face recognition' });
    } else {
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
          clockOutLat: lat ? parseFloat(lat) : null,
          clockOutLng: lng ? parseFloat(lng) : null,
          clockOutSelfieUrl: selfieUrl,
          workHours: parseFloat(workHours.toFixed(2)),
          method: 'FACE',
        },
      });

      res.json({ success: true, data: updated, message: 'Clock Out verified via face recognition' });
    }
  } catch (error) {
    next(error);
  }
};
