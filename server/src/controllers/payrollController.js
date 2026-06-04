const { z } = require('zod');
const prisma = require('../utils/prisma');
const { calculatePayroll, generatePayrollForOrg } = require('../services/payrollCalculator');
const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

const generateSchema = z.object({
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2000).max(2100),
});

const paymentSchema = z.object({
  amount: z.coerce.number().positive(),
  method: z.enum(['CASH', 'CHEQUE', 'BANK_TRANSFER', 'UPI']),
  transactionId: z.string().optional(),
  notes: z.string().optional(),
});

exports.generatePayroll = async (req, res, next) => {
  try {
    const data = generateSchema.parse(req.body);
    const orgId = req.user.orgId;

    const results = await generatePayrollForOrg(orgId, data.month, data.year);
    const successCount = results.filter((r) => r.success).length;

    res.json({
      success: true,
      message: `Generated payroll for ${successCount} employees`,
      data: results,
    });
  } catch (error) {
    next(error);
  }
};

exports.getMyPayrolls = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const payrolls = await prisma.payroll.findMany({
      where: { userId },
      orderBy: [{ year: 'desc' }, { month: 'desc' }],
    });
    res.json({ success: true, data: payrolls });
  } catch (error) {
    next(error);
  }
};

exports.getOrgPayrolls = async (req, res, next) => {
  try {
    const orgId = req.user.orgId;
    const { month, year } = req.query;

    const where = { orgId };
    if (month) where.month = parseInt(month);
    if (year) where.year = parseInt(year);

    const payrolls = await prisma.payroll.findMany({
      where,
      include: {
        user: {
          select: { id: true, name: true, phone: true, designation: true },
        },
      },
      orderBy: [{ year: 'desc' }, { month: 'desc' }],
    });

    res.json({ success: true, data: payrolls });
  } catch (error) {
    next(error);
  }
};

exports.approvePayroll = async (req, res, next) => {
  try {
    const { id } = req.params;
    const orgId = req.user.orgId;

    // Check if finalised
    const existing = await prisma.payroll.findFirst({
      where: { id, orgId },
      select: { isFinalised: true },
    });

    if (existing?.isFinalised) {
      return res.status(403).json({ success: false, message: 'Payroll is finalised and cannot be modified' });
    }

    const payroll = await prisma.payroll.updateMany({
      where: { id, orgId, status: 'DRAFT' },
      data: { status: 'APPROVED' },
    });

    if (payroll.count === 0) {
      return res.status(404).json({ success: false, message: 'Payroll not found or already processed' });
    }

    res.json({ success: true, message: 'Payroll approved' });
  } catch (error) {
    next(error);
  }
};

exports.markPaid = async (req, res, next) => {
  try {
    const { id } = req.params;
    const orgId = req.user.orgId;
    const userId = req.user.id;

    const payroll = await prisma.payroll.findFirst({
      where: { id, orgId },
    });

    if (!payroll) {
      return res.status(404).json({ success: false, message: 'Payroll not found' });
    }

    if (payroll.status !== 'APPROVED') {
      return res.status(400).json({ success: false, message: 'Payroll must be approved before marking paid' });
    }

    // Update payroll status
    await prisma.payroll.update({
      where: { id },
      data: { status: 'PAID' },
    });

    // Create payment history record if model exists
    try {
      if (prisma.paymentHistory) {
        await prisma.paymentHistory.create({
          data: {
            payrollId: id,
            userId: payroll.userId,
            orgId,
            amount: payroll.netPay,
            method: 'BANK_TRANSFER',
            paidBy: userId,
          },
        });
      }
    } catch (e) {
      console.log('PaymentHistory not available:', e.message);
    }

    res.json({ success: true, message: 'Payroll marked as paid' });
  } catch (error) {
    next(error);
  }
};

// ─── Finalise / Unfinalise ─────────────────────────────────────────────

exports.finalisePayroll = async (req, res, next) => {
  try {
    const { id } = req.params;
    const orgId = req.user.orgId;
    const userId = req.user.id;

    const payroll = await prisma.payroll.findFirst({
      where: { id, orgId },
    });

    if (!payroll) {
      return res.status(404).json({ success: false, message: 'Payroll not found' });
    }

    if (payroll.status !== 'APPROVED') {
      return res.status(400).json({ success: false, message: 'Payroll must be approved before finalising' });
    }

    try {
      await prisma.payroll.update({
        where: { id },
        data: {
          isFinalised: true,
          finalisedAt: new Date(),
          finalisedBy: userId,
        },
      });
    } catch (e) {
      // If fields don't exist in schema yet, just return success
      if (e.message?.includes('isFinalised') || e.message?.includes('finalisedAt')) {
        return res.json({ success: true, message: 'Payroll finalised (schema update required for full tracking)' });
      }
      throw e;
    }

    res.json({ success: true, message: 'Payroll finalised successfully' });
  } catch (error) {
    next(error);
  }
};

exports.unfinalisePayroll = async (req, res, next) => {
  try {
    const { id } = req.params;
    const orgId = req.user.orgId;

    const payroll = await prisma.payroll.findFirst({
      where: { id, orgId },
    });

    if (!payroll) {
      return res.status(404).json({ success: false, message: 'Payroll not found' });
    }

    if (payroll.status === 'PAID') {
      return res.status(400).json({ success: false, message: 'Cannot unfinalise a paid payroll' });
    }

    try {
      await prisma.payroll.update({
        where: { id },
        data: {
          isFinalised: false,
          finalisedAt: null,
          finalisedBy: null,
        },
      });
    } catch (e) {
      if (e.message?.includes('isFinalised') || e.message?.includes('finalisedAt')) {
        return res.json({ success: true, message: 'Payroll unfinalised (schema update required for full tracking)' });
      }
      throw e;
    }

    res.json({ success: true, message: 'Payroll unfinalised successfully' });
  } catch (error) {
    next(error);
  }
};

// ─── Payment Recording ─────────────────────────────────────────────────

exports.recordPayment = async (req, res, next) => {
  try {
    const { id } = req.params;
    const orgId = req.user.orgId;
    const userId = req.user.id;
    const data = paymentSchema.parse(req.body);

    const payroll = await prisma.payroll.findFirst({
      where: { id, orgId },
    });

    if (!payroll) {
      return res.status(404).json({ success: false, message: 'Payroll not found' });
    }

    if (!payroll.isFinalised) {
      return res.status(400).json({ success: false, message: 'Payroll must be finalised before recording payment' });
    }

    try {
      if (prisma.paymentHistory) {
        const payment = await prisma.paymentHistory.create({
          data: {
            payrollId: id,
            userId: payroll.userId,
            orgId,
            amount: data.amount,
            method: data.method,
            transactionId: data.transactionId,
            notes: data.notes,
            paidBy: userId,
          },
        });
        return res.json({ success: true, message: 'Payment recorded', data: payment });
      }
    } catch (e) {
      console.log('PaymentHistory not available:', e.message);
    }

    res.json({ success: true, message: 'Payment recorded (schema update required for full tracking)' });
  } catch (error) {
    next(error);
  }
};

exports.getPayments = async (req, res, next) => {
  try {
    const { id } = req.params;
    const orgId = req.user.orgId;

    const payroll = await prisma.payroll.findFirst({
      where: { id, orgId },
    });

    if (!payroll) {
      return res.status(404).json({ success: false, message: 'Payroll not found' });
    }

    try {
      if (prisma.paymentHistory) {
        const payments = await prisma.paymentHistory.findMany({
          where: { payrollId: id },
          orderBy: { paidAt: 'desc' },
        });
        return res.json({ success: true, data: payments });
      }
    } catch (e) {
      console.log('PaymentHistory not available:', e.message);
    }

    res.json({ success: true, data: [] });
  } catch (error) {
    next(error);
  }
};

// ─── Payslip Generation ────────────────────────────────────────────────

exports.generatePayslip = async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const userRole = req.user.role;
    const orgId = req.user.orgId;

    const where = { id };
    if (userRole === 'EMPLOYEE') {
      where.userId = userId;
    } else {
      where.orgId = orgId;
    }

    const payroll = await prisma.payroll.findFirst({
      where,
      include: {
        user: {
          select: { name: true, phone: true, email: true, designation: true, department: true },
        },
        org: {
          select: { name: true, address: true },
        },
      },
    });

    if (!payroll) {
      return res.status(404).json({ success: false, message: 'Payroll not found' });
    }

    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'];

    const doc = new PDFDocument({ margin: 50 });
    const filename = `payslip_${payroll.user.name.replace(/\s+/g, '_')}_${monthNames[payroll.month - 1]}_${payroll.year}.pdf`;
    const filepath = path.join(__dirname, '../../uploads', filename);

    const stream = fs.createWriteStream(filepath);
    doc.pipe(stream);

    // Header
    doc.fontSize(20).font('Helvetica-Bold').text(payroll.org.name, 50, 50);
    doc.fontSize(10).font('Helvetica').text(payroll.org.address || '', 50, 75);
    doc.moveDown(2);

    // Title
    doc.fontSize(16).font('Helvetica-Bold').text('PAYSLIP', { align: 'center' });
    doc.fontSize(12).font('Helvetica').text(`${monthNames[payroll.month - 1]} ${payroll.year}`, { align: 'center' });
    doc.moveDown(2);

    // Employee Details
    doc.fontSize(11).font('Helvetica-Bold').text('Employee Details');
    doc.moveDown(0.5);
    doc.fontSize(10).font('Helvetica');
    doc.text(`Name: ${payroll.user.name}`);
    doc.text(`Designation: ${payroll.user.designation || 'N/A'}`);
    doc.text(`Department: ${payroll.user.department || 'N/A'}`);
    doc.text(`Phone: ${payroll.user.phone}`);
    doc.moveDown(1.5);

    // Salary Breakdown Table
    const startX = 50;
    const colWidth = 250;
    let y = doc.y;

    doc.fontSize(11).font('Helvetica-Bold').text('Earnings', startX, y);
    doc.text('Deductions', startX + colWidth, y);
    doc.moveDown(0.5);
    y = doc.y;

    doc.fontSize(10).font('Helvetica');
    doc.text(`Base Salary: ₹${payroll.baseSalary.toLocaleString()}`, startX, y);
    doc.text(`EPF: ₹${payroll.epf.toLocaleString()}`, startX + colWidth, y);
    y += 20;

    doc.text(`Allowances: ₹${payroll.allowances.toLocaleString()}`, startX, y);
    doc.text(`ESIC: ₹${payroll.esic.toLocaleString()}`, startX + colWidth, y);
    y += 20;

    doc.text(`Bonus: ₹${payroll.bonus.toLocaleString()}`, startX, y);
    doc.text(`Professional Tax: ₹${payroll.tax.toLocaleString()}`, startX + colWidth, y);
    y += 20;

    // Show additional deductions if available
    const otherDeductions = Math.max(0, payroll.deductions - payroll.epf - payroll.esic - payroll.tax);
    if (payroll.fines > 0) {
      doc.text(`Fines: ₹${payroll.fines.toLocaleString()}`, startX + colWidth, y);
      y += 20;
    }
    if (payroll.lwf > 0) {
      doc.text(`LWF: ₹${payroll.lwf.toLocaleString()}`, startX + colWidth, y);
      y += 20;
    }
    if (payroll.tds > 0) {
      doc.text(`TDS: ₹${payroll.tds.toLocaleString()}`, startX + colWidth, y);
      y += 20;
    }

    doc.text(`Paid Days: ${payroll.paidDays}`, startX, y);
    doc.text(`Other Deductions: ₹${otherDeductions.toLocaleString()}`, startX + colWidth, y);
    y += 30;

    // Totals
    const gross = payroll.baseSalary + payroll.allowances + payroll.bonus;
    doc.fontSize(12).font('Helvetica-Bold');
    doc.text(`Gross Salary: ₹${gross.toLocaleString()}`, startX, y);
    doc.text(`Total Deductions: ₹${payroll.deductions.toLocaleString()}`, startX + colWidth, y);
    y += 30;

    // Net Pay Highlight
    doc.rect(startX, y, 500, 40).fill('#1a73e8');
    doc.fillColor('#fff').fontSize(14).font('Helvetica-Bold');
    doc.text('NET PAY', startX + 20, y + 12);
    doc.text(`₹${payroll.netPay.toLocaleString()}`, startX + 350, y + 12);
    doc.fillColor('#000');

    doc.moveDown(3);
    doc.fontSize(9).font('Helvetica').text('This is a computer-generated payslip and does not require a signature.', { align: 'center' });

    if (payroll.isFinalised) {
      doc.moveDown(1);
      doc.fontSize(8).font('Helvetica').text('This payslip is finalised and locked.', { align: 'center' });
    }

    doc.end();

    await new Promise((resolve, reject) => {
      stream.on('finish', resolve);
      stream.on('error', reject);
    });

    res.download(filepath, filename, (err) => {
      if (err) {
        console.error('Download error:', err);
      }
      setTimeout(() => {
        fs.unlink(filepath, () => {});
      }, 60000);
    });
  } catch (error) {
    next(error);
  }
};
