import { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { DollarSign, FileText, Home, LogOut, Menu, Navigation, Package, ShieldCheck, User, Users, X } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { signOut } from '../lib/auth';
import Logo from './Logo';

const Layout = () => {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  const getNavLinks = () => {
    switch (user?.role) {
      case 'customer':
        return [
          { to: '/customer', icon: Home, label: 'Dashboard', exact: true },
          { to: '/customer/create-errand', icon: Package, label: 'Create Errand' },
          { to: '/customer/my-errands', icon: FileText, label: 'My Errands' },
          { to: '/customer/profile', icon: User, label: 'Profile' },
        ];
      case 'worker':
        return [
          { to: '/worker', icon: Home, label: 'Dashboard', exact: true },
          { to: '/worker/requests', icon: Package, label: 'Requests' },
          { to: '/worker/active-errand', icon: Navigation, label: 'Active Errand' },
          { to: '/worker/earnings', icon: DollarSign, label: 'Earnings' },
          { to: '/worker/profile', icon: User, label: 'Profile' },
        ];
      case 'admin':
        return [
          { to: '/admin', icon: Home, label: 'Dashboard', exact: true },
          { to: '/admin/verify-workers', icon: ShieldCheck, label: 'Verify Runners' },
          { to: '/admin/users', icon: Users, label: 'Users' },
          { to: '/admin/errands', icon: Package, label: 'Errands' },
          { to: '/admin/payments', icon: DollarSign, label: 'Payments' },
        ];
      default:
        return [];
    }
  };

  const navLinks = getNavLinks();
  const isLinkActive = (to: string, exact?: boolean) => exact
    ? location.pathname === to
    : location.pathname === to || location.pathname.startsWith(`${to}/`);
  const initials = user?.full_name?.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase() || 'EH';

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-hidden">
      <div className="pointer-events-none fixed -left-40 top-40 -z-10 h-96 w-96 rounded-full bg-primary-200/30 blur-3xl" />
      <div className="pointer-events-none fixed -right-40 bottom-0 -z-10 h-96 w-96 rounded-full bg-coral-400/10 blur-3xl" />

      <header className="glass-nav sticky top-0 z-50">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <div className="flex h-[76px] items-center justify-between gap-5">
            <div className="flex shrink-0 items-center gap-3">
              <Logo to={user ? `/${user.role}` : '/login'} />
              <span className="hidden rounded-full border border-primary-100 bg-primary-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-primary-700 sm:inline-block">
                {user?.role}
              </span>
            </div>

            <nav className="hidden items-center gap-1 lg:flex" aria-label="Main navigation">
              {navLinks.map((link) => {
                const active = isLinkActive(link.to, link.exact);
                return (
                  <Link
                    key={link.to}
                    to={link.to}
                    className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-[13px] font-semibold transition-all ${active ? 'bg-primary-700 text-white shadow-md' : 'text-slate-600 hover:bg-white/80 hover:text-primary-800'}`}
                  >
                    <link.icon className="h-4 w-4" />
                    <span>{link.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="flex items-center gap-2">
              <div className="hidden items-center gap-3 lg:flex">
                <div className="hidden text-right xl:block">
                  <p className="max-w-40 truncate text-xs font-bold text-primary-950">{user?.full_name}</p>
                  <p className="max-w-40 truncate text-[11px] text-slate-500">{user?.email}</p>
                </div>
                <span className="grid h-10 w-10 place-items-center rounded-full border border-primary-100 bg-primary-50 text-xs font-extrabold text-primary-700">{initials}</span>
                <button onClick={handleLogout} className="rounded-xl p-2.5 text-slate-500 transition hover:bg-red-50 hover:text-red-600" title="Sign out" aria-label="Sign out">
                  <LogOut className="h-[18px] w-[18px]" />
                </button>
              </div>
              <button onClick={() => setMobileMenuOpen((open) => !open)} className="rounded-xl border border-white/80 bg-white/70 p-2.5 text-primary-900 shadow-sm lg:hidden" aria-label="Toggle navigation" aria-expanded={mobileMenuOpen}>
                {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-white/80 bg-white/85 backdrop-blur-2xl lg:hidden">
            <div className="mx-auto max-w-[1440px] space-y-1 px-4 py-4 sm:px-6">
              {navLinks.map((link) => {
                const active = isLinkActive(link.to, link.exact);
                return (
                  <Link key={link.to} to={link.to} onClick={() => setMobileMenuOpen(false)} className={`flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-semibold ${active ? 'bg-primary-700 text-white' : 'text-slate-600 hover:bg-primary-50'}`}>
                    <link.icon className="h-5 w-5" />
                    <span>{link.label}</span>
                  </Link>
                );
              })}
              <div className="mt-3 flex items-center justify-between gap-4 border-t border-slate-200/80 pt-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary-100 text-xs font-extrabold text-primary-700">{initials}</span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-primary-950">{user?.full_name}</p>
                    <p className="truncate text-xs text-slate-500">{user?.email}</p>
                  </div>
                </div>
                <button onClick={handleLogout} className="rounded-xl p-2.5 text-red-600 hover:bg-red-50" aria-label="Sign out"><LogOut className="h-5 w-5" /></button>
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <Outlet />
      </main>

      <footer className="mt-auto border-t border-white/70 bg-white/30">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <p>© 2026 ErrandHub. All rights reserved.</p>
          <p>Everyday help, handled with care.</p>
        </div>
      </footer>
    </div>
  );
};

export default Layout;
