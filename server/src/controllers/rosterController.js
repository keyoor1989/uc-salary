const { z } = require('zod');
const prisma = require('../utils/prisma');

const rosterEntrySchema = z.object({
  userId: z.string(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), // YYYY-MM-DD
  shiftId: z.string().optional().nullable(),
  isWeekOff: z.boolean().optional().default(false),
  note: z.string().optional(),
});

const bulkRosterSchema = z.object({
  entries: z.array(rosterEntrySchema),
});

const weekOffSchema = z.object({
  userIds: z.array(z.string()),
  dayOfWeek: z.number().min(0).max(6), // 0 = Sunday, 6 = Saturday
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

exports.createRoster = async (req, res, next) => {
  try {
    const data = rosterEntrySchema.parse(req.body);
    const orgId = req.user.orgId;

    const entry = await prisma.roster.upsert({
      where: {
        userId_date: {
          userId: data.userId,
          date: new Date(data.date),
        },
      },
      update: {
        shiftId: data.shiftId || null,
        isWeekOff: data.isWeekOff,
        note: data.note,
      },
      create: {
        userId: data.userId,
        orgId,
        date: new Date(data.date),
        shiftId: data.shiftId || null,
        isWeekOff: data.isWeekOff,
        note: data.note,
      },
    });

    res.status(201).json({ success: true, data: entry });
  } catch (error) {
    next(error);
  }
};

exports.createBulkRoster = async (req, res, next) => {
  try {
    const { entries } = bulkRosterSchema.parse(req.body);
    const orgId = req.user.orgId;

    const results = await prisma.$transaction(
      entries.map((entry) =>
        prisma.roster.upsert({
          where: {
            userId_date: {
              userId: entry.userId,
              date: new Date(entry.date),
            },
          },
          update: {
            shiftId: entry.shiftId || null,
            isWeekOff: entry.isWeekOff,
            note: entry.note,
          },
          create: {
            userId: entry.userId,
            orgId,
            date: new Date(entry.date),
            shiftId: entry.shiftId || null,
            isWeekOff: entry.isWeekOff,
            note: entry.note,
          },
        })
      )
    );

    res.status(201).json({ success: true, data: results, count: results.length });
  } catch (error) {
    next(error);
  }
};

exports.getRoster = async (req, res, next) => {
  try {
    const orgId = req.user.orgId;
    const { startDate, endDate, userId } = req.query;

    const where = { orgId };
    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date.gte = new Date(startDate);
      if (endDate) where.date.lte = new Date(endDate);
    }
    if (userId) where.userId = userId;

    const entries = await prisma.roster.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, designation: true } },
        shift: { select: { id: true, name: true, startTime: true, endTime: true } },
      },
      orderBy: [{ date: 'asc' }, { user: { name: 'asc' } }],
    });

    res.json({ success: true, data: entries });
  } catch (error) {
    next(error);
  }
};

exports.updateRoster = async (req, res, next) => {
  try {
    const { id } = req.params;
    const orgId = req.user.orgId;
    const data = rosterEntrySchema.partial().parse(req.body);

    const entry = await prisma.roster.findFirst({
      where: { id, orgId },
    });

    if (!entry) {
      return res.status(404).json({ success: false, message: 'Roster entry not found' });
    }

    const updated = await prisma.roster.update({
      where: { id },
      data: {
        shiftId: data.shiftId !== undefined ? (data.shiftId || null) : entry.shiftId,
        isWeekOff: data.isWeekOff !== undefined ? data.isWeekOff : entry.isWeekOff,
        note: data.note !== undefined ? data.note : entry.note,
      },
    });

    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
};

exports.deleteRoster = async (req, res, next) => {
  try {
    const { id } = req.params;
    const orgId = req.user.orgId;

    const entry = await prisma.roster.findFirst({
      where: { id, orgId },
    });

    if (!entry) {
      return res.status(404).json({ success: false, message: 'Roster entry not found' });
    }

    await prisma.roster.delete({ where: { id } });

    res.json({ success: true, message: 'Roster entry deleted' });
  } catch (error) {
    next(error);
  }
};

exports.assignWeekOffs = async (req, res, next) => {
  try {
    const { userIds, dayOfWeek, startDate, endDate } = weekOffSchema.parse(req.body);
    const orgId = req.user.orgId;

    const start = new Date(startDate);
    const end = new Date(endDate);
    const entries = [];

    for (const userId of userIds) {
      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        if (d.getDay() === dayOfWeek) {
          entries.push(
            prisma.roster.upsert({
              where: {
                userId_date: {
                  userId,
                  date: new Date(d),
                },
              },
              update: {
                isWeekOff: true,
                shiftId: null,
              },
              create: {
                userId,
                orgId,
                date: new Date(d),
                isWeekOff: true,
                shiftId: null,
              },
            })
          );
        }
      }
    }

    const results = await prisma.$transaction(entries);

    res.status(201).json({ success: true, data: results, count: results.length });
  } catch (error) {
    next(error);
  }
};

exports.exportRoster = async (req, res, next) => {
  try {
    const orgId = req.user.orgId;
    const { startDate, endDate } = req.query;

    const where = { orgId };
    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date.gte = new Date(startDate);
      if (endDate) where.date.lte = new Date(endDate);
    }

    const entries = await prisma.roster.findMany({
      where,
      include: {
        user: { select: { name: true } },
        shift: { select: { name: true, startTime: true, endTime: true } },
      },
      orderBy: { date: 'asc' },
    });

    // CSV header
    let csv = 'Date,Employee,Shift,Week Off,Note\n';
    for (const entry of entries) {
      const date = entry.date.toISOString().split('T')[0];
      const employee = entry.user?.name || '';
      const shift = entry.shift ? `${entry.shift.name} (${entry.shift.startTime}-${entry.shift.endTime})` : '';
      const weekOff = entry.isWeekOff ? 'Yes' : 'No';
      const note = entry.note || '';
      csv += `"${date}","${employee}","${shift}","${weekOff}","${note}"\n`;
    }

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="roster.csv"');
    res.send(csv);
  } catch (error) {
    next(error);
  }
};

exports.importRoster = async (req, res, next) => {
  try {
    const orgId = req.user.orgId;
    const csvData = req.body.csv; // Expecting CSV string in request body

    if (!csvData) {
      return res.status(400).json({ success: false, message: 'CSV data is required' });
    }

    const lines = csvData.trim().split('\n');
    const headers = lines[0].split(',').map((h) => h.trim().replace(/"/g, ''));

    const entries = [];
    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split(',').map((v) => v.trim().replace(/"/g, ''));
      const row = {};
      headers.forEach((h, idx) => (row[h] = values[idx]));

      // Find user by name
      const user = await prisma.user.findFirst({
        where: { orgId, name: row.Employee },
        select: { id: true },
      });

      if (!user) continue;

      // Find shift by name
      let shiftId = null;
      if (row.Shift) {
        const shiftName = row.Shift.split('(')[0].trim();
        const shift = await prisma.shift.findFirst({
          where: { orgId, name: shiftName },
          select: { id: true },
        });
        if (shift) shiftId = shift.id;
      }

      entries.push(
        prisma.roster.upsert({
          where: {
            userId_date: {
              userId: user.id,
              date: new Date(row.Date),
            },
          },
          update: {
            shiftId,
            isWeekOff: row['Week Off'] === 'Yes',
            note: row.Note || null,
          },
          create: {
            userId: user.id,
            orgId,
            date: new Date(row.Date),
            shiftId,
            isWeekOff: row['Week Off'] === 'Yes',
            note: row.Note || null,
          },
        })
      );
    }

    const results = await prisma.$transaction(entries);

    res.status(201).json({ success: true, data: results, count: results.length });
  } catch (error) {
    next(error);
  }
};
