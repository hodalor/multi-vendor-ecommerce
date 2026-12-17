import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Package, FolderTree, ShoppingCart, Users, Wallet, LogOut, Menu, ExternalLink, Gift, Settings,
  Store, ShieldCheck, Rocket, Banknote,   Scale, UserCog, RotateCcw, Headset,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { NAV_PERMISSIONS, STAFF_ROLE_LABELS, canAny } from '../lib/permissions';

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/orders', label: 'Orders', icon: ShoppingCart },
  { to: '/vendors', label: 'Vendors', icon: Store },
  { to: '/moderation', label: 'Moderation', icon: ShieldCheck },
  { to: '/disputes', label: 'Disputes', icon: Scale },
  { to: '/returns', label: 'Returns', icon: RotateCcw },
  { to: '/support', label: 'Support', icon: Headset },
  { to: '/products', label: 'Products', icon: Package },
  { to: '/categories', label: 'Categories', icon: FolderTree },
  { to: '/boosts', label: 'Boosts', icon: Rocket },
  { to: '/payouts', label: 'Payouts', icon: Banknote },
  { to: '/promotions', label: 'Promotions', icon: Gift },
  { to: '/customers', label: 'Customers', icon: Users },
  { to: '/finance', label: 'Finance', icon: Wallet },
  { to: '/users', label: 'Staff users', icon: UserCog },
];
const CONFIG_NAV = [{ to: '/settings', label: 'Settings', icon: Settings }];

export default function Layout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  const visible = (to) => canAny(user, NAV_PERMISSIONS[to] || []);
  const storeNav = NAV.filter((n) => visible(n.to));
  const configNav = CONFIG_NAV.filter((n) => visible(n.to));
  const current = [...storeNav, ...configNav].find((n) => (n.end ? pathname === n.to : pathname.startsWith(n.to)));

  return (
    <div className="shell">
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <img src="/logo.png" alt="NOVABUY" />
          <div>
            <strong>NOVABUY</strong>
            <span>{STAFF_ROLE_LABELS[user.staffRole] || 'Admin console'}</span>
          </div>
        </div>
        <nav className="sidebar-nav">
          <p className="nav-label">Store</p>
          {storeNav.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className="nav-link" onClick={() => setOpen(false)}>
              <Icon size={19} strokeWidth={1.8} />
              {label}
            </NavLink>
          ))}
          {configNav.length > 0 && (
            <>
              <p className="nav-label">Configure</p>
              {configNav.map(({ to, label, icon: Icon }) => (
                <NavLink key={to} to={to} className="nav-link" onClick={() => setOpen(false)}>
                  <Icon size={19} strokeWidth={1.8} />
                  {label}
                </NavLink>
              ))}
            </>
          )}
        </nav>
        <a className="nav-link storefront" href="http://localhost:5173" target="_blank" rel="noreferrer">
          <ExternalLink size={18} /> View storefront
        </a>
        <div className="sidebar-user">
          <div className="avatar">{user.name[0]}</div>
          <div>
            <strong>{user.name}</strong>
            <span>{user.email}</span>
          </div>
          <button className="icon-btn" onClick={logout} title="Sign out"><LogOut size={18} /></button>
        </div>
      </aside>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}

      <div className="content">
        <header className="topbar">
          <button className="icon-btn mobile-only" onClick={() => setOpen(true)}><Menu size={20} /></button>
          <span className="topbar-title">{current?.label || 'NOVABUY'}</span>
          <span className="topbar-date">{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
        </header>
        <main className="page">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
