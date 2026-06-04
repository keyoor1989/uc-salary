const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const prisma = require('../utils/prisma');

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = '7d';

const registerSchema = z.object({
  name: z.string().min(2),
  phone: z.string().min(10),
  password: z.string().min(6),
  orgName: z.string().min(2),
  role: z.enum(['ADMIN', 'MANAGER', 'EMPLOYEE']).optional(),
});

const loginSchema = z.object({
  phone: z.string().min(10),
  password: z.string().min(1),
});

const generateToken = (userId) => {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
};

exports.register = async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);
    const hashedPassword = await bcrypt.hash(data.password, 10);

    const org = await prisma.organization.create({
      data: { name: data.orgName },
    });

    const user = await prisma.user.create({
      data: {
        name: data.name,
        phone: data.phone,
        password: hashedPassword,
        role: data.role || 'ADMIN',
        orgId: org.id,
      },
      select: {
        id: true,
        branchId: true,
        name: true,
        phone: true,
        role: true,
        orgId: true,
        createdAt: true,
      },
    });

    const token = generateToken(user.id);

    res.status(201).json({
      success: true,
      data: { user, token },
    });
  } catch (error) {
    next(error);
  }
};

exports.login = async (req, res, next) => {
  try {
    const data = loginSchema.parse(req.body);

    const user = await prisma.user.findUnique({
      where: { phone: data.phone },
      include: { org: true, branch: true },
    });

    if (!user || !user.isActive) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const isValid = await bcrypt.compare(data.password, user.password);
    if (!isValid) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const token = generateToken(user.id);

    const { password, ...userWithoutPassword } = user;

    res.json({
      success: true,
      data: { user: userWithoutPassword, token },
    });
  } catch (error) {
    next(error);
  }
};

exports.me = async (req, res, next) => {
  try {
    const { password, ...user } = req.user;
    res.json({ success: true, data: user });
  } catch (error) {
    next(error);
  }
};

exports.savePushToken = async (req, res, next) => {
  try {
    const { token } = req.body;
    const userId = req.user.id;

    await prisma.user.update({
      where: { id: userId },
      data: { expoPushToken: token },
    });

    res.json({ success: true, message: 'Push token saved' });
  } catch (error) {
    next(error);
  }
};
