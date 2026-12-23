import { useEffect, useState } from 'react';
import BrandMark from '../brand/BrandMark';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LogOut,
  LayoutDashboard,
  Settings,
  CreditCard,
  Shield,
  Menu,
  X,
  MessageSquare,
  Building2,
} from 'lucide-react';
import { isPaid } from '../../lib/plan';
import { useAuthStore } from '../../stores/authStore';
import { authApi } from '../../api/auth';
import Badge from '../ui/Badge';

export default function Navbar() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  // The logged-in app sits on the lobby's felt board.
  useEffect(() => {
    document.body.classList.add('app-felt');
    return () => document.body.classList.remove('app-felt');
  }, []);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {
      // Ignore errors
    }
    logout();
    navigate('/login');
  };

  const navLinks = user
    ? [
        { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
        { to: '/leads', icon: MessageSquare, label: 'Leads' },
        { to: '/company', icon: Building2, label: 'Company' },
        { to: '/billing', icon: CreditCard, label: 'Billing' },
        { to: '/settings', icon: Settings, label: 'Settings' },
        ...(user.role === 'admin' ? [{ to: '/admin', icon: Shield, label: 'Admin' }] : []),
      ]
    : [];

  return (
    <nav className="app-nav sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <Link to="/" className="flex items-center" aria-label="Cardova home">
            <BrandMark />
          </Link>

          {/* Desktop Nav */}
          <div className="hidden md:flex items-center gap-1">
            {user ? (
              <>
                {isPaid(user) && <Badge variant="pro">{user.plan.name}</Badge>}
                {navLinks.map((link) => (
                  <Link
                    key={link.to}
                    to={link.to}
                    aria-current={pathname.startsWith(link.to) ? 'page' : undefined}
                    className={`flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors ${
                      pathname.startsWith(link.to)
                        ? 'is-active'
                        : 'text-zinc-300 hover:text-zinc-100 hover:bg-zinc-800'
                    }`}
                  >
                    <link.icon className="w-4 h-4" />
                    {link.label}
                  </Link>
                ))}
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-2 px-3 py-2 text-sm text-zinc-400 hover:text-zinc-100 rounded-lg hover:bg-zinc-800 transition-colors ml-1"
                >
                  <LogOut className="w-4 h-4" />
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 text-sm text-zinc-300 hover:text-zinc-100 transition-colors"
                >
                  Log in
                </Link>
                <Link to="/register" className="btn-primary text-sm">
                  Get your card
                </Link>
              </>
            )}
          </div>

          {/* Mobile Menu Button */}
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="md:hidden p-2 text-zinc-400 hover:text-zinc-100 rounded-lg hover:bg-zinc-800 transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Menu */}
        {mobileOpen && (
          <div className="md:hidden py-3 border-t border-zinc-800">
            {user ? (
              <div className="space-y-1">
                {isPaid(user) && (
                  <div className="px-3 py-2">
                    <Badge variant="pro">{user.plan.name}</Badge>
                  </div>
                )}
                {navLinks.map((link) => (
                  <Link
                    key={link.to}
                    to={link.to}
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-3 px-3 py-2.5 text-sm text-zinc-300 hover:text-zinc-100 rounded-lg hover:bg-zinc-800 transition-colors"
                  >
                    <link.icon className="w-4 h-4" />
                    {link.label}
                  </Link>
                ))}
                <button
                  onClick={() => {
                    handleLogout();
                    setMobileOpen(false);
                  }}
                  className="flex items-center gap-3 px-3 py-2.5 text-sm text-zinc-400 hover:text-zinc-100 rounded-lg hover:bg-zinc-800 transition-colors w-full"
                >
                  <LogOut className="w-4 h-4" />
                  Logout
                </button>
              </div>
            ) : (
              <div className="space-y-1">
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="block px-3 py-2.5 text-sm text-zinc-300 hover:text-zinc-100 rounded-lg hover:bg-zinc-800 transition-colors"
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="btn-primary text-sm block text-center"
                >
                  Get your card
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </nav>
  );
}
