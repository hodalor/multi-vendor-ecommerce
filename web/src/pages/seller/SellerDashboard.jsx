import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api';
import { formatPrice } from '../../lib/format';

export default function SellerDashboard() {
  const [data, setData] = useState(null);

  useEffect(() => {
    api('/vendor/dashboard', { params: { days: 30 } }).then(setData).catch(() => setData(null));
  }, []);

  if (!data) return <div className="skeleton block" />;

  const s = data.summary;
  const a = data.analytics || {};

  return (
    <div>
      <h1>{data.vendor.shopName}</h1>
      <p className="muted">Badge: {data.vendor.badge} · Status: {data.vendor.status}</p>
      <div className="seller-stats">
        <div className="card"><span>Pending orders</span><strong>{s.pendingOrders}</strong></div>
        <div className="card"><span>In progress</span><strong>{s.processingOrders}</strong></div>
        <div className="card"><span>Completed</span><strong>{s.completedOrders || 0}</strong></div>
        <div className="card"><span>Products</span><strong>{s.products}</strong></div>
        <div className="card"><span>Escrow pending</span><strong>{formatPrice(s.pendingBalance)}</strong></div>
        <div className="card"><span>Available</span><strong>{formatPrice(s.availableBalance)}</strong></div>
      </div>

      <div className="seller-stats" style={{ marginTop: 12 }}>
        <div className="card"><span>GMV ({a.days || 30}d)</span><strong>{formatPrice(a.gmv || 0)}</strong></div>
        <div className="card"><span>Orders ({a.days || 30}d)</span><strong>{a.orders || 0}</strong></div>
      </div>

      {(a.topProducts || []).length > 0 && (
        <>
          <h3>Top products</h3>
          <div className="order-list">
            {a.topProducts.map((p) => (
              <div key={String(p._id)} className="order-row card">
                <strong>{p.name}</strong>
                <span className="muted">{p.units} sold</span>
                <strong>{formatPrice(p.revenue)}</strong>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="seller-quick">
        <Link className="btn btn-primary" to="/seller/products">Add product</Link>
        <Link className="btn btn-outline" to="/seller/boosts">Boost a listing</Link>
        <Link className="btn btn-outline" to="/seller/finance">Withdraw</Link>
      </div>
      <h3>Recent orders</h3>
      <div className="order-list">
        {(data.recentOrders || []).map((o) => (
          <Link key={o._id} to="/seller/orders" className="order-row card">
            <strong>{o.orderNumber}</strong>
            <span className={`status status-${o.status}`}>{o.status}</span>
            <strong>{formatPrice(o.total)}</strong>
          </Link>
        ))}
      </div>
    </div>
  );
}
