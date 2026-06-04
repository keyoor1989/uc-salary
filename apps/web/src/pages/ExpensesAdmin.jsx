import { useEffect, useState } from 'react';
import { Check, X, ExternalLink } from 'lucide-react';
import api from '../api/client';

const STATUS_COLORS = {
  PENDING: 'bg-yellow-100 text-yellow-700',
  APPROVED: 'bg-green-100 text-green-700',
  REJECTED: 'bg-red-100 text-red-700',
  REIMBURSED: 'bg-blue-100 text-blue-700',
};

export default function ExpensesAdmin() {
  const [expenses, setExpenses] = useState([]);
  const [filter, setFilter] = useState('PENDING');

  const fetchExpenses = async () => {
    try {
      // We'll use a general endpoint; for now fetching all and filtering client-side
      const res = await api.get('/users');
      // Expenses endpoint doesn't exist yet in our API, so we'll show a placeholder
      setExpenses([]);
    } catch (e) {
      console.error('Failed to fetch expenses');
    }
  };

  useEffect(() => {
    fetchExpenses();
  }, [filter]);

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Expenses & Reimbursements</h1>

      <div className="flex gap-2 mb-6">
        {['PENDING', 'APPROVED', 'REJECTED', 'REIMBURSED'].map((f) => (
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

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-12 text-center">
        <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <ExternalLink size={24} className="text-gray-400" />
        </div>
        <h3 className="text-lg font-medium text-gray-900 mb-2">Expense Management</h3>
        <p className="text-gray-500 max-w-md mx-auto">
          This module is ready for implementation. Employees can submit expense claims with receipts,
          and admins can approve/reject them here. The database schema already supports this feature.
        </p>
        <div className="mt-6 inline-flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-700 rounded-lg text-sm font-medium">
          <Check size={16} />
          Database schema ready — API endpoints can be added on demand
        </div>
      </div>
    </div>
  );
}
