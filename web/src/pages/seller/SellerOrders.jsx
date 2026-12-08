import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { formatDate, formatPrice, ORDER_STATUS_LABELS } from '../../lib/format';
import { useSettings } from '../../context/SettingsContext';

export default function SellerOrders() {
  const { settings } = useSettings();
  const [data, setData] = useState(null);
  const [active, setActive] = useState(null);
  const [messages, setMessages] = useState([]);
  const [chatBody, setChatBody] = useState('');
  const hubs = settings.marketplace?.hubs || [];
  const hubMode = settings.marketplace?.fulfillmentMode !== 'direct_to_vendor';

  const load = () => api('/vendor/orders', { params: { limit: 50 } }).then(setData);
  useEffect(() => { load(); }, []);

  const nextStatuses = hubMode
    ? ['confirmed', 'processing', 'ready_for_pickup']
    : ['confirmed', 'processing', 'shipped'];

  const update = async (id, status, hub) => {
    await api(`/vendor/orders/${id}`, {
      method: 'PATCH',
      body: { status, hub: hub || undefined },
    });
    load();
  };

  const openChat = async (o) => {
    setActive(o);
    const d = await api(`/orders/${o._id}/messages`);
    setMessages(d.messages || []);
  };

  const sendChat = async (e) => {
    e.preventDefault();
    if (!active || !chatBody.trim()) return;
    const d = await api(`/orders/${active._id}/messages`, { method: 'POST', body: { body: chatBody.trim() } });
    setMessages((m) => [...m, d.message]);
    setChatBody('');
  };

  return (
    <div>
      <h1>Orders</h1>
      <p className="muted small">
        {hubMode
          ? 'Hub mode: process, then mark ready for pickup and choose a drop-off hub. Customer phone is masked — use chat.'
          : 'Direct mode: customer contact is shared so you can arrange delivery/meet-up.'}
      </p>
      <div className="order-list">
        {(data?.orders || []).map((o) => (
          <div key={o._id} className="card order-row seller-order">
            <div>
              <strong>{o.orderNumber}</strong>
              <span className="muted small">{formatDate(o.createdAt)}{o.groupNumber ? ` · ${o.groupNumber}` : ''}</span>
              <div className="muted small">
                {o.shippingAddress?.fullName} · {o.shippingAddress?.phone}
                {o.hub?.name ? ` · Hub: ${o.hub.name}` : ''}
              </div>
            </div>
            <span className={`status status-${o.status}`}>{ORDER_STATUS_LABELS[o.status] || o.status}</span>
            <strong>{formatPrice(o.total)}</strong>
            <div className="seller-order-actions">
              <select
                value=""
                onChange={(e) => {
                  const status = e.target.value;
                  if (!status) return;
                  if (status === 'ready_for_pickup' && hubs.length) {
                    const name = prompt(`Hub name (${hubs.map((h) => h.name).join(' / ')})`, hubs[0].name);
                    const hub = hubs.find((h) => h.name === name) || hubs[0];
                    update(o._id, status, hub);
                  } else {
                    update(o._id, status);
                  }
                }}
              >
                <option value="">Update status…</option>
                {nextStatuses.map((s) => <option key={s} value={s}>{ORDER_STATUS_LABELS[s] || s}</option>)}
              </select>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => openChat(o)}>Chat</button>
            </div>
          </div>
        ))}
        {data && data.orders.length === 0 && <p className="muted">No orders yet.</p>}
      </div>

      {active && (
        <div className="card" style={{ marginTop: 20 }}>
          <h3>Chat · {active.orderNumber}</h3>
          <div className="chat-thread">
            {messages.map((m) => (
              <div key={m._id} className={`chat-bubble role-${m.senderRole}`}>
                <strong>{m.sender?.name || m.senderRole}</strong>
                <p>{m.body}</p>
              </div>
            ))}
          </div>
          <form className="chat-compose" onSubmit={sendChat}>
            <input value={chatBody} onChange={(e) => setChatBody(e.target.value)} placeholder="Reply to buyer…" />
            <button className="btn btn-primary" type="submit">Send</button>
          </form>
          <button className="btn btn-outline btn-sm" style={{ marginTop: 8 }} onClick={() => setActive(null)}>Close</button>
        </div>
      )}
    </div>
  );
}
