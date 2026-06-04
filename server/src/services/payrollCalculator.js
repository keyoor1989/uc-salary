const prisma = require('../utils/prisma');

// Default Professional Tax slabs for India (varies by state - using generic)
const DEFAULT_PT_SLABS = [
  { min: 0, max: 15000, amount: 0 },
  { min: 15001, max: 20000, amount: 150 },
  { min: 20001, max: 999999999, amount: 200 },
];

function getDaysInMonth(year, month) {
  return new Date(year, month, 0).getDate();
}

function getWorkingDays(year, month) {
  const days = getDaysInMonth(year, month);
  let workingDays = 0;
  for (let d = 1; d <= days; d++) {
    const date = new Date(year, month - 1, d);
    const dayOfWeek = date.getDay();
    if (dayOfWeek !== 0 && dayOfWeek !== 6) workingDays++;
  }
  return workingDays;
}

async function calculatePayroll(userId, orgId, month, year) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { baseSalary: true, name: true },
  });

  if (!user?.baseSalary) {
    throw new Error('User base salary not set');
  }

  const rules = await prisma.payrollRule.findUnique({ where: { orgId } });
  const policy = await prisma.attendancePolicy.findUnique({ where: { orgId } });
  const ptSlabs = rules?.ptSlabs || DEFAULT_PT_SLABS;

  // Get attendance for the month
  const startOfMonth = new Date(year, month - 1, 1);
  const endOfMonth = new Date(year, month, 0, 23, 59, 59);

  const attendanceRecords = await prisma.attendance.findMany({
    where: {
      userId,
      clockIn: { gte: startOfMonth, lte: endOfMonth },
    },
  });

  // Get approved leaves for the month
  const leaveRecords = await prisma.leave.findMany({
    where: {
      userId,
      status: 'APPROVED',
      OR: [
        { startDate: { gte: startOfMonth, lte: endOfMonth } },
        { endDate: { gte: startOfMonth, lte: endOfMonth } },
      ],
    },
  });

  // Get approved overtime for the month
  const overtimeRecords = await prisma.overtimeRecord.findMany({
    where: {
      userId,
      date: { gte: startOfMonth, lte: endOfMonth },
      status: 'APPROVED',
    },
  });

  // Get unpaid breaks for the month
  const breakRecords = await prisma.break.findMany({
    where: {
      userId,
      startTime: { gte: startOfMonth, lte: endOfMonth },
      type: 'UNPAID',
      status: 'COMPLETED',
    },
  });

  const workingDays = getWorkingDays(year, month);
  const totalDays = getDaysInMonth(year, month);

  // Count present days
  let presentDays = 0;
  let halfDays = 0;
  let lateCount = 0;
  for (const rec of attendanceRecords) {
    if (rec.status === 'PRESENT') presentDays++;
    else if (rec.status === 'LATE') { presentDays++; lateCount++; }
    else if (rec.status === 'HALF_DAY') { halfDays++; lateCount++; }
  }

  // Count leave days
  let leaveDays = 0;
  for (const leave of leaveRecords) {
    const start = new Date(leave.startDate);
    const end = new Date(leave.endDate);
    const effectiveStart = start < startOfMonth ? startOfMonth : start;
    const effectiveEnd = end > endOfMonth ? endOfMonth : end;
    const days = Math.ceil((effectiveEnd - effectiveStart) / (1000 * 60 * 60 * 24)) + 1;
    leaveDays += Math.max(0, days);
  }

  const halfDayCount = halfDays * 0.5;
  const paidDays = presentDays + halfDayCount + leaveDays;
  const unpaidDays = workingDays - paidDays;
  const paidDaysFinal = Math.max(0, paidDays);

  // Salary calculations
  const perDaySalary = user.baseSalary / workingDays;
  const grossSalary = perDaySalary * paidDaysFinal;

  // EPF (Employee contribution: 12% of basic)
  const epf = Math.min(grossSalary * (rules?.epfRate ?? 0.12), 1800); // capped at 1800

  // ESIC (0.75% of gross if salary <= 21000)
  let esic = 0;
  if (grossSalary <= (rules?.esicThreshold ?? 21000)) {
    esic = grossSalary * (rules?.esicRate ?? 0.0075);
  }

  // Professional Tax
  let pt = 0;
  if (rules?.ptEnabled !== false) {
    for (const slab of ptSlabs) {
      if (grossSalary >= slab.min && grossSalary <= slab.max) {
        pt = slab.amount;
        break;
      }
    }
  }

  // Late fines
  let fines = 0;
  if (policy?.finePerLateMark > 0 && lateCount >= (policy?.maxLateMarksBeforeDeduction || 3)) {
    fines = lateCount * policy.finePerLateMark;
  }

  // Overtime pay
  let overtimePay = 0;
  if (policy?.overtimeEnabled) {
    const totalOvertimeMinutes = overtimeRecords.reduce((sum, rec) => sum + rec.minutes, 0);
    const hourlyRate = user.baseSalary / (workingDays * 8); // assuming 8 hour days
    const multiplier = policy.overtimeRateMultiplier || 1.5;
    overtimePay = (totalOvertimeMinutes / 60) * hourlyRate * multiplier;
  }

  // Unpaid break deduction
  let breakDeduction = 0;
  const totalUnpaidBreakHours = breakRecords.reduce((sum, rec) => sum + (rec.duration || 0), 0);
  if (totalUnpaidBreakHours > 0) {
    const hourlyRate = user.baseSalary / (workingDays * 8);
    breakDeduction = totalUnpaidBreakHours * hourlyRate;
  }

  // Advance deductions
  const advances = await prisma.advance.findMany({
    where: {
      userId,
      status: 'APPROVED',
      deductedFromPayrollId: null,
    },
  });
  const advanceDeduction = advances.reduce((sum, a) => sum + a.amount, 0);

  // LWF (Labour Welfare Fund) - simplified default
  const lwf = 0; // State-specific, can be configured later

  // TDS (Tax Deducted at Source) - simplified slab
  let tds = 0;
  const annualSalary = user.baseSalary * 12;
  if (annualSalary > 500000) {
    tds = grossSalary * 0.05; // Very simplified 5% above 5L annual
  }

  const totalDeductions = epf + esic + pt + advanceDeduction + fines + lwf + tds + breakDeduction;
  const netPay = Math.max(0, grossSalary + overtimePay - totalDeductions);

  return {
    userId,
    orgId,
    month,
    year,
    baseSalary: user.baseSalary,
    allowances: 0,
    deductions: totalDeductions,
    bonus: 0,
    epf,
    esic,
    tax: pt,
    lwf,
    tds,
    fines,
    netPay,
    paidDays: Math.round(paidDaysFinal),
    unpaidDays: Math.max(0, Math.round(unpaidDays)),
    status: 'DRAFT',
    isFinalised: false,
    meta: {
      workingDays,
      presentDays,
      halfDays,
      leaveDays,
      lateCount,
      advanceDeduction,
      advanceCount: advances.length,
      overtimePay,
      overtimeMinutes: overtimeRecords.reduce((sum, rec) => sum + rec.minutes, 0),
      breakDeduction,
      unpaidBreakHours: totalUnpaidBreakHours,
    },
  };
}

async function generatePayrollForOrg(orgId, month, year) {
  const users = await prisma.user.findMany({
    where: { orgId, isActive: true, baseSalary: { not: null } },
    select: { id: true },
  });

  const results = [];
  for (const user of users) {
    try {
      const data = await calculatePayroll(user.id, orgId, month, year);

      // Upsert payroll record
      const payroll = await prisma.payroll.upsert({
        where: {
          userId_month_year: {
            userId: data.userId,
            month: data.month,
            year: data.year,
          },
        },
        update: {
          baseSalary: data.baseSalary,
          allowances: data.allowances,
          deductions: data.deductions,
          bonus: data.bonus,
          epf: data.epf,
          esic: data.esic,
          tax: data.tax,
          lwf: data.lwf,
          tds: data.tds,
          fines: data.fines,
          netPay: data.netPay,
          paidDays: data.paidDays,
          unpaidDays: data.unpaidDays,
          status: 'DRAFT',
          isFinalised: false,
        },
        create: data,
      });

      results.push({ success: true, userId: user.id, payroll });
    } catch (error) {
      results.push({ success: false, userId: user.id, error: error.message });
    }
  }

  return results;
}

module.exports = {
  calculatePayroll,
  generatePayrollForOrg,
  getWorkingDays,
};
