import { NavLink, Navigate, Outlet } from 'react-router-dom';
import { LayoutDashboard, Package, ShoppingCart, Wallet, Rocket, Store } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const NAV = [
  { to: '/seller', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/seller/products', label: 'Products', icon: Package },
  { to: '/seller/orders', label: 'Orders', icon: ShoppingCart },
  { to: '/seller/finance', label: 'Finance', icon: Wallet },
  { to: '/seller/boosts', label: 'Boosts', icon: Rocket },
  { to: '/seller/profile', label: 'Shop profile', icon: Store },
];

export default function SellerLayout() {
  const { user, ready } = useAuth();
  if (!ready) return <div className="page-loader" />;
  if (!user) return <Navigate to="/login" replace state={{ from: '/seller' }} />;
  if (user.role !== 'vendor' && user.vendorProfile?.status !== 'approved') {
    return <Navigate to="/sell" replace />;
  }

  return (
    <div className="container seller-shell">
      <aside className="seller-nav card">
        <strong>Seller hub</strong>
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className="seller-nav-link">
            <Icon size={17} /> {label}
          </NavLink>
        ))}
      </aside>
      <div className="seller-main">
        <Outlet />
      </div>
    </div>
  );
}
