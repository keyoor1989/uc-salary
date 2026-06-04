const { z } = require('zod');
const prisma = require('../utils/prisma');
const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');
const { getAttendanceTiming } = require('../services/attendanceRules');

// ─── Helpers ───────────────────────────────────────────────────────────

const dateRangeSchema = z.object({
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

const monthYearSchema = z.object({
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2000).max(2100),
});

function getStartEnd(req) {
  const start = new Date(req.query.startDate + 'T00:00:00.000Z');
  const end = new Date(req.query.endDate + 'T23:59:59.999Z');
  return { start, end };
}

function formatDate(d) {
  return d.toISOString().split('T')[0];
}

function timeToMinutes(timeStr) {
  if (!timeStr) return null;
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

function dateToMinutes(date) {
  if (!date) return null;
  return date.getHours() * 60 + date.getMinutes();
}

function isLate(clockIn, timing) {
  if (!clockIn || !timing?.startTime) return false;
  const shiftStart = timeToMinutes(timing.startTime);
  const actual = dateToMinutes(new Date(clockIn));
  const grace = timing.gracePeriod || 0;
  return actual > shiftStart + grace;
}

function isEarlyOut(clockOut, timing) {
  if (!clockOut || !timing?.endTime) return false;
  const shiftEnd = timeToMinutes(timing.endTime);
  const actual = dateToMinutes(new Date(clockOut));
  return actual < shiftEnd;
}

function toCsv(rows) {
  return rows
    .map((row) =>
      row.map((cell) => `"${String(cell ?? '').replaceAll('"', '""')}"`).join(',')
    )
    .join('\n');
}

function sendCsv(res, filename, rows) {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send('﻿' + toCsv(rows));
}

async function generatePdfReport(title, headers, rows, meta = {}) {
  const doc = new PDFDocument({ margin: 40, size: 'A4', layout: headers.length > 6 ? 'landscape' : 'portrait' });
  const filename = `${title.replace(/\s+/g, '_')}_${Date.now()}.pdf`;
  const filepath = path.join(__dirname, '../../uploads', filename);
  const stream = fs.createWriteStream(filepath);
  doc.pipe(stream);

  doc.fontSize(18).font('Helvetica-Bold').text(meta.orgName || 'SalaryBox', 40, 40);
  doc.fontSize(10).font('Helvetica').text(meta.orgAddress || '', 40, 60);
  doc.fontSize(14).font('Helvetica-Bold').text(title, 40, 80);
  if (meta.period) {
    doc.fontSize(10).font('Helvetica').text(`Period: ${meta.period}`, 40, 100);
  }
  doc.moveDown(2);

  const startY = doc.y;
  const colWidth = (doc.page.width - 80) / headers.length;
  let y = startY;

  doc.fontSize(9).font('Helvetica-Bold');
  headers.forEach((h, i) => {
    doc.text(h, 40 + i * colWidth, y, { width: colWidth - 4, ellipsis: true });
  });
  y += 14;
  doc.moveTo(40, y - 2).lineTo(doc.page.width - 40, y - 2).stroke();

  doc.fontSize(8).font('Helvetica');
  for (const row of rows) {
    if (y > doc.page.height - 60) {
      doc.addPage();
      y = 40;
      doc.fontSize(9).font('Helvetica-Bold');
      headers.forEach((h, i) => {
        doc.text(h, 40 + i * colWidth, y, { width: colWidth - 4, ellipsis: true });
      });
      y += 14;
      doc.moveTo(40, y - 2).lineTo(doc.page.width - 40, y - 2).stroke();
      doc.fontSize(8).font('Helvetica');
    }
    row.forEach((cell, i) => {
      doc.text(String(cell ?? '-'), 40 + i * colWidth, y, { width: colWidth - 4, ellipsis: true });
    });
    y += 12;
  }

  doc.end();
  await new Promise((resolve, reject) => {
    stream.on('finish', resolve);
    stream.on('error', reject);
  });
  return { filepath, filename };
}

// ─── 1. Daily Attendance ───────────────────────────────────────────────

exports.dailyAttendance = async (req, res, next) => {
  try {
    const { startDate, endDate } = dateRangeSchema.parse(req.query);
    const orgId = req.user.orgId;
    const format = req.query.format || 'json';
    const { start, end } = getStartEnd(req);

    const users = await prisma.user.findMany({
      where: { orgId, isActive: true },
      select: { id: true, name: true, phone: true, designation: true },
    });

    const attendance = await prisma.attendance.findMany({
      where: { orgId, clockIn: { gte: start, lte: end } },
      include: {
        user: { include: { shift: true } },
      },
      orderBy: { clockIn: 'desc' },
    });

    const rows = attendance.map((a) => {
      const timing = getAttendanceTiming(a.user);
      return {
        date: formatDate(new Date(a.clockIn)),
        name: a.user.name,
        designation: a.user.designation || '-',
        clockIn: a.clockIn ? new Date(a.clockIn).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '-',
        clockOut: a.clockOut ? new Date(a.clockOut).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '-',
        status: a.status,
        workHours: a.workHours?.toFixed(2) || '0.00',
        isLate: isLate(a.clockIn, timing) ? 'Yes' : 'No',
        isEarlyOut: isEarlyOut(a.clockOut, timing) ? 'Yes' : 'No',
      };
    });

    if (format === 'csv') {
      const csvRows = [
        ['Date', 'Name', 'Designation', 'Clock In', 'Clock Out', 'Status', 'Work Hours', 'Late', 'Early Out'],
        ...rows.map((r) => [r.date, r.name, r.designation, r.clockIn, r.clockOut, r.status, r.workHours, r.isLate, r.isEarlyOut]),
      ];
      return sendCsv(res, `daily-attendance-${startDate}-to-${endDate}.csv`, csvRows);
    }

    if (format === 'pdf') {
      const { filepath, filename } = await generatePdfReport(
        'Daily Attendance Report',
        ['Date', 'Name', 'Designation', 'Clock In', 'Clock Out', 'Status', 'Hours', 'Late', 'Early Out'],
        rows.map((r) => [r.date, r.name, r.designation, r.clockIn, r.clockOut, r.status, r.workHours, r.isLate, r.isEarlyOut]),
        { period: `${startDate} to ${endDate}`, orgName: req.user.org?.name }
      );
      return res.download(filepath, filename, (err) => {
        if (err) console.error('Download error:', err);
        setTimeout(() => fs.unlink(filepath, () => {}), 60000);
      });
    }

    res.json({ success: true, data: rows, count: rows.length });
  } catch (error) {
    next(error);
  }
};

// ─── 2. Detailed Attendance ────────────────────────────────────────────

exports.attendanceDetailed = async (req, res, next) => {
  try {
    const { startDate, endDate } = dateRangeSchema.parse(req.query);
    const orgId = req.user.orgId;
    const format = req.query.format || 'json';
    const { start, end } = getStartEnd(req);

    const users = await prisma.user.findMany({
      where: { orgId, isActive: true },
      select: { id: true, name: true, phone: true, designation: true },
    });

    const attendance = await prisma.attendance.findMany({
      where: { orgId, clockIn: { gte: start, lte: end } },
    });

    const userMap = new Map(users.map((u) => [u.id, { ...u, days: [] }]));
    attendance.forEach((a) => {
      const entry = userMap.get(a.userId);
      if (entry) {
        entry.days.push({
          date: formatDate(new Date(a.clockIn)),
          status: a.status,
          workHours: a.workHours || 0,
        });
      }
    });

    const rows = [];
    userMap.forEach((user) => {
      const present = user.days.filter((d) => d.status === 'PRESENT').length;
      const late = user.days.filter((d) => d.status === 'LATE').length;
      const halfDay = user.days.filter((d) => d.status === 'HALF_DAY').length;
      const absent = user.days.filter((d) => d.status === 'ABSENT').length;
      const totalHours = user.days.reduce((sum, d) => sum + d.workHours, 0);

      rows.push({
        name: user.name,
        phone: user.phone || '-',
        designation: user.designation || '-',
        present,
        absent,
        late,
        halfDay,
        totalHours: totalHours.toFixed(2),
        daysWorked: user.days.length,
      });
    });

    if (format === 'csv') {
      const csvRows = [
        ['Name', 'Phone', 'Designation', 'Present', 'Absent', 'Late', 'Half Day', 'Total Hours', 'Days Worked'],
        ...rows.map((r) => [r.name, r.phone, r.designation, r.present, r.absent, r.late, r.halfDay, r.totalHours, r.daysWorked]),
      ];
      return sendCsv(res, `attendance-detailed-${startDate}-to-${endDate}.csv`, csvRows);
    }

    if (format === 'pdf') {
      const { filepath, filename } = await generatePdfReport(
        'Detailed Attendance Report',
        ['Name', 'Phone', 'Designation', 'Present', 'Absent', 'Late', 'Half Day', 'Total Hours', 'Days'],
        rows.map((r) => [r.name, r.phone, r.designation, r.present, r.absent, r.late, r.halfDay, r.totalHours, r.daysWorked]),
        { period: `${startDate} to ${endDate}` }
      );
      return res.download(filepath, filename, (err) => {
        if (err) console.error('Download error:', err);
        setTimeout(() => fs.unlink(filepath, () => {}), 60000);
      });
    }

    res.json({ success: true, data: rows });
  } catch (error) {
    next(error);
  }
};

// ─── 3. Attendance Summary ─────────────────────────────────────────────

exports.attendanceSummary = async (req, res, next) => {
  try {
    const { month, year } = monthYearSchema.parse(req.query);
    const orgId = req.user.orgId;
    const format = req.query.format || 'json';

    const start = new Date(year, month - 1, 1);
    const end = new Date(year, month, 0, 23, 59, 59);

    const users = await prisma.user.findMany({
      where: { orgId, isActive: true },
      select: { id: true, name: true, phone: true, designation: true },
    });

    const attendance = await prisma.attendance.findMany({
      where: { orgId, clockIn: { gte: start, lte: end } },
    });

    const leaves = await prisma.leave.findMany({
      where: {
        orgId,
        status: 'APPROVED',
        OR: [
          { startDate: { gte: start, lte: end } },
          { endDate: { gte: start, lte: end } },
        ],
      },
    });

    const userLeaveDays = new Map();
    for (const leave of leaves) {
      const lStart = new Date(leave.startDate);
      const lEnd = new Date(leave.endDate);
      const effStart = lStart < start ? start : lStart;
      const effEnd = lEnd > end ? end : lEnd;
      const days = Math.ceil((effEnd - effStart) / (1000 * 60 * 60 * 24)) + 1;
      userLeaveDays.set(leave.userId, (userLeaveDays.get(leave.userId) || 0) + Math.max(0, days));
    }

    const userAttendance = new Map();
    for (const a of attendance) {
      if (!userAttendance.has(a.userId)) {
        userAttendance.set(a.userId, { present: 0, absent: 0, late: 0, halfDay: 0, onLeave: 0 });
      }
      const u = userAttendance.get(a.userId);
      if (a.status === 'PRESENT') u.present++;
      else if (a.status === 'ABSENT') u.absent++;
      else if (a.status === 'LATE') u.late++;
      else if (a.status === 'HALF_DAY') u.halfDay++;
      else if (a.status === 'ON_LEAVE') u.onLeave++;
    }

    const workingDays = getWorkingDays(year, month);
    const rows = users.map((user) => {
      const att = userAttendance.get(user.id) || { present: 0, absent: 0, late: 0, halfDay: 0, onLeave: 0 };
      const leaveDays = userLeaveDays.get(user.id) || 0;
      const totalPresent = att.present + att.late + att.halfDay * 0.5;
      return {
        name: user.name,
        phone: user.phone || '-',
        designation: user.designation || '-',
        present: att.present,
        absent: att.absent,
        late: att.late,
        halfDay: att.halfDay,
        onLeave: leaveDays,
        workingDays,
        attendancePercent: workingDays > 0 ? ((totalPresent / workingDays) * 100).toFixed(1) : '0.0',
      };
    });

    if (format === 'csv') {
      const csvRows = [
        ['Name', 'Phone', 'Designation', 'Present', 'Absent', 'Late', 'Half Day', 'On Leave', 'Working Days', 'Attendance %'],
        ...rows.map((r) => [r.name, r.phone, r.designation, r.present, r.absent, r.late, r.halfDay, r.onLeave, r.workingDays, r.attendancePercent]),
      ];
      return sendCsv(res, `attendance-summary-${year}-${String(month).padStart(2, '0')}.csv`, csvRows);
    }

    if (format === 'pdf') {
      const { filepath, filename } = await generatePdfReport(
        'Attendance Summary Report',
        ['Name', 'Phone', 'Designation', 'Present', 'Absent', 'Late', 'Half Day', 'On Leave', 'Working Days', 'Attend %'],
        rows.map((r) => [r.name, r.phone, r.designation, r.present, r.absent, r.late, r.halfDay, r.onLeave, r.workingDays, r.attendancePercent]),
        { period: `${month}/${year}`, orgName: req.user.org?.name }
      );
      return res.download(filepath, filename, (err) => {
        if (err) console.error('Download error:', err);
        setTimeout(() => fs.unlink(filepath, () => {}), 60000);
      });
    }

    res.json({ success: true, data: rows });
  } catch (error) {
    next(error);
  }
};

// ─── 4. Late Arrivals ──────────────────────────────────────────────────

exports.lateArrivals = async (req, res, next) => {
  try {
    const { startDate, endDate } = dateRangeSchema.parse(req.query);
    const orgId = req.user.orgId;
    const format = req.query.format || 'json';
    const { start, end } = getStartEnd(req);

    const attendance = await prisma.attendance.findMany({
      where: { orgId, clockIn: { gte: start, lte: end }, status: 'LATE' },
      include: {
        user: { select: { id: true, name: true, designation: true } },
      },
      orderBy: { clockIn: 'desc' },
    });

    const rows = attendance.map((a) => ({
      date: formatDate(new Date(a.clockIn)),
      name: a.user.name,
      designation: a.user.designation || '-',
      clockIn: new Date(a.clockIn).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      status: a.status,
      workHours: a.workHours?.toFixed(2) || '0.00',
    }));

    if (format === 'csv') {
      const csvRows = [
        ['Date', 'Name', 'Designation', 'Clock In', 'Status', 'Work Hours'],
        ...rows.map((r) => [r.date, r.name, r.designation, r.clockIn, r.status, r.workHours]),
      ];
      return sendCsv(res, `late-arrivals-${startDate}-to-${endDate}.csv`, csvRows);
    }

    if (format === 'pdf') {
      const { filepath, filename } = await generatePdfReport(
        'Late Arrivals Report',
        ['Date', 'Name', 'Designation', 'Clock In', 'Status', 'Work Hours'],
        rows.map((r) => [r.date, r.name, r.designation, r.clockIn, r.status, r.workHours]),
        { period: `${startDate} to ${endDate}` }
      );
      return res.download(filepath, filename, (err) => {
        if (err) console.error('Download error:', err);
        setTimeout(() => fs.unlink(filepath, () => {}), 60000);
      });
    }

    res.json({ success: true, data: rows, count: rows.length });
  } catch (error) {
    next(error);
  }
};

// ─── 5. Early Leavings ─────────────────────────────────────────────────

exports.earlyLeavings = async (req, res, next) => {
  try {
    const { startDate, endDate } = dateRangeSchema.parse(req.query);
    const orgId = req.user.orgId;
    const format = req.query.format || 'json';
    const { start, end } = getStartEnd(req);

    const attendance = await prisma.attendance.findMany({
      where: { orgId, clockIn: { gte: start, lte: end }, clockOut: { not: null } },
      include: {
        user: { include: { shift: true } },
      },
      orderBy: { clockIn: 'desc' },
    });

    const rows = [];
    for (const a of attendance) {
      if (isEarlyOut(a.clockOut, getAttendanceTiming(a.user))) {
        rows.push({
          date: formatDate(new Date(a.clockIn)),
          name: a.user.name,
          designation: a.user.designation || '-',
          clockOut: new Date(a.clockOut).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
          workHours: a.workHours.toFixed(2),
          status: a.status,
        });
      }
    }

    if (format === 'csv') {
      const csvRows = [
        ['Date', 'Name', 'Designation', 'Clock Out', 'Work Hours', 'Status'],
        ...rows.map((r) => [r.date, r.name, r.designation, r.clockOut, r.workHours, r.status]),
      ];
      return sendCsv(res, `early-leavings-${startDate}-to-${endDate}.csv`, csvRows);
    }

    if (format === 'pdf') {
      const { filepath, filename } = await generatePdfReport(
        'Early Leavings Report',
        ['Date', 'Name', 'Designation', 'Clock Out', 'Work Hours', 'Status'],
        rows.map((r) => [r.date, r.name, r.designation, r.clockOut, r.workHours, r.status]),
        { period: `${startDate} to ${endDate}` }
      );
      return res.download(filepath, filename, (err) => {
        if (err) console.error('Download error:', err);
        setTimeout(() => fs.unlink(filepath, () => {}), 60000);
      });
    }

    res.json({ success: true, data: rows, count: rows.length });
  } catch (error) {
    next(error);
  }
};

// ─── 6. Overtime ───────────────────────────────────────────────────────

exports.overtime = async (req, res, next) => {
  try {
    const { startDate, endDate } = dateRangeSchema.parse(req.query);
    const orgId = req.user.orgId;
    const format = req.query.format || 'json';
    const { start, end } = getStartEnd(req);

    let overtimeRecords = [];
    try {
      if (prisma.overtimeRecord) {
        overtimeRecords = await prisma.overtimeRecord.findMany({
          where: { orgId, date: { gte: start, lte: end } },
          include: {
            user: { select: { id: true, name: true, designation: true } },
          },
          orderBy: { date: 'desc' },
        });
      }
    } catch {
      // Model not available
    }

    if (overtimeRecords.length === 0) {
      const attendance = await prisma.attendance.findMany({
        where: { orgId, clockIn: { gte: start, lte: end } },
        include: {
          user: { select: { id: true, name: true, designation: true } },
        },
      });

      for (const a of attendance) {
        if (a.overtimeMinutes > 0) {
          overtimeRecords.push({
            date: a.clockIn,
            user: a.user,
            minutes: a.overtimeMinutes,
            status: a.isOvertimeApproved ? 'APPROVED' : 'PENDING',
          });
        }
      }
    }

    const rows = overtimeRecords.map((o) => ({
      date: formatDate(new Date(o.date)),
      name: o.user?.name || '-',
      designation: o.user?.designation || '-',
      minutes: o.minutes,
      hours: (o.minutes / 60).toFixed(2),
      status: o.status,
    }));

    if (format === 'csv') {
      const csvRows = [
        ['Date', 'Name', 'Designation', 'Minutes', 'Hours', 'Status'],
        ...rows.map((r) => [r.date, r.name, r.designation, r.minutes, r.hours, r.status]),
      ];
      return sendCsv(res, `overtime-${startDate}-to-${endDate}.csv`, csvRows);
    }

    if (format === 'pdf') {
      const { filepath, filename } = await generatePdfReport(
        'Overtime Report',
        ['Date', 'Name', 'Designation', 'Minutes', 'Hours', 'Status'],
        rows.map((r) => [r.date, r.name, r.designation, r.minutes, r.hours, r.status]),
        { period: `${startDate} to ${endDate}` }
      );
      return res.download(filepath, filename, (err) => {
        if (err) console.error('Download error:', err);
        setTimeout(() => fs.unlink(filepath, () => {}), 60000);
      });
    }

    res.json({ success: true, data: rows, count: rows.length });
  } catch (error) {
    next(error);
  }
};

// ─── 7. Leaves ─────────────────────────────────────────────────────────

exports.leaves = async (req, res, next) => {
  try {
    const { startDate, endDate } = dateRangeSchema.parse(req.query);
    const orgId = req.user.orgId;
    const format = req.query.format || 'json';
    const { start, end } = getStartEnd(req);

    const leaves = await prisma.leave.findMany({
      where: {
        orgId,
        OR: [
          { startDate: { gte: start, lte: end } },
          { endDate: { gte: start, lte: end } },
        ],
      },
      include: {
        user: { select: { id: true, name: true, designation: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const rows = leaves.map((l) => ({
      name: l.user.name,
      designation: l.user.designation || '-',
      type: l.type,
      startDate: formatDate(new Date(l.startDate)),
      endDate: formatDate(new Date(l.endDate)),
      days: l.days,
      status: l.status,
      reason: l.reason || '-',
    }));

    if (format === 'csv') {
      const csvRows = [
        ['Name', 'Designation', 'Type', 'Start Date', 'End Date', 'Days', 'Status', 'Reason'],
        ...rows.map((r) => [r.name, r.designation, r.type, r.startDate, r.endDate, r.days, r.status, r.reason]),
      ];
      return sendCsv(res, `leaves-${startDate}-to-${endDate}.csv`, csvRows);
    }

    if (format === 'pdf') {
      const { filepath, filename } = await generatePdfReport(
        'Leave Report',
        ['Name', 'Designation', 'Type', 'Start', 'End', 'Days', 'Status', 'Reason'],
        rows.map((r) => [r.name, r.designation, r.type, r.startDate, r.endDate, r.days, r.status, r.reason]),
        { period: `${startDate} to ${endDate}` }
      );
      return res.download(filepath, filename, (err) => {
        if (err) console.error('Download error:', err);
        setTimeout(() => fs.unlink(filepath, () => {}), 60000);
      });
    }

    res.json({ success: true, data: rows, count: rows.length });
  } catch (error) {
    next(error);
  }
};

// ─── 8. Roster ─────────────────────────────────────────────────────────

exports.roster = async (req, res, next) => {
  try {
    const { startDate, endDate } = dateRangeSchema.parse(req.query);
    const orgId = req.user.orgId;
    const format = req.query.format || 'json';
    const { start, end } = getStartEnd(req);

    let rosterEntries = [];
    try {
      if (prisma.roster) {
        rosterEntries = await prisma.roster.findMany({
          where: { orgId, date: { gte: start, lte: end } },
          include: {
            user: { select: { id: true, name: true, designation: true } },
            shift: { select: { id: true, name: true, startTime: true, endTime: true } },
          },
          orderBy: { date: 'asc' },
        });
      }
    } catch {
      // Model not available
    }

    const rows = rosterEntries.map((r) => ({
      date: formatDate(new Date(r.date)),
      name: r.user?.name || '-',
      designation: r.user?.designation || '-',
      shift: r.shift?.name || '-',
      shiftTime: r.shift ? `${r.shift.startTime}-${r.shift.endTime}` : '-',
      isWeekOff: r.isWeekOff ? 'Yes' : 'No',
      note: r.note || '-',
    }));

    if (format === 'csv') {
      const csvRows = [
        ['Date', 'Name', 'Designation', 'Shift', 'Shift Time', 'Week Off', 'Note'],
        ...rows.map((r) => [r.date, r.name, r.designation, r.shift, r.shiftTime, r.isWeekOff, r.note]),
      ];
      return sendCsv(res, `roster-${startDate}-to-${endDate}.csv`, csvRows);
    }

    if (format === 'pdf') {
      const { filepath, filename } = await generatePdfReport(
        'Roster Report',
        ['Date', 'Name', 'Designation', 'Shift', 'Shift Time', 'Week Off', 'Note'],
        rows.map((r) => [r.date, r.name, r.designation, r.shift, r.shiftTime, r.isWeekOff, r.note]),
        { period: `${startDate} to ${endDate}` }
      );
      return res.download(filepath, filename, (err) => {
        if (err) console.error('Download error:', err);
        setTimeout(() => fs.unlink(filepath, () => {}), 60000);
      });
    }

    res.json({ success: true, data: rows, count: rows.length });
  } catch (error) {
    next(error);
  }
};

// ─── 9. Salary Sheet ───────────────────────────────────────────────────

exports.salarySheet = async (req, res, next) => {
  try {
    const { month, year } = monthYearSchema.parse(req.query);
    const orgId = req.user.orgId;
    const format = req.query.format || 'json';

    const payrolls = await prisma.payroll.findMany({
      where: { orgId, month, year },
      include: {
        user: { select: { id: true, name: true, phone: true, designation: true } },
      },
      orderBy: { netPay: 'desc' },
    });

    const rows = payrolls.map((p) => ({
      name: p.user.name,
      phone: p.user.phone || '-',
      designation: p.user.designation || '-',
      baseSalary: p.baseSalary,
      allowances: p.allowances || 0,
      bonus: p.bonus || 0,
      epf: p.epf || 0,
      esic: p.esic || 0,
      tax: p.tax || 0,
      lwf: p.lwf || 0,
      tds: p.tds || 0,
      fines: p.fines || 0,
      deductions: p.deductions || 0,
      netPay: p.netPay,
      paidDays: p.paidDays,
      unpaidDays: p.unpaidDays,
      status: p.status,
      isFinalised: p.isFinalised ? 'Yes' : 'No',
    }));

    if (format === 'csv') {
      const csvRows = [
        ['Name', 'Phone', 'Designation', 'Base Salary', 'Allowances', 'Bonus', 'EPF', 'ESIC', 'PT', 'LWF', 'TDS', 'Fines', 'Total Deductions', 'Net Pay', 'Paid Days', 'Unpaid Days', 'Status', 'Finalised'],
        ...rows.map((r) => [
          r.name, r.phone, r.designation, r.baseSalary, r.allowances, r.bonus,
          r.epf, r.esic, r.tax, r.lwf, r.tds, r.fines, r.deductions, r.netPay,
          r.paidDays, r.unpaidDays, r.status, r.isFinalised,
        ]),
      ];
      return sendCsv(res, `salary-sheet-${year}-${String(month).padStart(2, '0')}.csv`, csvRows);
    }

    if (format === 'pdf') {
      const { filepath, filename } = await generatePdfReport(
        'Salary Sheet',
        ['Name', 'Phone', 'Base', 'Allow', 'Bonus', 'EPF', 'ESIC', 'PT', 'LWF', 'TDS', 'Fines', 'Deductions', 'Net Pay', 'Days', 'Status'],
        rows.map((r) => [
          r.name, r.phone, r.baseSalary, r.allowances, r.bonus, r.epf, r.esic, r.tax, r.lwf, r.tds, r.fines, r.deductions, r.netPay, r.paidDays, r.status,
        ]),
        { period: `${month}/${year}`, orgName: req.user.org?.name }
      );
      return res.download(filepath, filename, (err) => {
        if (err) console.error('Download error:', err);
        setTimeout(() => fs.unlink(filepath, () => {}), 60000);
      });
    }

    res.json({ success: true, data: rows, count: rows.length });
  } catch (error) {
    next(error);
  }
};

// ─── Working Days Helper ───────────────────────────────────────────────

function getWorkingDays(year, month) {
  const days = new Date(year, month, 0).getDate();
  let workingDays = 0;
  for (let d = 1; d <= days; d++) {
    const date = new Date(year, month - 1, d);
    const dow = date.getDay();
    if (dow !== 0 && dow !== 6) workingDays++;
  }
  return workingDays;
}
