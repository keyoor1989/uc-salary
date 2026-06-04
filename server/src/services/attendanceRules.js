const prisma = require('../utils/prisma');

/**
 * Apply attendance policy rules to an attendance record
 * - Late threshold check: if clockIn is late by more than threshold, optionally mark as HALF_DAY
 * - Early out threshold check: if clockOut is early by more than threshold, optionally mark as HALF_DAY
 * - Returns the updated status and any notes
 */
async function applyAttendanceRules(attendance, policy) {
  if (!policy) return { status: attendance.status, notes: [] };

  const notes = [];
  let status = attendance.status;

  // Get employee-specific timing first; fall back to assigned shift.
  const user = await prisma.user.findUnique({
    where: { id: attendance.userId },
    include: { shift: true },
  });

  const timing = getAttendanceTiming(user);

  // Late check
  if (timing?.startTime && attendance.clockIn) {
    const shiftStart = parseTime(timing.startTime);
    const graceEnd = new Date(attendance.clockIn);
    graceEnd.setHours(shiftStart.hours, shiftStart.minutes + timing.gracePeriod, 0, 0);

    const clockInDate = new Date(attendance.clockIn);

    if (clockInDate > graceEnd) {
      notes.push(`Late by ${Math.round((clockInDate - graceEnd) / 60000)} minutes (grace: ${timing.gracePeriod}m)`);

      if (policy.lateToHalfDay) {
        status = 'HALF_DAY';
        notes.push('Late arrival converted to Half Day per policy');
      } else if (status === 'PRESENT') {
        status = 'LATE';
      }
    }
  }

  // Early out check
  if (timing?.endTime && attendance.clockOut) {
    const shiftEnd = parseTime(timing.endTime);
    const earlyOutThreshold = new Date(attendance.clockOut);
    earlyOutThreshold.setHours(shiftEnd.hours, shiftEnd.minutes - policy.earlyOutThresholdMinutes, 0, 0);

    const clockOutDate = new Date(attendance.clockOut);

    if (clockOutDate < earlyOutThreshold) {
      notes.push(`Early out by ${Math.round((earlyOutThreshold - clockOutDate) / 60000)} minutes (threshold: ${policy.earlyOutThresholdMinutes}m)`);

      if (policy.earlyOutToHalfDay) {
        status = 'HALF_DAY';
        notes.push('Early leaving converted to Half Day per policy');
      }
    }
  }

  return { status, notes };
}

/**
 * Calculate overtime minutes for an attendance record
 * Returns overtime minutes if applicable, otherwise 0
 */
function calculateOvertime(attendance, shift, policy) {
  if (!policy?.overtimeEnabled || !shift || !attendance.clockOut) {
    return 0;
  }

  const shiftEnd = parseTime(shift.endTime);
  const clockOut = new Date(attendance.clockOut);
  const shiftEndTime = new Date(clockOut);
  shiftEndTime.setHours(shiftEnd.hours, shiftEnd.minutes, 0, 0);

  // If clockOut is after shift end, calculate difference
  if (clockOut > shiftEndTime) {
    const diffMs = clockOut - shiftEndTime;
    const diffMinutes = Math.floor(diffMs / 60000);

    if (diffMinutes >= policy.minOvertimeMinutes) {
      return diffMinutes;
    }
  }

  return 0;
}

function getAttendanceTiming(user) {
  if (!user) return null;
  const startTime = user.attendanceStartTime || user.shift?.startTime;
  const endTime = user.attendanceEndTime || user.shift?.endTime;
  if (!startTime && !endTime) return null;

  return {
    startTime,
    endTime,
    gracePeriod: user.attendanceGracePeriod ?? user.shift?.gracePeriod ?? 0,
  };
}

/**
 * Count late marks for a user in a given month
 */
async function countMonthlyLateMarks(userId, month, year) {
  const startOfMonth = new Date(year, month - 1, 1);
  const endOfMonth = new Date(year, month, 0, 23, 59, 59);

  const lateCount = await prisma.attendance.count({
    where: {
      userId,
      clockIn: { gte: startOfMonth, lte: endOfMonth },
      status: { in: ['LATE', 'HALF_DAY'] },
    },
  });

  return lateCount;
}

function parseTime(timeStr) {
  const [hours, minutes] = timeStr.split(':').map(Number);
  return { hours, minutes };
}

module.exports = {
  applyAttendanceRules,
  calculateOvertime,
  countMonthlyLateMarks,
  getAttendanceTiming,
};
