import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Employees from './pages/Employees';
import AttendanceAdmin from './pages/AttendanceAdmin';
import LeavesAdmin from './pages/LeavesAdmin';
import ShiftsAdmin from './pages/ShiftsAdmin';
import PayrollAdmin from './pages/PayrollAdmin';
import AdvancesAdmin from './pages/AdvancesAdmin';
import ExpensesAdmin from './pages/ExpensesAdmin';
import BranchesAdmin from './pages/BranchesAdmin';
import QrKioskAdmin from './pages/QrKioskAdmin';
import Reports from './pages/Reports';
import AttendancePolicy from './pages/AttendancePolicy';
import BreaksAdmin from './pages/BreaksAdmin';
import CorrectionsAdmin from './pages/CorrectionsAdmin';
import RosterAdmin from './pages/RosterAdmin';
import OvertimeAdmin from './pages/OvertimeAdmin';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="flex items-center justify-center h-screen">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'EMPLOYEE') return <Navigate to="/login" replace />;
  return <Layout>{children}</Layout>;
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/employees" element={<ProtectedRoute><Employees /></ProtectedRoute>} />
          <Route path="/attendance" element={<ProtectedRoute><AttendanceAdmin /></ProtectedRoute>} />
          <Route path="/leaves" element={<ProtectedRoute><LeavesAdmin /></ProtectedRoute>} />
          <Route path="/shifts" element={<ProtectedRoute><ShiftsAdmin /></ProtectedRoute>} />
          <Route path="/payroll" element={<ProtectedRoute><PayrollAdmin /></ProtectedRoute>} />
          <Route path="/advances" element={<ProtectedRoute><AdvancesAdmin /></ProtectedRoute>} />
          <Route path="/expenses" element={<ProtectedRoute><ExpensesAdmin /></ProtectedRoute>} />
          <Route path="/reports" element={<ProtectedRoute><Reports /></ProtectedRoute>} />
          <Route path="/branches" element={<ProtectedRoute><BranchesAdmin /></ProtectedRoute>} />
          <Route path="/qr-kiosk" element={<ProtectedRoute><QrKioskAdmin /></ProtectedRoute>} />
          <Route path="/attendance-policy" element={<ProtectedRoute><AttendancePolicy /></ProtectedRoute>} />
          <Route path="/breaks" element={<ProtectedRoute><BreaksAdmin /></ProtectedRoute>} />
          <Route path="/corrections" element={<ProtectedRoute><CorrectionsAdmin /></ProtectedRoute>} />
          <Route path="/roster" element={<ProtectedRoute><RosterAdmin /></ProtectedRoute>} />
          <Route path="/overtime" element={<ProtectedRoute><OvertimeAdmin /></ProtectedRoute>} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
