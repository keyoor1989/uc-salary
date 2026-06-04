import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, X, Users } from 'lucide-react';
import api from '../api/client';

export default function ShiftsAdmin() {
  const [shifts, setShifts] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', startTime: '', endTime: '', gracePeriod: 15 });

  const fetchData = async () => {
    try {
      const [shiftsRes, usersRes] = await Promise.all([
        api.get('/shifts'),
        api.get('/users'),
      ]);
      setShifts(shiftsRes.data.data || []);
      setEmployees(usersRes.data.data || []);
    } catch {
      console.error('Failed to fetch shifts or employees');
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchData();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.put(`/shifts/${editing.id}`, form);
      } else {
        await api.post('/shifts', form);
      }
      setModalOpen(false);
      setEditing(null);
      setForm({ name: '', startTime: '', endTime: '', gracePeriod: 15 });
      fetchData();
    } catch (e) {
      alert(e.response?.data?.message || 'Operation failed');
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Deactivate this shift?')) return;
    try {
      await api.delete(`/shifts/${id}`);
      fetchData();
    } catch {
      alert('Failed to deactivate');
    }
  };

  const handleAssignShift = async (userId, shiftId) => {
    try {
      await api.post('/shifts/assign', { userId, shiftId: shiftId || null });
      fetchData();
    } catch (e) {
      alert(e.response?.data?.message || 'Failed to assign shift');
    }
  };

  const handleUpdateEmployeeTiming = async (employee, updates) => {
    try {
      await api.put(`/users/${employee.id}`, updates);
      fetchData();
    } catch (e) {
      alert(e.response?.data?.message || 'Failed to update employee timing');
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Shifts</h1>
        <button
          onClick={() => { setEditing(null); setForm({ name: '', startTime: '', endTime: '', gracePeriod: 15 }); setModalOpen(true); }}
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
        >
          <Plus size={18} />
          Add Shift
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
        {shifts.map((shift) => (
          <div key={shift.id} className="bg-white p-5 rounded-xl shadow-sm border border-gray-100">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-semibold text-gray-900">{shift.name}</h3>
              <div className="flex gap-2">
                <button onClick={() => { setEditing(shift); setForm({ name: shift.name, startTime: shift.startTime, endTime: shift.endTime, gracePeriod: shift.gracePeriod }); setModalOpen(true); }} className="text-blue-600 hover:text-blue-700">
                  <Pencil size={16} />
                </button>
                <button onClick={() => handleDelete(shift.id)} className="text-red-600 hover:text-red-700">
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
            <div className="space-y-2 text-sm text-gray-600">
              <div className="flex justify-between">
                <span>Start Time</span>
                <span className="font-medium text-gray-900">{shift.startTime}</span>
              </div>
              <div className="flex justify-between">
                <span>End Time</span>
                <span className="font-medium text-gray-900">{shift.endTime}</span>
              </div>
              <div className="flex justify-between">
                <span>Grace Period</span>
                <span className="font-medium text-gray-900">{shift.gracePeriod} min</span>
              </div>
              <div className="flex justify-between">
                <span>Assigned Staff</span>
                <span className="font-medium text-gray-900">{employees.filter((emp) => emp.shiftId === shift.id).length}</span>
              </div>
            </div>
          </div>
        ))}
        {shifts.length === 0 && (
          <div className="col-span-full text-center py-12 text-gray-500 bg-white rounded-xl border border-gray-100">
            No shifts configured
          </div>
        )}
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="p-4 border-b border-gray-100 flex items-center gap-2">
          <Users size={18} className="text-gray-500" />
          <h2 className="font-semibold text-gray-900">Assign Employee Timings</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-gray-600">
              <tr>
                <th className="px-6 py-3 font-medium">Employee</th>
                <th className="px-6 py-3 font-medium">Phone</th>
                <th className="px-6 py-3 font-medium">Effective Timing</th>
                <th className="px-6 py-3 font-medium">Punch In</th>
                <th className="px-6 py-3 font-medium">Punch Out</th>
                <th className="px-6 py-3 font-medium">Grace</th>
                <th className="px-6 py-3 font-medium">Shift</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {employees.map((employee) => (
                <tr key={employee.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4">
                    <div className="font-medium text-gray-900">{employee.name}</div>
                    <div className="text-xs text-gray-500">{employee.designation || '-'}</div>
                  </td>
                  <td className="px-6 py-4 text-gray-600">{employee.phone}</td>
                  <td className="px-6 py-4 text-gray-600">
                    {employee.attendanceStartTime && employee.attendanceEndTime
                      ? `${employee.attendanceStartTime} to ${employee.attendanceEndTime} (${employee.attendanceGracePeriod ?? 0} min grace)`
                      : employee.shift
                        ? `${employee.shift.startTime} to ${employee.shift.endTime} (${employee.shift.gracePeriod} min grace)`
                        : 'No timing set'}
                  </td>
                  <td className="px-6 py-4">
                    <input
                      type="time"
                      defaultValue={employee.attendanceStartTime || ''}
                      onBlur={(event) => handleUpdateEmployeeTiming(employee, { attendanceStartTime: event.target.value || null })}
                      className="w-32 px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </td>
                  <td className="px-6 py-4">
                    <input
                      type="time"
                      defaultValue={employee.attendanceEndTime || ''}
                      onBlur={(event) => handleUpdateEmployeeTiming(employee, { attendanceEndTime: event.target.value || null })}
                      className="w-32 px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </td>
                  <td className="px-6 py-4">
                    <input
                      type="number"
                      min="0"
                      max="120"
                      defaultValue={employee.attendanceGracePeriod ?? ''}
                      onBlur={(event) => handleUpdateEmployeeTiming(employee, { attendanceGracePeriod: event.target.value === '' ? null : parseInt(event.target.value, 10) })}
                      className="w-24 px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </td>
                  <td className="px-6 py-4">
                    <select
                      value={employee.shiftId || ''}
                      onChange={(event) => handleAssignShift(employee.id, event.target.value)}
                      className="w-full max-w-xs px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">No Shift</option>
                      {shifts.map((shift) => (
                        <option key={shift.id} value={shift.id}>
                          {shift.name} ({shift.startTime}-{shift.endTime})
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
              {employees.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-gray-500">No employees found</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <h2 className="text-lg font-bold">{editing ? 'Edit Shift' : 'Add Shift'}</h2>
              <button onClick={() => setModalOpen(false)}><X size={20} /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Start Time</label>
                  <input required type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">End Time</label>
                  <input required type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Grace Period (minutes)</label>
                <input required type="number" min="0" max="120" value={form.gracePeriod} onChange={(e) => setForm({ ...form, gracePeriod: parseInt(e.target.value) })} className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 border rounded-lg hover:bg-gray-50">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">{editing ? 'Update' : 'Create'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
