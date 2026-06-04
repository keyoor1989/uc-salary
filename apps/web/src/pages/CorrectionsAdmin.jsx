import { useEffect, useState } from 'react';
import { Search, CheckCircle, XCircle, Loader2, Edit3 } from 'lucide-react';
import api from '../api/client';

const STATUS_COLORS = {
  PENDING: 'bg-yellow-100 text-yellow-800',
  APPROVED: 'bg-green-100 text-green-800',
  REJECTED: 'bg-red-100 text-red-800',
  CORRECTED: 'bg-blue-100 text-blue-800',
};

export default function CorrectionsAdmin() {
  const [corrections, setCorrections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [actionLoading, setActionLoading] = useState(null);
  const [editModal, setEditModal] = useState(null);
  const [editForm, setEditForm] = useState({ clockIn: '', clockOut: '', status: '', note: '' });

  const fetchCorrections = async () => {
    setLoading(true);
    try {
      const params = {};
      if (statusFilter) params.status = statusFilter;
      const res = await api.get('/corrections/org', { params });
      setCorrections(res.data.data || []);
    } catch (e) {
      console.error('Failed to fetch corrections');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCorrections();
  }, [statusFilter]);

  const handleAction = async (id, status, notes = '') => {
    setActionLoading(id);
    try {
      await api.put(`/corrections/${id}/action`, { status, notes });
      fetchCorrections();
    } catch (e) {
      alert(e.response?.data?.message || 'Action failed');
    } finally {
      setActionLoading(null);
    }
  };

  const openEdit = (attendance) => {
    setEditModal(attendance);
    setEditForm({
      clockIn: attendance.clockIn ? new Date(attendance.clockIn).toISOString().slice(0, 16) : '',
      clockOut: attendance.clockOut ? new Date(attendance.clockOut).toISOString().slice(0, 16) : '',
      status: attendance.status,
      note: attendance.note || '',
    });
  };

  const submitEdit = async () => {
    try {
      await api.put(`/attendance/${editModal.id}/correct`, editForm);
      setEditModal(null);
      fetchCorrections();
      alert('Attendance updated');
    } catch (e) {
      alert(e.response?.data?.message || 'Update failed');
    }
  };

  const filtered = corrections.filter((c) =>
    (c.user?.name || '').toLowerCase().includes(search.toLowerCase()) ||
    (c.user?.phone || '').includes(search)
  );

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Attendance Corrections</h1>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 mb-4">
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input
              type="text"
              placeholder="Search employee..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="border rounded-lg px-3 py-2 text-sm"
          >
            <option value="">All Status</option>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <Loader2 className="animate-spin text-blue-600" size={32} />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left font-medium text-gray-700">Employee</th>
                  <th className="px-4 py-3 text-left font-medium text-gray-700">Date</th>
                  <th className="px-4 py-3 text-left font-medium text-gray-700">Current Clock In</th>
                  <th className="px-4 py-3 text-left font-medium text-gray-700">Requested Clock In</th>
                  <th className="px-4 py-3 text-left font-medium text-gray-700">Current Clock Out</th>
                  <th className="px-4 py-3 text-left font-medium text-gray-700">Requested Clock Out</th>
                  <th className="px-4 py-3 text-left font-medium text-gray-700">Reason</th>
                  <th className="px-4 py-3 text-left font-medium text-gray-700">Status</th>
                  <th className="px-4 py-3 text-left font-medium text-gray-700">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <div className="font-medium">{c.user?.name}</div>
                      <div className="text-xs text-gray-500">{c.user?.phone}</div>
                    </td>
                    <td className="px-4 py-3">{c.attendance ? new Date(c.attendance.clockIn).toLocaleDateString() : '-'}</td>
                    <td className="px-4 py-3">
                      {c.attendance?.clockIn ? new Date(c.attendance.clockIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-'}
                    </td>
                    <td className="px-4 py-3 text-blue-600">
                      {c.requestedClockIn ? new Date(c.requestedClockIn).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-'}
                    </td>
                    <td className="px-4 py-3">
                      {c.attendance?.clockOut ? new Date(c.attendance.clockOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-'}
                    </td>
                    <td className="px-4 py-3 text-blue-600">
                      {c.requestedClockOut ? new Date(c.requestedClockOut).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '-'}
                    </td>
                    <td className="px-4 py-3 max-w-[150px] truncate">{c.reason}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${STATUS_COLORS[c.status] || 'bg-gray-100'}`}>
                        {c.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {c.status === 'PENDING' && (
                          <>
                            <button
                              onClick={() => handleAction(c.id, 'APPROVED')}
                              disabled={actionLoading === c.id}
                              className="flex items-center gap-1 text-green-600 hover:text-green-700 text-xs font-medium"
                            >
                              <CheckCircle size={14} /> Approve
                            </button>
                            <button
                              onClick={() => handleAction(c.id, 'REJECTED')}
                              disabled={actionLoading === c.id}
                              className="flex items-center gap-1 text-red-600 hover:text-red-700 text-xs font-medium"
                            >
                              <XCircle size={14} /> Reject
                            </button>
                          </>
                        )}
                        {c.attendance && (
                          <button
                            onClick={() => openEdit(c.attendance)}
                            className="flex items-center gap-1 text-blue-600 hover:text-blue-700 text-xs font-medium"
                          >
                            <Edit3 size={14} /> Edit
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={9} className="px-4 py-8 text-center text-gray-500">No correction requests found</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <h2 className="text-lg font-bold mb-4">Edit Attendance</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Clock In</label>
                <input
                  type="datetime-local"
                  value={editForm.clockIn}
                  onChange={(e) => setEditForm({ ...editForm, clockIn: e.target.value })}
                  className="w-full border rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Clock Out</label>
                <input
                  type="datetime-local"
                  value={editForm.clockOut}
                  onChange={(e) => setEditForm({ ...editForm, clockOut: e.target.value })}
                  className="w-full border rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Status</label>
                <select
                  value={editForm.status}
                  onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                  className="w-full border rounded-lg px-3 py-2"
                >
                  <option value="PRESENT">Present</option>
                  <option value="ABSENT">Absent</option>
                  <option value="HALF_DAY">Half Day</option>
                  <option value="LATE">Late</option>
                  <option value="ON_LEAVE">On Leave</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Note</label>
                <input
                  type="text"
                  value={editForm.note}
                  onChange={(e) => setEditForm({ ...editForm, note: e.target.value })}
                  className="w-full border rounded-lg px-3 py-2"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => setEditModal(null)}
                className="px-4 py-2 border rounded-lg text-sm">
                Cancel
              </button>
              <button
                onClick={submitEdit}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
