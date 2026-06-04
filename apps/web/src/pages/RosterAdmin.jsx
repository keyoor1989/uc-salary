import { useEffect, useState } from 'react';
import { Calendar, Download, Upload, Plus, X, ChevronLeft, ChevronRight } from 'lucide-react';
import api from '../api/client';

export default function RosterAdmin() {
  const [employees, setEmployees] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [roster, setRoster] = useState([]);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [selectedCell, setSelectedCell] = useState(null);
  const [form, setForm] = useState({ shiftId: '', isWeekOff: false, note: '' });
  const [bulkForm, setBulkForm] = useState({ userIds: [], dayOfWeek: 0, startDate: '', endDate: '' });

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const fetchData = async () => {
    setLoading(true);
    try {
      const start = new Date(year, month, 1);
      const end = new Date(year, month + 1, 0);
      const [usersRes, shiftsRes, rosterRes] = await Promise.all([
        api.get('/users'),
        api.get('/shifts'),
        api.get(`/roster?startDate=${start.toISOString().split('T')[0]}&endDate=${end.toISOString().split('T')[0]}`),
      ]);
      setEmployees(usersRes.data.data || []);
      setShifts(shiftsRes.data.data || []);
      setRoster(rosterRes.data.data || []);
    } catch (e) {
      console.error('Failed to fetch roster data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [currentDate]);

  const getDaysInMonth = (y, m) => new Date(y, m + 1, 0).getDate();
  const getFirstDayOfMonth = (y, m) => new Date(y, m, 1).getDay();

  const getRosterEntry = (userId, date) => {
    return roster.find((r) => r.userId === userId && r.date.startsWith(date));
  };

  const openCell = (userId, dateStr) => {
    const entry = getRosterEntry(userId, dateStr);
    setSelectedCell({ userId, date: dateStr });
    setForm({
      shiftId: entry?.shiftId || '',
      isWeekOff: entry?.isWeekOff || false,
      note: entry?.note || '',
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    try {
      await api.post('/roster', {
        userId: selectedCell.userId,
        date: selectedCell.date,
        shiftId: form.shiftId || null,
        isWeekOff: form.isWeekOff,
        note: form.note || undefined,
      });
      setModalOpen(false);
      fetchData();
    } catch (e) {
      alert(e.response?.data?.message || 'Failed to save');
    }
  };

  const handleBulkWeekOff = async () => {
    try {
      await api.post('/roster/week-offs', bulkForm);
      setBulkModalOpen(false);
      fetchData();
    } catch (e) {
      alert(e.response?.data?.message || 'Failed to assign week-offs');
    }
  };

  const handleExport = async () => {
    try {
      const start = new Date(year, month, 1);
      const end = new Date(year, month + 1, 0);
      const res = await api.get(`/roster/export?startDate=${start.toISOString().split('T')[0]}&endDate=${end.toISOString().split('T')[0]}`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `roster-${year}-${String(month + 1).padStart(2, '0')}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (e) {
      alert('Failed to export');
    }
  };

  const handleImport = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        await api.post('/roster/import', { csv: event.target.result });
        fetchData();
        alert('Import successful');
      } catch (err) {
        alert('Import failed');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const daysInMonth = getDaysInMonth(year, month);
  const firstDay = getFirstDayOfMonth(year, month);
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
  const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1));

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Calendar size={24} />
          Roster Management
        </h1>
        <div className="flex items-center gap-3">
          <button onClick={handleExport} className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 text-sm">
            <Download size={16} />
            Export
          </button>
          <label className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 text-sm cursor-pointer">
            <Upload size={16} />
            Import
            <input type="file" accept=".csv" className="hidden" onChange={handleImport} />
          </label>
          <button onClick={() => setBulkModalOpen(true)} className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm">
            <Plus size={16} />
            Bulk Week-Offs
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between mb-4 bg-white p-4 rounded-xl shadow-sm border border-gray-100">
        <button onClick={prevMonth} className="p-2 hover:bg-gray-100 rounded-lg">
          <ChevronLeft size={20} />
        </button>
        <h2 className="text-lg font-semibold">
          {monthNames[month]} {year}
        </h2>
        <button onClick={nextMonth} className="p-2 hover:bg-gray-100 rounded-lg">
          <ChevronRight size={20} />
        </button>
      </div>

      {loading ? (
        <div className="text-center py-20 text-gray-500">Loading...</div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className="px-4 py-3 border-b border-gray-200 bg-gray-50 text-left font-medium text-gray-600 sticky left-0 z-10">Employee</th>
                {Array.from({ length: daysInMonth }, (_, i) => (
                  <th key={i} className={`px-2 py-3 border-b border-gray-200 text-center font-medium text-gray-600 min-w-[40px] ${[0, 6].includes((firstDay + i) % 7) ? 'bg-red-50 text-red-600' : 'bg-gray-50'}`}>
                    <div className="text-xs">{dayNames[(firstDay + i) % 7]}</div>
                    <div>{i + 1}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {employees.filter(e => e.isActive).map((emp) => (
                <tr key={emp.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="px-4 py-2 font-medium text-gray-900 sticky left-0 bg-white z-10 border-r border-gray-100">
                    <div className="text-sm">{emp.name}</div>
                    <div className="text-xs text-gray-500">{emp.designation || '-'}</div>
                  </td>
                  {Array.from({ length: daysInMonth }, (_, i) => {
                    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`;
                    const entry = getRosterEntry(emp.id, dateStr);
                    const isWeekend = [0, 6].includes((firstDay + i) % 7);
                    return (
                      <td key={i} className="px-1 py-1 text-center">
                        <button
                          onClick={() => openCell(emp.id, dateStr)}
                          className={`w-full h-8 rounded text-xs font-medium transition-colors ${
                            entry?.isWeekOff
                              ? 'bg-red-100 text-red-700 hover:bg-red-200'
                              : entry?.shiftId
                              ? 'bg-blue-100 text-blue-700 hover:bg-blue-200'
                              : isWeekend
                              ? 'bg-gray-50 text-gray-400 hover:bg-gray-100'
                              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                          }`}
                          title={entry?.shift?.name || (entry?.isWeekOff ? 'Week Off' : 'No shift')}
                        >
                          {entry?.isWeekOff ? 'WO' : entry?.shift?.name?.slice(0, 2) || '-'}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-sm">
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <h2 className="text-lg font-bold">Edit Roster</h2>
              <button onClick={() => setModalOpen(false)}><X size={20} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Shift</label>
                <select
                  value={form.shiftId}
                  onChange={(e) => setForm({ ...form, shiftId: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                  disabled={form.isWeekOff}
                >
                  <option value="">No Shift</option>
                  {shifts.map((s) => (
                    <option key={s.id} value={s.id}>{s.name} ({s.startTime}-{s.endTime})</option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.isWeekOff}
                  onChange={(e) => setForm({ ...form, isWeekOff: e.target.checked })}
                  className="w-4 h-4 text-blue-600"
                />
                <span className="text-sm font-medium text-gray-700">Week Off</span>
              </label>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Note</label>
                <input
                  value={form.note}
                  onChange={(e) => setForm({ ...form, note: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Optional note"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button onClick={() => setModalOpen(false)} className="px-4 py-2 border rounded-lg hover:bg-gray-50">Cancel</button>
                <button onClick={handleSave} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">Save</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {bulkModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <h2 className="text-lg font-bold">Bulk Assign Week-Offs</h2>
              <button onClick={() => setBulkModalOpen(false)}><X size={20} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Employees</label>
                <div className="max-h-40 overflow-y-auto border rounded-lg p-2 space-y-1">
                  {employees.filter(e => e.isActive).map((emp) => (
                    <label key={emp.id} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={bulkForm.userIds.includes(emp.id)}
                        onChange={(e) => {
                          const ids = e.target.checked
                            ? [...bulkForm.userIds, emp.id]
                            : bulkForm.userIds.filter((id) => id !== emp.id);
                          setBulkForm({ ...bulkForm, userIds: ids });
                        }}
                        className="w-4 h-4 text-blue-600"
                      />
                      <span className="text-sm">{emp.name}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Day of Week</label>
                <select
                  value={bulkForm.dayOfWeek}
                  onChange={(e) => setBulkForm({ ...bulkForm, dayOfWeek: parseInt(e.target.value) })}
                  className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value={0}>Sunday</option>
                  <option value={1}>Monday</option>
                  <option value={2}>Tuesday</option>
                  <option value={3}>Wednesday</option>
                  <option value={4}>Thursday</option>
                  <option value={5}>Friday</option>
                  <option value={6}>Saturday</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Start Date</label>
                  <input
                    type="date"
                    value={bulkForm.startDate}
                    onChange={(e) => setBulkForm({ ...bulkForm, startDate: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">End Date</label>
                  <input
                    type="date"
                    value={bulkForm.endDate}
                    onChange={(e) => setBulkForm({ ...bulkForm, endDate: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button onClick={() => setBulkModalOpen(false)} className="px-4 py-2 border rounded-lg hover:bg-gray-50">Cancel</button>
                <button onClick={handleBulkWeekOff} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">Assign</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
