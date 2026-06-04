import { useEffect, useState } from 'react';
import { Plus, Search, Pencil, Trash2, X } from 'lucide-react';
import api from '../api/client';

export default function Employees() {
  const [employees, setEmployees] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const emptyForm = {
    name: '', phone: '', password: '', role: 'EMPLOYEE', designation: '', department: '', baseSalary: '', shiftId: '',
    attendanceStartTime: '', attendanceEndTime: '', attendanceGracePeriod: '',
    allowedMethods: ['GPS', 'QR', 'FACE', 'MANUAL'],
    aadhaarNumber: '', panNumber: '', bankAccountNumber: '', bankIfsc: '', bankName: '', joiningDate: '',
  };
  const [form, setForm] = useState({
    name: '', phone: '', password: '', role: 'EMPLOYEE', designation: '', department: '', baseSalary: '', shiftId: '',
    attendanceStartTime: '', attendanceEndTime: '', attendanceGracePeriod: '',
    allowedMethods: ['GPS', 'QR', 'FACE', 'MANUAL'],
    aadhaarNumber: '', panNumber: '', bankAccountNumber: '', bankIfsc: '', bankName: '', joiningDate: '',
  });

  const fetchData = async () => {
    try {
      const [usersRes, shiftsRes] = await Promise.all([
        api.get('/users'),
        api.get('/shifts'),
      ]);
      setEmployees(usersRes.data.data || []);
      setShifts(shiftsRes.data.data || []);
    } catch (e) {
      console.error('Failed to fetch employees');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...form,
        baseSalary: form.baseSalary ? parseFloat(form.baseSalary) : undefined,
        attendanceStartTime: form.attendanceStartTime || null,
        attendanceEndTime: form.attendanceEndTime || null,
        attendanceGracePeriod: form.attendanceGracePeriod !== '' ? parseInt(form.attendanceGracePeriod, 10) : null,
      };
      if (editing) {
        await api.put(`/users/${editing.id}`, payload);
      } else {
        await api.post('/users', payload);
      }
      setModalOpen(false);
      setEditing(null);
      setForm(emptyForm);
      fetchData();
    } catch (e) {
      alert(e.response?.data?.message || 'Operation failed');
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Deactivate this employee?')) return;
    try {
      await api.delete(`/users/${id}`);
      fetchData();
    } catch (e) {
      alert('Failed to deactivate');
    }
  };

  const openEdit = (emp) => {
    setEditing(emp);
    setForm({
      name: emp.name,
      phone: emp.phone,
      password: '',
      role: emp.role,
      designation: emp.designation || '',
      department: emp.department || '',
      baseSalary: emp.baseSalary?.toString() || '',
      shiftId: emp.shiftId || '',
      attendanceStartTime: emp.attendanceStartTime || '',
      attendanceEndTime: emp.attendanceEndTime || '',
      attendanceGracePeriod: emp.attendanceGracePeriod?.toString() || '',
      allowedMethods: emp.allowedMethods || ['GPS', 'QR', 'FACE', 'MANUAL'],
      aadhaarNumber: emp.aadhaarNumber || '',
      panNumber: emp.panNumber || '',
      bankAccountNumber: emp.bankAccountNumber || '',
      bankIfsc: emp.bankIfsc || '',
      bankName: emp.bankName || '',
      joiningDate: emp.joiningDate ? emp.joiningDate.split('T')[0] : '',
    });
    setModalOpen(true);
  };

  const filtered = employees.filter((e) =>
    e.name.toLowerCase().includes(search.toLowerCase()) ||
    e.phone.includes(search) ||
    (e.designation || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Employees</h1>
        <button
          onClick={() => { setEditing(null); setForm(emptyForm); setModalOpen(true); }}
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
        >
          <Plus size={18} />
          Add Employee
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100">
        <div className="p-4 border-b border-gray-100">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            <input
              type="text"
              placeholder="Search employees..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-gray-600">
              <tr>
                <th className="px-6 py-3 font-medium">Name</th>
                <th className="px-6 py-3 font-medium">Phone</th>
                <th className="px-6 py-3 font-medium">Role</th>
                <th className="px-6 py-3 font-medium">Designation</th>
                <th className="px-6 py-3 font-medium">Department</th>
                <th className="px-6 py-3 font-medium">Timing</th>
                <th className="px-6 py-3 font-medium">Base Salary</th>
                <th className="px-6 py-3 font-medium">Status</th>
                <th className="px-6 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map((emp) => (
                <tr key={emp.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 font-medium text-gray-900">{emp.name}</td>
                  <td className="px-6 py-4 text-gray-600">{emp.phone}</td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      emp.role === 'ADMIN' ? 'bg-purple-100 text-purple-700' :
                      emp.role === 'MANAGER' ? 'bg-blue-100 text-blue-700' :
                      'bg-gray-100 text-gray-700'
                    }`}>
                      {emp.role}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-gray-600">{emp.designation || '-'}</td>
                  <td className="px-6 py-4 text-gray-600">{emp.department || '-'}</td>
                  <td className="px-6 py-4 text-gray-600">
                    {emp.attendanceStartTime && emp.attendanceEndTime
                      ? `${emp.attendanceStartTime}-${emp.attendanceEndTime} (${emp.attendanceGracePeriod ?? 0}m)`
                      : emp.shift
                        ? `${emp.shift.startTime}-${emp.shift.endTime} (${emp.shift.gracePeriod}m)`
                        : '-'}
                  </td>
                  <td className="px-6 py-4 text-gray-600">{emp.baseSalary ? `₹${emp.baseSalary.toLocaleString()}` : '-'}</td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      emp.isActive ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                    }`}>
                      {emp.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button onClick={() => openEdit(emp)} className="text-blue-600 hover:text-blue-700 mr-3">
                      <Pencil size={16} />
                    </button>
                    <button onClick={() => handleDelete(emp.id)} className="text-red-600 hover:text-red-700">
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-6 py-8 text-center text-gray-500">No employees found</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <h2 className="text-lg font-bold">{editing ? 'Edit Employee' : 'Add Employee'}</h2>
              <button onClick={() => setModalOpen(false)}><X size={20} /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
                <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              {!editing && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
                  <input required type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
                <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500">
                  <option value="EMPLOYEE">Employee</option>
                  <option value="MANAGER">Manager</option>
                  <option value="ADMIN">Admin</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Designation</label>
                  <input value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Department</label>
                  <input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Base Salary</label>
                  <input type="number" value={form.baseSalary} onChange={(e) => setForm({ ...form, baseSalary: e.target.value })} className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Shift</label>
                  <select value={form.shiftId} onChange={(e) => setForm({ ...form, shiftId: e.target.value })} className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500">
                    <option value="">No Shift</option>
                    {shifts.map((s) => (
                      <option key={s.id} value={s.id}>{s.name} ({s.startTime}-{s.endTime})</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
                <div className="mb-3">
                  <p className="text-sm font-semibold text-amber-900">Employee Attendance Timing</p>
                  <p className="text-xs text-amber-700">These values override Shift for this employee. Leave blank to use the selected shift.</p>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Punch In Time</label>
                    <input type="time" value={form.attendanceStartTime} onChange={(e) => setForm({ ...form, attendanceStartTime: e.target.value })} className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500 bg-white" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Punch Out Time</label>
                    <input type="time" value={form.attendanceEndTime} onChange={(e) => setForm({ ...form, attendanceEndTime: e.target.value })} className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500 bg-white" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Grace (min)</label>
                    <input type="number" min="0" max="120" value={form.attendanceGracePeriod} onChange={(e) => setForm({ ...form, attendanceGracePeriod: e.target.value })} className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500 bg-white" />
                  </div>
                </div>
              </div>
              <div className="border-t pt-4 mt-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">Attendance Methods</label>
                <div className="flex flex-wrap gap-3">
                  {['GPS', 'QR', 'FACE', 'BIOMETRIC', 'MANUAL'].map((method) => (
                    <label key={method} className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={form.allowedMethods?.includes(method) || false}
                        onChange={(e) => {
                          const methods = form.allowedMethods || [];
                          if (e.target.checked) {
                            setForm({ ...form, allowedMethods: [...methods, method] });
                          } else {
                            setForm({ ...form, allowedMethods: methods.filter((m) => m !== method) });
                          }
                        }}
                        className="w-4 h-4 text-blue-600"
                      />
                      <span className="text-sm">{method}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Aadhaar Number</label>
                  <input value={form.aadhaarNumber} onChange={(e) => setForm({ ...form, aadhaarNumber: e.target.value })} className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">PAN Number</label>
                  <input value={form.panNumber} onChange={(e) => setForm({ ...form, panNumber: e.target.value })} className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Bank Account</label>
                  <input value={form.bankAccountNumber} onChange={(e) => setForm({ ...form, bankAccountNumber: e.target.value })} className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">IFSC Code</label>
                  <input value={form.bankIfsc} onChange={(e) => setForm({ ...form, bankIfsc: e.target.value })} className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Bank Name</label>
                  <input value={form.bankName} onChange={(e) => setForm({ ...form, bankName: e.target.value })} className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Joining Date</label>
                  <input type="date" value={form.joiningDate} onChange={(e) => setForm({ ...form, joiningDate: e.target.value })} className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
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
