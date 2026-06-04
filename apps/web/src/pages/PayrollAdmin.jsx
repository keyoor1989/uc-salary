import { useEffect, useState } from 'react';
import { Check, DollarSign, Download, RefreshCw, Lock, Unlock, History, Plus, X, CreditCard } from 'lucide-react';
import api from '../api/client';

const STATUS_COLORS = {
  DRAFT: 'bg-yellow-100 text-yellow-700',
  APPROVED: 'bg-blue-100 text-blue-700',
  PAID: 'bg-green-100 text-green-700',
};

export default function PayrollAdmin() {
  const [payrolls, setPayrolls] = useState([]);
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [year, setYear] = useState(new Date().getFullYear());
  const [loading, setLoading] = useState(false);
  const [selectedPayroll, setSelectedPayroll] = useState(null);
  const [paymentsModalOpen, setPaymentsModalOpen] = useState(false);
  const [payments, setPayments] = useState([]);
  const [paymentForm, setPaymentForm] = useState({ amount: '', method: 'BANK_TRANSFER', transactionId: '', notes: '' });

  const fetchPayrolls = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/payroll/org?month=${month}&year=${year}`);
      setPayrolls(res.data.data || []);
    } catch (e) {
      console.error('Failed to fetch payrolls');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayrolls();
  }, [month, year]);

  const handleGenerate = async () => {
    if (!confirm(`Generate payroll for ${month}/${year}?`)) return;
    setLoading(true);
    try {
      await api.post('/payroll/generate', { month, year });
      fetchPayrolls();
    } catch (e) {
      alert(e.response?.data?.message || 'Generation failed');
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (id) => {
    try {
      await api.put(`/payroll/${id}/approve`);
      fetchPayrolls();
    } catch (e) {
      alert(e.response?.data?.message || 'Failed to approve');
    }
  };

  const handlePaid = async (id) => {
    try {
      await api.put(`/payroll/${id}/paid`);
      fetchPayrolls();
    } catch (e) {
      alert(e.response?.data?.message || 'Failed to mark paid');
    }
  };

  const handleFinalise = async (id) => {
    if (!confirm('Finalise this payroll? It will be locked for edits.')) return;
    try {
      await api.put(`/payroll/${id}/finalise`);
      fetchPayrolls();
    } catch (e) {
      alert(e.response?.data?.message || 'Failed to finalise');
    }
  };

  const handleUnfinalise = async (id) => {
    if (!confirm('Unfinalise this payroll? It can be edited again.')) return;
    try {
      await api.put(`/payroll/${id}/unfinalise`);
      fetchPayrolls();
    } catch (e) {
      alert(e.response?.data?.message || 'Failed to unfinalise');
    }
  };

  const openPayments = async (payroll) => {
    setSelectedPayroll(payroll);
    setPaymentsModalOpen(true);
    setPaymentForm({ amount: payroll.netPay, method: 'BANK_TRANSFER', transactionId: '', notes: '' });
    try {
      const res = await api.get(`/payroll/${payroll.id}/payments`);
      setPayments(res.data.data || []);
    } catch (e) {
      setPayments([]);
    }
  };

  const recordPayment = async () => {
    if (!selectedPayroll) return;
    try {
      await api.post(`/payroll/${selectedPayroll.id}/payment`, paymentForm);
      const res = await api.get(`/payroll/${selectedPayroll.id}/payments`);
      setPayments(res.data.data || []);
      setPaymentForm({ amount: '', method: 'BANK_TRANSFER', transactionId: '', notes: '' });
      fetchPayrolls();
    } catch (e) {
      alert(e.response?.data?.message || 'Failed to record payment');
    }
  };

  const downloadPayslip = (id) => {
    window.open(`http://localhost:3000/api/payroll/${id}/payslip`, '_blank');
  };

  const totalNetPay = payrolls.reduce((sum, p) => sum + p.netPay, 0);
  const finalisedCount = payrolls.filter((p) => p.isFinalised).length;

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Payroll</h1>

      <div className="flex flex-wrap items-center gap-4 mb-6">
        <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className="px-4 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500">
          {Array.from({ length: 12 }, (_, i) => (
            <option key={i + 1} value={i + 1}>{new Date(0, i).toLocaleString('en-US', { month: 'long' })}</option>
          ))}
        </select>
        <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="px-4 py-2 border rounded-lg outline-none focus:ring-2 focus:ring-blue-500">
          {[2024, 2025, 2026, 2027].map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </select>
        <button onClick={handleGenerate} className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700">
          <RefreshCw size={16} />
          Generate
        </button>
        <div className="ml-auto flex gap-3">
          <div className="bg-white px-5 py-3 rounded-xl shadow-sm border border-gray-100">
            <p className="text-xs text-gray-500">Total Net Pay</p>
            <p className="text-xl font-bold text-gray-900">₹{totalNetPay.toLocaleString()}</p>
          </div>
          <div className="bg-white px-5 py-3 rounded-xl shadow-sm border border-gray-100">
            <p className="text-xs text-gray-500">Finalised</p>
            <p className="text-xl font-bold text-gray-900">{finalisedCount}/{payrolls.length}</p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-gray-600">
            <tr>
              <th className="px-6 py-3 font-medium">Employee</th>
              <th className="px-6 py-3 font-medium">Base Salary</th>
              <th className="px-6 py-3 font-medium">Paid Days</th>
              <th className="px-6 py-3 font-medium">Deductions</th>
              <th className="px-6 py-3 font-medium">Net Pay</th>
              <th className="px-6 py-3 font-medium">Status</th>
              <th className="px-6 py-3 font-medium">Finalised</th>
              <th className="px-6 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {payrolls.map((p) => (
              <tr key={p.id} className="hover:bg-gray-50">
                <td className="px-6 py-4">
                  <div className="font-medium text-gray-900">{p.user.name}</div>
                  <div className="text-xs text-gray-500">{p.user.designation}</div>
                </td>
                <td className="px-6 py-4">₹{p.baseSalary.toLocaleString()}</td>
                <td className="px-6 py-4">{p.paidDays} / {p.paidDays + p.unpaidDays}</td>
                <td className="px-6 py-4 text-red-600">₹{p.deductions.toLocaleString()}</td>
                <td className="px-6 py-4 font-semibold text-green-700">₹{p.netPay.toLocaleString()}</td>
                <td className="px-6 py-4">
                  <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[p.status]}`}>
                    {p.status}
                  </span>
                </td>
                <td className="px-6 py-4">
                  {p.isFinalised ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-green-700">
                      <Lock size={12} /> Yes
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-gray-500">
                      <Unlock size={12} /> No
                    </span>
                  )}
                </td>
                <td className="px-6 py-4 text-right">
                  <div className="flex items-center justify-end gap-2">
                    {p.status === 'DRAFT' && !p.isFinalised && (
                      <button onClick={() => handleApprove(p.id)} className="p-2 bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200" title="Approve">
                        <Check size={16} />
                      </button>
                    )}
                    {p.status === 'APPROVED' && !p.isFinalised && (
                      <>
                        <button onClick={() => handleFinalise(p.id)} className="p-2 bg-purple-100 text-purple-700 rounded-lg hover:bg-purple-200" title="Finalise">
                          <Lock size={16} />
                        </button>
                        <button onClick={() => handlePaid(p.id)} className="p-2 bg-green-100 text-green-700 rounded-lg hover:bg-green-200" title="Mark Paid">
                          <DollarSign size={16} />
                        </button>
                      </>
                    )}
                    {p.isFinalised && p.status !== 'PAID' && (
                      <button onClick={() => handleUnfinalise(p.id)} className="p-2 bg-orange-100 text-orange-700 rounded-lg hover:bg-orange-200" title="Unfinalise">
                        <Unlock size={16} />
                      </button>
                    )}
                    {p.status === 'PAID' && (
                      <button onClick={() => openPayments(p)} className="p-2 bg-indigo-100 text-indigo-700 rounded-lg hover:bg-indigo-200" title="Payment History">
                        <History size={16} />
                      </button>
                    )}
                    <button onClick={() => downloadPayslip(p.id)} className="p-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200" title="Download Payslip">
                      <Download size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {payrolls.length === 0 && (
              <tr>
                <td colSpan={8} className="px-6 py-8 text-center text-gray-500">No payroll records. Click Generate to create.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Payment History Modal */}
      {paymentsModalOpen && selectedPayroll && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg">
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <CreditCard size={20} />
                Payment History - {selectedPayroll.user.name}
              </h2>
              <button onClick={() => setPaymentsModalOpen(false)}><X size={20} /></button>
            </div>
            <div className="p-6 space-y-4">
              {payments.length === 0 ? (
                <p className="text-gray-500 text-center py-4">No payment records found.</p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {payments.map((payment, idx) => (
                    <div key={idx} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div>
                        <p className="font-medium text-sm">₹{payment.amount?.toLocaleString()}</p>
                        <p className="text-xs text-gray-500">{payment.method?.replace('_', ' ')}</p>
                        {payment.transactionId && <p className="text-xs text-gray-400">Ref: {payment.transactionId}</p>}
                      </div>
                      <span className="text-xs text-gray-500">
                        {payment.paidAt ? new Date(payment.paidAt).toLocaleDateString('en-IN') : '-'}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {selectedPayroll.status === 'PAID' && (
                <div className="border-t pt-4 space-y-3">
                  <h3 className="font-medium text-sm">Record New Payment</h3>
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="number"
                      placeholder="Amount"
                      value={paymentForm.amount}
                      onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                      className="px-3 py-2 border rounded-lg text-sm"
                    />
                    <select
                      value={paymentForm.method}
                      onChange={(e) => setPaymentForm({ ...paymentForm, method: e.target.value })}
                      className="px-3 py-2 border rounded-lg text-sm"
                    >
                      <option value="BANK_TRANSFER">Bank Transfer</option>
                      <option value="CASH">Cash</option>
                      <option value="CHEQUE">Cheque</option>
                      <option value="UPI">UPI</option>
                    </select>
                  </div>
                  <input
                    type="text"
                    placeholder="Transaction ID (optional)"
                    value={paymentForm.transactionId}
                    onChange={(e) => setPaymentForm({ ...paymentForm, transactionId: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                  <input
                    type="text"
                    placeholder="Notes (optional)"
                    value={paymentForm.notes}
                    onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                  <button
                    onClick={recordPayment}
                    className="w-full flex items-center justify-center gap-2 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 text-sm"
                  >
                    <Plus size={16} />
                    Record Payment
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
