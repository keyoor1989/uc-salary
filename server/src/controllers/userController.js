const bcrypt = require('bcryptjs');
const { z } = require('zod');
const prisma = require('../utils/prisma');

const timeSchema = z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/);

// Helper: strip empty strings from request body before Zod parsing
function stripEmptyStrings(obj) {
  const result = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val === '') result[key] = undefined;
    else result[key] = val;
  }
  return result;
}

function toDateOrUndefined(value) {
  return value ? new Date(value) : undefined;
}

const createUserSchema = z.object({
  name: z.string().min(2),
  phone: z.string().min(10),
  password: z.string().min(6),
  role: z.enum(['ADMIN', 'MANAGER', 'EMPLOYEE']),
  branchId: z.string().nullable().optional(),
  designation: z.string().optional(),
  department: z.string().optional(),
  baseSalary: z.coerce.number().optional(),
  shiftId: z.string().nullable().optional(),
  attendanceStartTime: timeSchema.nullable().optional(),
  attendanceEndTime: timeSchema.nullable().optional(),
  attendanceGracePeriod: z.coerce.number().int().min(0).max(120).nullable().optional(),
  allowedMethods: z.array(z.enum(['GPS', 'QR', 'FACE', 'BIOMETRIC', 'MANUAL'])).optional(),
  aadhaarNumber: z.string().optional(),
  panNumber: z.string().optional(),
  bankAccountNumber: z.string().optional(),
  bankIfsc: z.string().optional(),
  bankName: z.string().optional(),
  joiningDate: z.string().optional(),
});

const updateUserSchema = z.object({
  name: z.string().min(2).optional(),
  phone: z.string().min(10).optional(),
  role: z.enum(['ADMIN', 'MANAGER', 'EMPLOYEE']).optional(),
  branchId: z.string().nullable().optional(),
  email: z.string().email().nullable().optional(),
  designation: z.string().optional(),
  department: z.string().optional(),
  baseSalary: z.coerce.number().optional(),
  shiftId: z.string().nullable().optional(),
  attendanceStartTime: timeSchema.nullable().optional(),
  attendanceEndTime: timeSchema.nullable().optional(),
  attendanceGracePeriod: z.coerce.number().int().min(0).max(120).nullable().optional(),
  isActive: z.boolean().optional(),
  allowedMethods: z.array(z.enum(['GPS', 'QR', 'FACE', 'BIOMETRIC', 'MANUAL'])).optional(),
  aadhaarNumber: z.string().optional(),
  panNumber: z.string().optional(),
  bankAccountNumber: z.string().optional(),
  bankIfsc: z.string().optional(),
  bankName: z.string().optional(),
  joiningDate: z.string().optional(),
});

exports.createUser = async (req, res, next) => {
  try {
    const data = createUserSchema.parse(stripEmptyStrings(req.body));
    const orgId = req.user.orgId;
    const hashedPassword = await bcrypt.hash(data.password, 10);

    const user = await prisma.user.create({
      data: {
        name: data.name,
        phone: data.phone,
        password: hashedPassword,
        role: data.role,
        branchId: data.branchId || null,
        designation: data.designation,
        department: data.department,
        baseSalary: data.baseSalary,
        shiftId: data.shiftId || null,
        attendanceStartTime: data.attendanceStartTime || null,
        attendanceEndTime: data.attendanceEndTime || null,
        attendanceGracePeriod: data.attendanceGracePeriod ?? null,
        orgId,
        allowedMethods: data.allowedMethods,
        aadhaarNumber: data.aadhaarNumber,
        panNumber: data.panNumber,
        bankAccountNumber: data.bankAccountNumber,
        bankIfsc: data.bankIfsc,
        bankName: data.bankName,
        joiningDate: toDateOrUndefined(data.joiningDate),
      },
      select: {
        id: true,
        name: true,
        phone: true,
        role: true,
        branchId: true,
        branch: true,
        designation: true,
        department: true,
        baseSalary: true,
        shiftId: true,
        attendanceStartTime: true,
        attendanceEndTime: true,
        attendanceGracePeriod: true,
        isActive: true,
        allowedMethods: true,
        aadhaarNumber: true,
        panNumber: true,
        bankAccountNumber: true,
        bankIfsc: true,
        bankName: true,
        joiningDate: true,
        createdAt: true,
      },
    });

    res.status(201).json({ success: true, data: user });
  } catch (error) {
    next(error);
  }
};

exports.getUsers = async (req, res, next) => {
  try {
    const orgId = req.user.orgId;
    const users = await prisma.user.findMany({
      where: { orgId },
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        role: true,
        branchId: true,
        branch: true,
        designation: true,
        department: true,
        baseSalary: true,
        shiftId: true,
        shift: true,
        attendanceStartTime: true,
        attendanceEndTime: true,
        attendanceGracePeriod: true,
        isActive: true,
        profileImageUrl: true,
        allowedMethods: true,
        aadhaarNumber: true,
        panNumber: true,
        bankAccountNumber: true,
        bankIfsc: true,
        bankName: true,
        joiningDate: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, data: users });
  } catch (error) {
    next(error);
  }
};

exports.getUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const orgId = req.user.orgId;

    const user = await prisma.user.findFirst({
      where: { id, orgId },
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        role: true,
        branchId: true,
        branch: true,
        designation: true,
        department: true,
        baseSalary: true,
        shiftId: true,
        shift: true,
        attendanceStartTime: true,
        attendanceEndTime: true,
        attendanceGracePeriod: true,
        isActive: true,
        profileImageUrl: true,
        allowedMethods: true,
        aadhaarNumber: true,
        panNumber: true,
        bankAccountNumber: true,
        bankIfsc: true,
        bankName: true,
        joiningDate: true,
        createdAt: true,
      },
    });

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.json({ success: true, data: user });
  } catch (error) {
    next(error);
  }
};

exports.updateUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const orgId = req.user.orgId;
    const data = updateUserSchema.parse(stripEmptyStrings(req.body));
    const updateData = {
      ...data,
      joiningDate: toDateOrUndefined(data.joiningDate),
    };

    const user = await prisma.user.updateMany({
      where: { id, orgId },
      data: updateData,
    });

    if (user.count === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.json({ success: true, message: 'User updated' });
  } catch (error) {
    next(error);
  }
};

exports.deleteUser = async (req, res, next) => {
  try {
    const { id } = req.params;
    const orgId = req.user.orgId;

    const user = await prisma.user.updateMany({
      where: { id, orgId },
      data: { isActive: false },
    });

    if (user.count === 0) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.json({ success: true, message: 'User deactivated' });
  } catch (error) {
    next(error);
  }
};
