import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard,
  Users,
  ClipboardList,
  CalendarDays,
  Wallet,
  Clock,
  Receipt,
  LogOut,
  Menu,
  X,
  TrendingUp,
  MapPin,
  QrCode,
  FileText,
  Bell,
  HelpCircle,
  Settings,
  Shield,
  Coffee,
  Edit3,
  Calendar,
  Timer,
} from 'lucide-react';
import { useState } from 'react';

const navItems = [
  { path: '/', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/employees', label: 'Employees', icon: Users },
  { path: '/attendance', label: 'Attendance', icon: ClipboardList },
  { path: '/leaves', label: 'Leaves', icon: CalendarDays },
  { path: '/shifts', label: 'Shifts', icon: Clock },
  { path: '/branches', label: 'Branches', icon: MapPin },
  { path: '/qr-kiosk', label: 'QR Kiosk', icon: QrCode },
  { path: '/payroll', label: 'Payroll', icon: Wallet },
  { path: '/advances', label: 'Advances', icon: TrendingUp },
  { path: '/expenses', label: 'Expenses', icon: Receipt },
  { path: '/reports', label: 'Reports', icon: FileText },
  { path: '/attendance-policy', label: 'Attendance Policy', icon: Shield },
  { path: '/breaks', label: 'Breaks', icon: Coffee },
  { path: '/corrections', label: 'Corrections', icon: Edit3 },
  { path: '/roster', label: 'Roster', icon: Calendar },
  { path: '/overtime', label: 'Overtime', icon: Timer },
];

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="flex h-screen bg-[#f4f6f8] text-gray-950">
      {/* Sidebar Desktop */}
      <aside className="hidden md:flex w-56 flex-col bg-[#eef4fb] border-r border-gray-200">
        <div className="h-[88px] px-5 flex items-center gap-3 border-b border-gray-200 bg-white">
          <div className="w-9 h-9 rounded-full bg-white border border-gray-200 flex items-center justify-center text-sm font-bold text-blue-700">
            SB
          </div>
          <div className="min-w-0">
            <h1 className="text-sm font-semibold truncate">SalaryBox</h1>
            <p className="text-xs text-gray-500 truncate">{user?.org?.name || 'Admin'}</p>
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto p-2 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-3 px-4 py-3 rounded-md text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#d8ebff] text-gray-950'
                    : 'text-gray-700 hover:bg-white hover:text-gray-950'
                }`}
              >
                <Icon size={18} />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="p-4 border-t border-gray-200">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center text-sm font-bold">
              {user?.name?.charAt(0)?.toUpperCase() || 'A'}
            </div>
            <div className="overflow-hidden">
              <p className="text-sm font-medium text-gray-900 truncate">{user?.name}</p>
              <p className="text-xs text-gray-500 truncate">{user?.role}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center gap-2 text-sm text-red-600 hover:text-red-700 font-medium"
          >
            <LogOut size={16} />
            Logout
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-gray-200 px-4 md:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button className="md:hidden" onClick={() => setMobileOpen(!mobileOpen)}>
              {mobileOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
            <div className="hidden md:block text-sm font-semibold">{user?.org?.name || 'SalaryBox Admin'}</div>
            <div className="hidden md:block h-5 w-px bg-gray-300" />
            <div className="hidden md:block text-sm text-gray-600">Company Code: <span className="font-medium text-gray-900">LOCAL</span></div>
            <h1 className="md:hidden text-lg font-bold text-blue-600">SalaryBox</h1>
          </div>
          <div className="flex items-center gap-4 text-sm text-gray-700">
            <Link to="/leaves" className="hidden lg:flex items-center gap-1 hover:text-gray-950">
              <ClipboardList size={16} />
              Pending Requests
            </Link>
            <button className="hidden sm:inline-flex items-center gap-1 hover:text-gray-950">
              <Settings size={16} />
              Settings
            </button>
            <button className="hidden sm:inline-flex items-center gap-1 hover:text-gray-950">
              <HelpCircle size={16} />
              Help
            </button>
            <Bell size={17} />
            <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center text-xs font-bold">
              {user?.name?.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase() || 'A'}
            </div>
          </div>
        </header>

        {/* Mobile Menu */}
        {mobileOpen && (
          <div className="md:hidden bg-white border-b border-gray-200 p-4 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium ${
                    active ? 'bg-blue-50 text-blue-700' : 'text-gray-600'
                  }`}
                >
                  <Icon size={18} />
                  {item.label}
                </Link>
              );
            })}
            <button
              onClick={handleLogout}
              className="flex items-center gap-3 px-4 py-2.5 text-sm text-red-600 font-medium w-full"
            >
              <LogOut size={18} />
              Logout
            </button>
          </div>
        )}

        <main className="flex-1 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
