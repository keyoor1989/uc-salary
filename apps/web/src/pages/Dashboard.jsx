import { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  ClipboardCheck,
  Clock,
  Download,
  Search,
  Users,
  Wallet,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api from '../api/client';

const toDateInput = (date) => date.toISOString().split('T')[0];

const formatTime = (value) => {
  if (!value) return '-';
  return new Date(value).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
};

const initials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase() || 'SB';

const buildCsv = (rows) => rows.map((row) => row.map((cell) => `"${String(cell ?? '').replaceAll('"', '""')}"`).join(',')).join('\n');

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

export default function Dashboard() {
  const [employees, setEmployees] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [payrolls, setPayrolls] = useState([]);
  const [trend, setTrend] = useState([]);
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  async function fetchDashboardData() {
    setLoading(true);
    try {
      const today = toDateInput(new Date());
      const currentMonth = new Date().getMonth() + 1;
      const currentYear = new Date().getFullYear();
      const trendDates = Array.from({ length: 7 }, (_, index) => {
        const day = new Date();
        day.setDate(day.getDate() - (6 - index));
        return day;
      });

      const [usersRes, attendanceRes, leavesRes, payrollRes, ...trendResponses] = await Promise.all([
        api.get('/users'),
        api.get(`/attendance/org?date=${today}`),
        api.get('/leaves/org'),
        api.get(`/payroll/org?month=${currentMonth}&year=${currentYear}`),
        ...trendDates.map((date) => api.get(`/attendance/org?date=${toDateInput(date)}`)),
      ]);

      setEmployees(usersRes.data.data || []);
      setAttendance(attendanceRes.data.data || []);
      setLeaves(leavesRes.data.data || []);
      setPayrolls(payrollRes.data.data || []);
      setTrend(
        trendDates.map((date, index) => ({
          day: date.toLocaleDateString('en-IN', { weekday: 'short' }),
          present: trendResponses[index].data.data?.length || 0,
        })),
      );
    } catch (e) {
      console.error('Dashboard fetch error', e);
    } finally {
      setLoading(false);
    }
  }

  const attendanceByUser = useMemo(() => {
    const map = new Map();
    attendance.forEach((record) => map.set(record.user.id, record));
    return map;
  }, [attendance]);

  const liveRows = useMemo(() => {
    return employees.map((employee) => {
      const record = attendanceByUser.get(employee.id);
      return {
        employee,
        record,
        status: record ? (record.clockOut ? 'OUT' : 'IN') : 'NO_PUNCH',
        late: record?.status === 'LATE',
        earlyOut: isEarlyOut(record, employee.shift),
      };
    });
  }, [employees, attendanceByUser]);

  const filteredRows = liveRows.filter(({ employee, record, status }) => {
    const query = search.trim().toLowerCase();
    const matchesSearch =
      !query ||
      employee.name.toLowerCase().includes(query) ||
      employee.phone?.includes(query) ||
      (employee.designation || '').toLowerCase().includes(query);
    const matchesFilter =
      activeFilter === 'ALL' ||
      status === activeFilter ||
      (activeFilter === 'LATE' && record?.status === 'LATE') ||
      (activeFilter === 'EARLY_OUT' && isEarlyOut(record, employee.shift));
    return matchesSearch && matchesFilter;
  });

  const stats = {
    total: employees.length,
    present: attendance.length,
    absent: Math.max(employees.length - attendance.length, 0),
    pendingLeaves: leaves.filter((leave) => leave.status === 'PENDING').length,
    payrollDrafts: payrolls.filter((payroll) => payroll.status === 'DRAFT').length,
    netPayroll: payrolls.reduce((sum, payroll) => sum + Number(payroll.netPay || 0), 0),
    late: liveRows.filter((row) => row.late).length,
    earlyOut: liveRows.filter((row) => row.earlyOut).length,
  };

  const statusTabs = [
    { key: 'ALL', label: `All (${stats.total})` },
    { key: 'IN', label: `In (${liveRows.filter((row) => row.status === 'IN').length})` },
    { key: 'OUT', label: `Out (${liveRows.filter((row) => row.status === 'OUT').length})` },
    { key: 'NO_PUNCH', label: `No Punch In (${stats.absent})` },
    { key: 'LATE', label: `Late (${stats.late})` },
    { key: 'EARLY_OUT', label: `Early Leaving (${stats.earlyOut})` },
  ];

  const downloadDailyCsv = () => {
    const rows = [
      ['Staff', 'Phone', 'Designation', 'First In', 'Last Out', 'Hours Worked', 'Status', 'Early Leaving'],
      ...liveRows.map(({ employee, record, status }) => [
        employee.name,
        employee.phone,
        employee.designation || '-',
        formatTime(record?.clockIn),
        formatTime(record?.clockOut),
        record?.workHours || '-',
        record?.status === 'LATE' ? 'Late' : status === 'NO_PUNCH' ? 'Absent' : status,
        isEarlyOut(record, employee.shift) ? 'Yes' : 'No',
      ]),
    ];
    const blob = new Blob([buildCsv(rows)], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `daily-attendance-${toDateInput(new Date())}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <h1 className="text-base font-semibold">Attendance Dashboard</h1>
      </div>

      <div className="flex">
        <aside className="hidden lg:block w-56 shrink-0 border-r border-gray-200 bg-white min-h-[calc(100vh-145px)] p-4">
          <div className="flex items-center justify-between mb-4">
            <button className="h-10 w-10 rounded-md border border-gray-200 shadow-sm flex items-center justify-center">
              <Search size={16} />
            </button>
            <button onClick={() => setSearch('')} className="text-sm text-blue-600">
              Reset
            </button>
          </div>
          <div className="space-y-5">
            <label className="block">
              <span className="block text-xs text-gray-600 mb-2">Select Date</span>
              <input value={toDateInput(new Date())} readOnly className="w-full h-10 border border-gray-300 rounded px-3 text-sm bg-gray-50" />
            </label>
            <label className="block">
              <span className="block text-xs text-gray-600 mb-2">Select Branch</span>
              <select className="w-full h-10 border border-gray-300 rounded px-3 text-sm bg-white">
                <option>All Branches</option>
              </select>
            </label>
            <label className="block">
              <span className="block text-xs text-gray-600 mb-2">Select Department</span>
              <select className="w-full h-10 border border-gray-300 rounded px-3 text-sm bg-white">
                <option>All Departments</option>
              </select>
            </label>
          </div>
        </aside>

        <section className="min-w-0 flex-1 p-4 md:p-6 space-y-5">
          <div className="grid grid-cols-2 xl:grid-cols-6 gap-3">
            {[
              { label: 'Staff', value: stats.total, icon: Users },
              { label: 'Present', value: stats.present, icon: ClipboardCheck },
              { label: 'Absent', value: stats.absent, icon: CalendarDays },
              { label: 'Pending Leaves', value: stats.pendingLeaves, icon: Clock },
              { label: 'Payroll Drafts', value: stats.payrollDrafts, icon: Wallet },
              { label: 'Net Payroll', value: `Rs ${stats.netPayroll.toLocaleString('en-IN')}`, icon: Wallet },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.label} className="bg-white border border-gray-200 rounded-md p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-gray-500">{item.label}</p>
                    <Icon size={17} className="text-gray-500" />
                  </div>
                  <p className="mt-2 text-xl font-semibold">{item.value}</p>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-5">
            <div className="bg-white border border-gray-200 rounded-md">
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-b border-gray-200">
                <div className="flex flex-wrap gap-2">
                  {statusTabs.map((tab) => (
                    <button
                      key={tab.key}
                      onClick={() => setActiveFilter(tab.key)}
                      className={`h-9 px-3 rounded border text-sm ${
                        activeFilter === tab.key ? 'bg-blue-50 border-blue-300 text-blue-700' : 'bg-white border-gray-300 text-gray-800'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <button onClick={downloadDailyCsv} className="inline-flex items-center gap-2 h-9 px-3 rounded bg-blue-600 text-white text-sm">
                  <Download size={15} />
                  Download Report
                </button>
              </div>

              <div className="p-4 border-b border-gray-200">
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search Staff"
                  className="w-full md:w-72 h-10 border border-gray-300 rounded px-3 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-gray-700">
                    <tr>
                      <th className="text-left px-4 py-3 font-medium">Staff</th>
                      <th className="text-left px-4 py-3 font-medium">First In</th>
                      <th className="text-left px-4 py-3 font-medium">Last Out</th>
                      <th className="text-left px-4 py-3 font-medium">Hours</th>
                      <th className="text-left px-4 py-3 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {filteredRows.map(({ employee, record, status, late, earlyOut }) => (
                      <tr key={employee.id} className={status === 'IN' ? 'bg-blue-50/70' : 'bg-white'}>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-full bg-cyan-100 flex items-center justify-center text-xs font-semibold">
                              {initials(employee.name)}
                            </div>
                            <div>
                              <div className="font-medium">{employee.name}</div>
                              <div className="text-xs text-gray-500">{employee.designation || employee.phone}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">{formatTime(record?.clockIn)}</td>
                        <td className="px-4 py-3">{formatTime(record?.clockOut)}</td>
                        <td className="px-4 py-3">{record?.workHours ? `${record.workHours.toFixed(2)}h` : '-'}</td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            <span
                              className={`inline-flex rounded px-3 py-1 text-xs font-medium ${
                                status === 'NO_PUNCH' ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-700'
                              }`}
                            >
                              {late ? 'Late' : status === 'NO_PUNCH' ? 'No Punch In' : status === 'IN' ? 'In' : 'Out'}
                            </span>
                            {earlyOut && (
                              <span className="inline-flex rounded px-3 py-1 text-xs font-medium bg-amber-50 text-amber-700">
                                Early Out
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                    {!loading && filteredRows.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-gray-500">
                          No staff found
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-md p-4">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-semibold">Last 7 Days</h2>
                <button onClick={fetchDashboardData} className="text-sm text-blue-600">
                  Refresh
                </button>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={trend}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="day" />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="present" fill="#1a73e8" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
