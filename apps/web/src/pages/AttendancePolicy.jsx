import { useEffect, useState } from 'react';
import { Save, Loader2 } from 'lucide-react';
import api from '../api/client';

const METHODS = [
  { key: 'GPS', label: 'GPS Location' },
  { key: 'QR', label: 'QR Code' },
  { key: 'FACE', label: 'Face Recognition' },
  { key: 'BIOMETRIC', label: 'Biometric' },
  { key: 'MANUAL', label: 'Manual Entry' },
];

export default function AttendancePolicy() {
  const [policy, setPolicy] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const fetchPolicy = async () => {
    try {
      const res = await api.get('/attendance-policy');
      setPolicy(res.data.data);
    } catch (e) {
      console.error('Failed to fetch policy');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPolicy();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/attendance-policy', policy);
      alert('Policy saved successfully');
    } catch (e) {
      alert(e.response?.data?.message || 'Failed to save policy');
    } finally {
      setSaving(false);
    }
  };

  const toggleMethod = (method) => {
    setPolicy((prev) => {
      const methods = prev.allowedMethods || [];
      if (methods.includes(method)) {
        return { ...prev, allowedMethods: methods.filter((m) => m !== method) };
      }
      return { ...prev, allowedMethods: [...methods, method] };
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="animate-spin text-blue-600" size={32} />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Attendance Policy</h1>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-lg font-semibold mb-4">Allowed Attendance Methods</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {METHODS.map((m) => (
              <label key={m.key} className="flex items-center gap-2 p-3 border rounded-lg cursor-pointer hover:bg-gray-50">
                <input
                  type="checkbox"
                  checked={(policy?.allowedMethods || []).includes(m.key)}
                  onChange={() => toggleMethod(m.key)}
                  className="w-4 h-4 text-blue-600"
                />
                <span className="text-sm">{m.label}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-lg font-semibold mb-4">Requirements</h2>
          <div className="space-y-3">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={policy?.requireGeofence || false}
                onChange={(e) => setPolicy({ ...policy, requireGeofence: e.target.checked })}
                className="w-4 h-4 text-blue-600"
              />
              <span>Require GPS location (geofence)</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={policy?.requireSelfie || false}
                onChange={(e) => setPolicy({ ...policy, requireSelfie: e.target.checked })}
                className="w-4 h-4 text-blue-600"
              />
              <span>Require selfie photo</span>
            </label>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-lg font-semibold mb-4">Late & Early Out Rules</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Late Threshold (minutes)</label>
              <input
                type="number"
                value={policy?.lateThresholdMinutes || 0}
                onChange={(e) => setPolicy({ ...policy, lateThresholdMinutes: parseInt(e.target.value) || 0 })}
                className="w-full border rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Early Out Threshold (minutes)</label>
              <input
                type="number"
                value={policy?.earlyOutThresholdMinutes || 0}
                onChange={(e) => setPolicy({ ...policy, earlyOutThresholdMinutes: parseInt(e.target.value) || 0 })}
                className="w-full border rounded-lg px-3 py-2"
              />
            </div>
            <label className="flex items-center gap-2 md:col-span-2">
              <input
                type="checkbox"
                checked={policy?.lateToHalfDay || false}
                onChange={(e) => setPolicy({ ...policy, lateToHalfDay: e.target.checked })}
                className="w-4 h-4 text-blue-600"
              />
              <span>Convert late arrival to Half Day</span>
            </label>
            <label className="flex items-center gap-2 md:col-span-2">
              <input
                type="checkbox"
                checked={policy?.earlyOutToHalfDay || false}
                onChange={(e) => setPolicy({ ...policy, earlyOutToHalfDay: e.target.checked })}
                className="w-4 h-4 text-blue-600"
              />
              <span>Convert early leaving to Half Day</span>
            </label>
            <div>
              <label className="block text-sm font-medium mb-1">Max Late Marks Before Deduction</label>
              <input
                type="number"
                value={policy?.maxLateMarksBeforeDeduction || 0}
                onChange={(e) => setPolicy({ ...policy, maxLateMarksBeforeDeduction: parseInt(e.target.value) || 0 })}
                className="w-full border rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Fine Per Late Mark (₹)</label>
              <input
                type="number"
                value={policy?.finePerLateMark || 0}
                onChange={(e) => setPolicy({ ...policy, finePerLateMark: parseFloat(e.target.value) || 0 })}
                className="w-full border rounded-lg px-3 py-2"
              />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-lg font-semibold mb-4">Overtime Settings</h2>
          <div className="space-y-4">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={policy?.overtimeEnabled || false}
                onChange={(e) => setPolicy({ ...policy, overtimeEnabled: e.target.checked })}
                className="w-4 h-4 text-blue-600"
              />
              <span>Enable Overtime Tracking</span>
            </label>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">Min Overtime (minutes)</label>
                <input
                  type="number"
                  value={policy?.minOvertimeMinutes || 30}
                  onChange={(e) => setPolicy({ ...policy, minOvertimeMinutes: parseInt(e.target.value) || 0 })}
                  className="w-full border rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Rate Multiplier</label>
                <input
                  type="number"
                  step="0.1"
                  value={policy?.overtimeRateMultiplier || 1.5}
                  onChange={(e) => setPolicy({ ...policy, overtimeRateMultiplier: parseFloat(e.target.value) || 1 })}
                  className="w-full border rounded-lg px-3 py-2"
                />
              </div>
              <div className="flex items-end">
                <label className="flex items-center gap-2 mb-2">
                  <input
                    type="checkbox"
                    checked={policy?.autoApproveOvertime || false}
                    onChange={(e) => setPolicy({ ...policy, autoApproveOvertime: e.target.checked })}
                    className="w-4 h-4 text-blue-600"
                  />
                  <span className="text-sm">Auto-approve</span>
                </label>
              </div>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="flex items-center gap-2 bg-blue-600 text-white px-6 py-2.5 rounded-lg hover:bg-blue-700 disabled:opacity-50"
        >
          {saving ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
          Save Policy
        </button>
      </form>
    </div>
  );
}
