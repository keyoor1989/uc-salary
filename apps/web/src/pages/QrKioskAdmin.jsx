import { useEffect, useState } from 'react';
import { QrCode, Clock, RefreshCw, Copy, Check } from 'lucide-react';
import api from '../api/client';

export default function QrKioskAdmin() {
  const [qrs, setQrs] = useState([]);
  const [branches, setBranches] = useState([]);
  const [type, setType] = useState('IN');
  const [branchId, setBranchId] = useState('');
  const [expiresIn, setExpiresIn] = useState(60);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(null);

  const fetchData = async () => {
    try {
      const [qrsRes, branchesRes] = await Promise.all([
        api.get('/qr-kiosk/active'),
        api.get('/branches'),
      ]);
      setQrs(qrsRes.data.data || []);
      setBranches(branchesRes.data.data || []);
    } catch (e) {
      console.error('Failed to fetch data');
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30000); // Refresh every 30s
    return () => clearInterval(interval);
  }, []);

  const handleGenerate = async () => {
    setLoading(true);
    try {
      await api.post('/qr-kiosk/generate', {
        type,
        branchId: branchId || undefined,
        expiresInMinutes: parseInt(expiresIn),
      });
      fetchData();
    } catch (e) {
      alert(e.response?.data?.message || 'Failed to generate QR');
    } finally {
      setLoading(false);
    }
  };

  const copyCode = (code) => {
    navigator.clipboard.writeText(code);
    setCopied(code);
    setTimeout(() => setCopied(null), 2000);
  };

  const formatTime = (dateStr) => {
    return new Date(dateStr).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  };

  const isExpired = (expiresAt) => new Date(expiresAt) < new Date();

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">QR Kiosk</h1>

      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 mb-8">
        <h3 className="text-lg font-semibold mb-4">Generate New QR Code</h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
            <select value={type} onChange={(e) => setType(e.target.value)} className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500">
              <option value="IN">Clock In</option>
              <option value="OUT">Clock Out</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Branch</label>
            <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500">
              <option value="">Main Office</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Expires In (minutes)</label>
            <input type="number" min="1" max="1440" value={expiresIn} onChange={(e) => setExpiresIn(e.target.value)} className="w-full px-3 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <button
            onClick={handleGenerate}
            disabled={loading}
            className="flex items-center justify-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            Generate
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {qrs.map((qr) => (
          <div key={qr.id} className={`bg-white p-6 rounded-xl shadow-sm border ${isExpired(qr.expiresAt) ? 'border-red-200 opacity-60' : 'border-gray-100'}`}>
            <div className="flex items-center justify-between mb-4">
              <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${
                qr.type === 'IN' ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'
              }`}>
                <QrCode size={24} />
              </div>
              <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                qr.type === 'IN' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
              }`}>
                {qr.type}
              </span>
            </div>

            <div className="bg-gray-50 p-4 rounded-lg mb-4">
              <p className="text-2xl font-mono font-bold text-center tracking-wider text-gray-900">
                {qr.code}
              </p>
            </div>

            <div className="flex items-center justify-between text-sm text-gray-600 mb-4">
              <div className="flex items-center gap-1">
                <Clock size={14} />
                <span>Expires: {formatTime(qr.expiresAt)}</span>
              </div>
            </div>

            <button
              onClick={() => copyCode(qr.code)}
              className="w-full flex items-center justify-center gap-2 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 text-sm font-medium"
            >
              {copied === qr.code ? <Check size={16} className="text-green-600" /> : <Copy size={16} />}
              {copied === qr.code ? 'Copied!' : 'Copy Code'}
            </button>
          </div>
        ))}
        {qrs.length === 0 && (
          <div className="col-span-full text-center py-12 text-gray-500 bg-white rounded-xl border border-gray-100">
            No active QR codes. Generate one above.
          </div>
        )}
      </div>
    </div>
  );
}
