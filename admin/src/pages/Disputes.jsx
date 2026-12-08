import { useEffect, useState } from 'react';
import { Scale } from 'lucide-react';
import { api, formatDate, formatPrice } from '../lib/api';
import { PageHeader, Empty, Pagination, Status } from '../components/ui';

export default function Disputes() {
  const [status, setStatus] = useState('open');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);

  const load = () => api('/admin/disputes', { params: { status, page, limit: 20 } }).then(setData);
  useEffect(() => { load().catch(() => setData({ disputes: [], total: 0, page: 1, pages: 0 })); }, [status, page]);

  const resolve = async (d, decision) => {
    const resolution = prompt(`Resolution note for ${decision}`) || decision;
    await api(`/admin/disputes/${d._id}/resolve`, { method: 'POST', body: { decision, resolution } });
    load();
  };

  return (
    <>
      <PageHeader title="Disputes" subtitle="Resolve buyer/vendor conflicts before releasing or refunding escrow." />
      <div className="tabs-row">
        {['open', 'under_review', 'resolved_buyer', 'resolved_vendor', 'closed', ''].map((s) => (
          <button key={s || 'all'} className={status === s ? 'active' : ''} onClick={() => { setStatus(s); setPage(1); }}>
            {s || 'All'}
          </button>
        ))}
      </div>
      <section className="panel flush">
        {!data ? <div className="skeleton tall" /> : data.disputes.length === 0 ? (
          <Empty icon={Scale} title="No disputes" />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Order</th><th>Vendor</th><th>Opened by</th><th>Reason</th><th>Status</th><th>Date</th><th /></tr>
              </thead>
              <tbody>
                {data.disputes.map((d) => (
                  <tr key={d._id}>
                    <td>
                      <strong>{d.order?.orderNumber}</strong>
                      <span className="sub">{formatPrice(d.order?.total)}</span>
                    </td>
                    <td>{d.vendor?.shopName || '—'}</td>
                    <td>{d.openedBy?.name}<span className="sub">{d.openedBy?.email}</span></td>
                    <td>{d.reason}</td>
                    <td><Status value={d.status} /></td>
                    <td className="muted">{formatDate(d.createdAt, true)}</td>
                    <td className="right">
                      {['open', 'under_review'].includes(d.status) && (
                        <>
                          <button className="btn btn-sm btn-primary" onClick={() => resolve(d, 'resolved_buyer')}>Buyer</button>{' '}
                          <button className="btn btn-sm btn-outline" onClick={() => resolve(d, 'resolved_vendor')}>Vendor</button>{' '}
                          <button className="btn btn-sm" onClick={() => resolve(d, 'closed')}>Close</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && <Pagination page={data.page} pages={data.pages} onChange={setPage} />}
      </section>
    </>
  );
}
