import { useEffect, useMemo, useState } from 'react';
import { Camera, Download, MapPin, RefreshCw, Search } from 'lucide-react';
import api from '../api/client';

const apiOrigin = (import.meta.env.VITE_API_URL || 'http://localhost:3000/api').replace('/api', '');

const formatTime = (dateStr) => {
  if (!dateStr) return '-';
  return new Date(dateStr).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
};

const initials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase() || 'SB';

const downloadCsv = (filename, rows) => {
  const csv = rows.map((row) => row.map((cell) => `"${String(cell ?? '').replaceAll('"', '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};

const timeToMinutes = (time) => {
  if (!time) return null;
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
};

const dateToMinutes = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return date.getHours() * 60 + date.getMinutes();
};

const isEarlyOut = (record, shift) => {
  const clockOut = dateToMinutes(record?.clockOut);
  const shiftEnd = timeToMinutes(shift?.endTime);
  return clockOut != null && shiftEnd != null && clockOut < shiftEnd;
};

export default function AttendanceAdmin() {
  const [records, setRecords] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [loading, setLoading] = useState(false);

  const fetchAttendance = async () => {
    setLoading(true);
    try {
      const [attendanceRes, usersRes] = await Promise.all([
        api.get(`/attendance/org?date=${date}`),
        api.get('/users'),
      ]);
      setRecords(attendanceRes.data.data || []);
      setEmployees(usersRes.data.data || []);
    } catch (e) {
      console.error('Failed to fetch attendance', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchAttendance();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date]);

  const rows = useMemo(() => {
    const byUser = new Map(records.map((record) => [record.user.id, record]));
    return employees.map((employee) => {
      const record = byUser.get(employee.id);
      return {
        employee,
        record,
        status: record ? (record.clockOut ? 'OUT' : 'PRESENT') : 'ABSENT',
        late: record?.status === 'LATE',
        earlyOut: isEarlyOut(record, employee.shift),
      };
    });
  }, [employees, records]);

  const stats = {
    total: employees.length,
    present: rows.filter((row) => row.status !== 'ABSENT').length,
    absent: rows.filter((row) => row.status === 'ABSENT').length,
    out: rows.filter((row) => row.status === 'OUT').length,
    late: rows.filter((row) => row.late).length,
    earlyOut: rows.filter((row) => row.earlyOut).length,
  };

  const filtered = rows.filter(({ employee, record, status: rowStatus }) => {
    const query = search.trim().toLowerCase();
    const matchesSearch =
      !query ||
      employee.name.toLowerCase().includes(query) ||
      employee.phone?.includes(query) ||
      (employee.designation || '').toLowerCase().includes(query);
    const matchesStatus =
      status === 'ALL' ||
      rowStatus === status ||
      (status === 'LATE' && record?.status === 'LATE') ||
      (status === 'EARLY_OUT' && isEarlyOut(record, employee.shift));
    return matchesSearch && matchesStatus;
  });

  const exportDailyReport = () => {
    downloadCsv(`daily-attendance-${date}.csv`, [
      ['Staff', 'Phone', 'Designation', 'Shift Start', 'Shift End', 'First In', 'Last Out', 'Hours Worked', 'Status', 'Early Leaving', 'Location'],
      ...filtered.map(({ employee, record, status: rowStatus }) => [
        employee.name,
        employee.phone,
        employee.designation || '-',
        employee.shift?.startTime || '-',
        employee.shift?.endTime || '-',
        formatTime(record?.clockIn),
        formatTime(record?.clockOut),
        record?.workHours || '-',
        record?.status === 'LATE' ? 'LATE' : rowStatus,
        isEarlyOut(record, employee.shift) ? 'YES' : 'NO',
        record?.clockInLat ? `${record.clockInLat}, ${record.clockInLng}` : '-',
      ]),
    ]);
  };

  return (
    <div>
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <h1 className="text-base font-semibold">Daily Attendance</h1>
      </div>

      <div className="flex">
        <aside className="hidden lg:block w-56 shrink-0 border-r border-gray-200 bg-white min-h-[calc(100vh-145px)] p-4">
          <div className="flex items-center justify-between mb-4">
            <button className="h-10 w-10 rounded-md border border-gray-200 shadow-sm flex items-center justify-center">
              <Search size={16} />
            </button>
            <button onClick={() => { setSearch(''); setStatus('ALL'); }} className="text-sm text-blue-600">
              Reset
            </button>
          </div>
          <div className="space-y-5">
            <label className="block">
              <span className="block text-xs text-gray-600 mb-2">Select Date</span>
              <input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="w-full h-10 border border-gray-300 rounded px-3 text-sm" />
            </label>
            <label className="block">
              <span className="block text-xs text-gray-600 mb-2">Select Branch</span>
              <select className="w-full h-10 border border-gray-300 rounded px-3 text-sm">
                <option>All Branches</option>
              </select>
            </label>
            <label className="block">
              <span className="block text-xs text-gray-600 mb-2">Select Department</span>
              <select className="w-full h-10 border border-gray-300 rounded px-3 text-sm">
                <option>All Departments</option>
              </select>
            </label>
          </div>
        </aside>

        <section className="min-w-0 flex-1 p-4 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex flex-wrap gap-2">
              {[
                ['ALL', `All (${stats.total})`],
                ['PRESENT', `Present (${stats.present})`],
                ['ABSENT', `Absent (${stats.absent})`],
                ['OUT', `Out (${stats.out})`],
                ['LATE', `Late (${stats.late})`],
                ['EARLY_OUT', `Early Out (${stats.earlyOut})`],
              ].map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setStatus(key)}
                  className={`h-9 px-3 rounded border text-sm ${
                    status === key ? 'bg-blue-50 border-blue-300 text-blue-700' : 'bg-white border-gray-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <button onClick={exportDailyReport} className="inline-flex items-center gap-2 h-9 px-3 rounded bg-blue-600 text-white text-sm">
              <Download size={15} />
              Download Report
            </button>
          </div>

          <div className="bg-white border border-gray-200 rounded-md">
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-b border-gray-200">
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search Staff"
                className="w-full sm:w-72 h-10 border border-gray-300 rounded px-3 text-sm outline-none focus:ring-2 focus:ring-blue-500"
              />
              <div className="flex items-center gap-3 text-sm text-gray-600">
                <span>Showing {filtered.length} staff</span>
                <button onClick={fetchAttendance} className="inline-flex items-center gap-2 text-blue-600">
                  <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
                  Refresh
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 text-gray-700">
                  <tr>
                    <th className="px-4 py-3 font-medium">Staff</th>
                    <th className="px-4 py-3 font-medium">First In</th>
                    <th className="px-4 py-3 font-medium">Last Out</th>
                    <th className="px-4 py-3 font-medium">Hours Worked</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Location</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {filtered.map(({ employee, record, status: rowStatus, late, earlyOut }) => (
                    <tr key={employee.id} className={rowStatus !== 'ABSENT' ? 'bg-blue-50/70' : 'bg-white'}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-full bg-cyan-100 flex items-center justify-center text-xs font-semibold">
                            {initials(employee.name)}
                          </div>
                          <div>
                            <div className="font-medium text-gray-950">{employee.name}</div>
                            <div className="text-xs text-gray-500">
                              {employee.designation || employee.phone} {employee.shift ? `- ${employee.shift.startTime} to ${employee.shift.endTime}` : ''}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">{formatTime(record?.clockIn)}</td>
                      <td className="px-4 py-3">{formatTime(record?.clockOut)}</td>
                      <td className="px-4 py-3">{record?.workHours ? `${record.workHours.toFixed(2)}h` : '-'}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded px-3 py-1 text-xs font-medium ${
                            rowStatus === 'ABSENT' ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {late ? 'Late' : rowStatus === 'ABSENT' ? 'Absent' : rowStatus === 'PRESENT' ? 'Present' : 'Out'}
                        </span>
                        {earlyOut && (
                          <span className="ml-1 inline-flex rounded px-3 py-1 text-xs font-medium bg-amber-50 text-amber-700">
                            Early Out
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1 text-gray-500 text-xs">
                          <MapPin size={12} />
                          {record?.clockInLat ? `${record.clockInLat.toFixed(4)}, ${record.clockInLng.toFixed(4)}` : 'No GPS'}
                        </div>
                        {record?.clockInSelfieUrl && (
                          <div className="flex items-center gap-1 text-blue-600 text-xs mt-1">
                            <Camera size={12} />
                            <a href={`${apiOrigin}${record.clockInSelfieUrl}`} target="_blank" rel="noreferrer">
                              Selfie
                            </a>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-6 py-8 text-center text-gray-500">
                        No attendance records for this filter
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
