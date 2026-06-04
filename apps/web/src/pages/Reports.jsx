import { useEffect, useMemo, useState } from 'react';
import { Download, RefreshCw, Search, FileText, Calendar, Clock, TrendingUp, Users, AlertTriangle, Timer, LayoutGrid } from 'lucide-react';
import api from '../api/client';

const todayInput = () => new Date().toISOString().split('T')[0];
const firstDayInput = () => {
  const date = new Date();
  date.setDate(1);
  return date.toISOString().split('T')[0];
};

const formatDate = (value) => new Date(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
const formatTime = (value) => (value ? new Date(value).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '-');
const currency = (value) => `Rs ${Number(value || 0).toLocaleString('en-IN')}`;

const REPORT_TYPES = [
  { key: 'daily-attendance', label: 'Daily Attendance', icon: Calendar },
  { key: 'attendance-detailed', label: 'Detailed Attendance', icon: FileText },
  { key: 'attendance-summary', label: 'Attendance Summary', icon: LayoutGrid },
  { key: 'late-arrivals', label: 'Late Arrivals', icon: AlertTriangle },
  { key: 'early-leavings', label: 'Early Leavings', icon: Clock },
  { key: 'overtime', label: 'Overtime', icon: Timer },
  { key: 'leaves', label: 'Leaves', icon: Calendar },
  { key: 'roster', label: 'Roster', icon: LayoutGrid },
  { key: 'salary-sheet', label: 'Salary Sheet', icon: TrendingUp },
];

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

export default function Reports() {
  const [selectedReport, setSelectedReport] = useState('daily-attendance');
  const [startDate, setStartDate] = useState(firstDayInput());
  const [endDate, setEndDate] = useState(todayInput());
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [year, setYear] = useState(new Date().getFullYear());
  const [data, setData] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [generated, setGenerated] = useState([]);

  const needsMonthYear = ['attendance-summary', 'salary-sheet'].includes(selectedReport);
  const needsDateRange = !needsMonthYear;

  const fetchReport = async () => {
    setLoading(true);
    try {
      let url = `/reports/${selectedReport}`;
      if (needsMonthYear) {
        url += `?month=${month}&year=${year}`;
      } else {
        url += `?startDate=${startDate}&endDate=${endDate}`;
      }
      const res = await api.get(url);
      setData(res.data.data || []);
      setGenerated((items) => [
        {
          id: `${Date.now()}`,
          type: REPORT_TYPES.find((r) => r.key === selectedReport)?.label || selectedReport,
          period: needsMonthYear ? `${month}/${year}` : `${formatDate(startDate)} - ${formatDate(endDate)}`,
          generatedOn: new Date().toLocaleString('en-IN'),
        },
        ...items,
      ].slice(0, 8));
    } catch (e) {
      console.error('Report fetch failed', e);
      alert(e.response?.data?.message || 'Failed to fetch report');
    } finally {
      setLoading(false);
    }
  };

  const downloadReport = async (format) => {
    try {
      let url = `/reports/${selectedReport}`;
      if (needsMonthYear) {
        url += `?month=${month}&year=${year}&format=${format}`;
      } else {
        url += `?startDate=${startDate}&endDate=${endDate}&format=${format}`;
      }
      const res = await api.get(url, { responseType: 'blob' });
      const blob = new Blob([res.data]);
      const url2 = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url2;
      const ext = format === 'pdf' ? 'pdf' : 'csv';
      link.download = `${selectedReport}_${needsMonthYear ? `${year}-${month}` : `${startDate}_to_${endDate}`}.${ext}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url2);
    } catch (e) {
      alert('Download failed');
    }
  };

  const filteredData = useMemo(() => {
    if (!search.trim()) return data;
    const q = search.toLowerCase();
    return data.filter((row) =>
      Object.values(row).some((v) => String(v).toLowerCase().includes(q))
    );
  }, [data, search]);

  // Summary stats
  const stats = useMemo(() => {
    if (!data.length) return [];
    if (selectedReport === 'daily-attendance') {
      return [
        ['Total Records', data.length],
        ['Present', data.filter((r) => r.status === 'PRESENT').length],
        ['Late', data.filter((r) => r.status === 'LATE').length],
        ['Early Out', data.filter((r) => r.isEarlyOut === 'Yes').length],
      ];
    }
    if (selectedReport === 'attendance-detailed') {
      return [
        ['Employees', data.length],
        ['Total Present', data.reduce((s, r) => s + (r.present || 0), 0)],
        ['Total Absent', data.reduce((s, r) => s + (r.absent || 0), 0)],
        ['Total Late', data.reduce((s, r) => s + (r.late || 0), 0)],
      ];
    }
    if (selectedReport === 'attendance-summary') {
      return [
        ['Employees', data.length],
        ['Avg Attendance %', data.length ? (data.reduce((s, r) => s + parseFloat(r.attendancePercent || 0), 0) / data.length).toFixed(1) + '%' : '0%'],
        ['Total Late', data.reduce((s, r) => s + (r.late || 0), 0)],
        ['Total Half Days', data.reduce((s, r) => s + (r.halfDay || 0), 0)],
      ];
    }
    if (selectedReport === 'late-arrivals') {
      return [
        ['Late Records', data.length],
        ['Unique Employees', new Set(data.map((r) => r.name)).size],
      ];
    }
    if (selectedReport === 'overtime') {
      return [
        ['OT Records', data.length],
        ['Total Hours', data.reduce((s, r) => s + parseFloat(r.hours || 0), 0).toFixed(2)],
        ['Approved', data.filter((r) => r.status === 'APPROVED').length],
        ['Pending', data.filter((r) => r.status === 'PENDING').length],
      ];
    }
    if (selectedReport === 'leaves') {
      return [
        ['Leave Requests', data.length],
        ['Approved', data.filter((r) => r.status === 'APPROVED').length],
        ['Pending', data.filter((r) => r.status === 'PENDING').length],
        ['Total Days', data.reduce((s, r) => s + (r.days || 0), 0)],
      ];
    }
    if (selectedReport === 'salary-sheet') {
      return [
        ['Employees', data.length],
        ['Total Net Pay', currency(data.reduce((s, r) => s + (r.netPay || 0), 0))],
        ['Finalised', data.filter((r) => r.isFinalised === 'Yes').length],
        ['Avg Net Pay', currency(data.length ? data.reduce((s, r) => s + (r.netPay || 0), 0) / data.length : 0)],
      ];
    }
    return [['Records', data.length]];
  }, [data, selectedReport]);

  const renderTableHeaders = () => {
    if (!data.length) return [];
    const first = data[0];
    return Object.keys(first).map((k) => k.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase()));
  };

  return (
    <div>
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <h1 className="text-base font-semibold">Company Reports</h1>
      </div>

      <div className="p-4 md:p-6 max-w-[1500px] mx-auto space-y-6">
        {/* Report Type Selector */}
        <section className="bg-white border border-gray-200 rounded-md p-4">
          <h2 className="text-sm font-medium text-gray-700 mb-3">Select Report Type</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-9 gap-2">
            {REPORT_TYPES.map((rt) => {
              const Icon = rt.icon;
              const active = selectedReport === rt.key;
              return (
                <button
                  key={rt.key}
                  onClick={() => setSelectedReport(rt.key)}
                  className={`flex flex-col items-center gap-1.5 p-3 rounded-lg border text-xs font-medium transition-colors ${
                    active
                      ? 'bg-blue-50 border-blue-300 text-blue-700'
                      : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  <Icon size={18} />
                  {rt.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Filter Panel */}
        <section className="bg-white border border-gray-200 rounded-md p-6">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-5">
            {needsDateRange ? (
              <>
                <label className="block">
                  <span className="block text-sm text-gray-700 mb-2">Start Date</span>
                  <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full h-10 border border-gray-300 rounded px-3 text-sm" />
                </label>
                <label className="block">
                  <span className="block text-sm text-gray-700 mb-2">End Date</span>
                  <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full h-10 border border-gray-300 rounded px-3 text-sm" />
                </label>
              </>
            ) : (
              <>
                <label className="block">
                  <span className="block text-sm text-gray-700 mb-2">Month</span>
                  <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className="w-full h-10 border border-gray-300 rounded px-3 text-sm">
                    {Array.from({ length: 12 }, (_, i) => (
                      <option key={i + 1} value={i + 1}>{new Date(0, i).toLocaleString('en-US', { month: 'long' })}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="block text-sm text-gray-700 mb-2">Year</span>
                  <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="w-full h-10 border border-gray-300 rounded px-3 text-sm">
                    {[2024, 2025, 2026, 2027].map((y) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </label>
              </>
            )}
            <label className="block">
              <span className="block text-sm text-gray-700 mb-2">Search</span>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter results..."
                  className="w-full h-10 pl-9 pr-3 border border-gray-300 rounded text-sm"
                />
              </div>
            </label>
            <div className="md:col-span-2 flex flex-wrap items-center gap-3">
              <button onClick={fetchReport} disabled={loading} className="inline-flex items-center gap-2 h-10 px-4 rounded bg-blue-600 text-white text-sm disabled:opacity-60">
                <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
                Generate Report
              </button>
              <button onClick={() => downloadReport('csv')} disabled={!data.length} className="inline-flex items-center gap-2 h-10 px-4 rounded border border-gray-300 bg-white text-sm disabled:opacity-50">
                <Download size={16} />
                CSV
              </button>
              <button onClick={() => downloadReport('pdf')} disabled={!data.length} className="inline-flex items-center gap-2 h-10 px-4 rounded border border-gray-300 bg-white text-sm disabled:opacity-50">
                <FileText size={16} />
                PDF
              </button>
            </div>
          </div>
        </section>

        {/* Stats Cards */}
        {stats.length > 0 && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {stats.map(([label, value]) => (
              <div key={label} className="bg-white border border-gray-200 rounded-md p-4">
                <p className="text-xs text-gray-500">{label}</p>
                <p className="mt-2 text-xl font-semibold">{value}</p>
              </div>
            ))}
          </div>
        )}

        {/* Report Table */}
        <section className="bg-white border border-gray-200 rounded-md">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-b border-gray-200">
            <h2 className="font-semibold flex items-center gap-2">
              {(() => {
                const Icon = REPORT_TYPES.find((r) => r.key === selectedReport)?.icon || FileText;
                return <Icon size={18} className="text-blue-600" />;
              })()}
              {REPORT_TYPES.find((r) => r.key === selectedReport)?.label} Report
            </h2>
            <span className="text-xs text-gray-500">{filteredData.length} records</span>
          </div>
          <div className="overflow-x-auto">
            {loading ? (
              <div className="text-center py-12 text-gray-500">Loading...</div>
            ) : filteredData.length === 0 ? (
              <div className="text-center py-12 text-gray-500">
                <FileText size={32} className="mx-auto mb-3 text-gray-300" />
                <p>No data available. Click "Generate Report" to fetch data.</p>
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-gray-700">
                  <tr>
                    {renderTableHeaders().map((h) => (
                      <th key={h} className="text-left px-4 py-3 font-medium whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {filteredData.map((row, idx) => (
                    <tr key={idx} className="hover:bg-gray-50">
                      {Object.values(row).map((cell, cidx) => (
                        <td key={cidx} className="px-4 py-3 whitespace-nowrap">
                          {typeof cell === 'number' ? cell.toLocaleString() : String(cell ?? '-')}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {/* Recent Reports */}
        <section className="bg-white border border-gray-200 rounded-md">
          <div className="flex items-center justify-between p-4 border-b border-gray-200">
            <h2 className="font-semibold">Recent Reports</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-600">
                <tr>
                  <th className="text-left px-4 py-3 font-medium">Report Type</th>
                  <th className="text-left px-4 py-3 font-medium">Period</th>
                  <th className="text-left px-4 py-3 font-medium">Generated On</th>
                  <th className="text-left px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {generated.map((report) => (
                  <tr key={report.id}>
                    <td className="px-4 py-3">{report.type}</td>
                    <td className="px-4 py-3">{report.period}</td>
                    <td className="px-4 py-3">{report.generatedOn}</td>
                    <td className="px-4 py-3 text-green-600 font-medium">Ready</td>
                  </tr>
                ))}
                {generated.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-gray-500">No reports generated yet</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
