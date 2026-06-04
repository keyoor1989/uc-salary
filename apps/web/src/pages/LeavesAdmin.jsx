import { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import api from '../api/client';

const STATUS_COLORS = {
  PENDING: 'bg-yellow-100 text-yellow-700',
  APPROVED: 'bg-green-100 text-green-700',
  REJECTED: 'bg-red-100 text-red-700',
  CANCELLED: 'bg-gray-100 text-gray-700',
};

export default function LeavesAdmin() {
  const [leaves, setLeaves] = useState([]);
  const [filter, setFilter] = useState('PENDING');
  const [loading, setLoading] = useState(false);

  const fetchLeaves = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/leaves/org?status=${filter}`);
      setLeaves(res.data.data || []);
    } catch (e) {
      console.error('Failed to fetch leaves');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeaves();
  }, [filter]);

  const handleAction = async (id, status) => {
    try {
      await api.put(`/leaves/${id}/action`, { status });
      fetchLeaves();
    } catch (e) {
      alert('Failed to update leave');
    }
  };

  const formatDate = (dateStr) => {
    return new Date(dateStr).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Leave Requests</h1>

      <div className="flex gap-2 mb-6">
        {['PENDING', 'APPROVED', 'REJECTED'].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${
              filter === f ? 'bg-blue-600 text-white' : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-gray-600">
            <tr>
              <th className="px-6 py-3 font-medium">Employee</th>
              <th className="px-6 py-3 font-medium">Type</th>
              <th className="px-6 py-3 font-medium">Duration</th>
              <th className="px-6 py-3 font-medium">Days</th>
              <th className="px-6 py-3 font-medium">Reason</th>
              <th className="px-6 py-3 font-medium">Status</th>
              {filter === 'PENDING' && <th className="px-6 py-3 font-medium text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {leaves.map((l) => (
              <tr key={l.id} className="hover:bg-gray-50">
                <td className="px-6 py-4">
                  <div className="font-medium text-gray-900">{l.user.name}</div>
                  <div className="text-xs text-gray-500">{l.user.designation}</div>
                </td>
                <td className="px-6 py-4 capitalize">{l.type.toLowerCase().replace('_', ' ')}</td>
                <td className="px-6 py-4 text-gray-600">
                  {formatDate(l.startDate)} → {formatDate(l.endDate)}
                </td>
                <td className="px-6 py-4">{l.days}</td>
                <td className="px-6 py-4 text-gray-600 max-w-xs truncate">{l.reason || '-'}</td>
                <td className="px-6 py-4">
                  <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[l.status]}`}>
                    {l.status}
                  </span>
                </td>
                {filter === 'PENDING' && (
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => handleAction(l.id, 'APPROVED')}
                        className="p-2 bg-green-100 text-green-700 rounded-lg hover:bg-green-200"
                        title="Approve"
                      >
                        <Check size={16} />
                      </button>
                      <button
                        onClick={() => handleAction(l.id, 'REJECTED')}
                        className="p-2 bg-red-100 text-red-700 rounded-lg hover:bg-red-200"
                        title="Reject"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  </td>
                )}
              </tr>
            ))}
            {leaves.length === 0 && (
              <tr>
                <td colSpan={filter === 'PENDING' ? 7 : 6} className="px-6 py-8 text-center text-gray-500">
                  No {filter.toLowerCase()} leave requests
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
