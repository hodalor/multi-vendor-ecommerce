import { useEffect, useState } from 'react';
import { Package, FolderTree } from 'lucide-react';
import { api, formatDate, formatPrice, FALLBACK_IMG } from '../lib/api';
import { PageHeader, Empty, Pagination } from '../components/ui';

export default function Moderation() {
  const [tab, setTab] = useState('products');
  const [products, setProducts] = useState(null);
  const [categories, setCategories] = useState(null);
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState(null);

  const loadProducts = () =>
    api('/admin/products/pending/list', { params: { page, limit: 20 } }).then(setProducts);
  const loadCategories = () =>
    api('/admin/categories/pending/list', { params: { page, limit: 20 } }).then(setCategories);

  useEffect(() => {
    setNotice(null);
    if (tab === 'products') loadProducts().catch((e) => setNotice(e.message));
    else loadCategories().catch((e) => setNotice(e.message));
  }, [tab, page]);

  const reviewProduct = async (id, decision) => {
    const rejectionReason = decision === 'reject' ? prompt('Rejection reason') || 'Does not meet guidelines' : undefined;
    await api(`/admin/products/${id}/review`, { method: 'POST', body: { decision, rejectionReason } });
    loadProducts();
  };

  const reviewCategory = async (id, decision) => {
    const rejectionReason = decision === 'reject' ? prompt('Rejection reason') || 'Not suitable' : undefined;
    await api(`/admin/categories/${id}/review`, { method: 'POST', body: { decision, rejectionReason } });
    loadCategories();
  };

  return (
    <>
      <PageHeader title="Moderation" subtitle="Approve products and proposed categories before they go public." />
      <div className="tabs-bar">
        <button className={tab === 'products' ? 'active' : ''} onClick={() => { setTab('products'); setPage(1); }}>
          <Package size={16} /> Products
        </button>
        <button className={tab === 'categories' ? 'active' : ''} onClick={() => { setTab('categories'); setPage(1); }}>
          <FolderTree size={16} /> Categories
        </button>
      </div>
      {notice && <div className="alert">{notice}</div>}

      {tab === 'products' && (
        <section className="panel flush">
          {!products ? (
            <div className="skeleton tall" />
          ) : products.products.length === 0 ? (
            <Empty icon={Package} title="No products pending" />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr><th>Product</th><th>Vendor</th><th>Price</th><th>Submitted</th><th /></tr>
                </thead>
                <tbody>
                  {products.products.map((p) => (
                    <tr key={p._id}>
                      <td>
                        <div className="product-cell">
                          <img src={p.images?.[0] || FALLBACK_IMG} alt="" className="thumb" />
                          <div><strong>{p.name}</strong><span>{p.category?.name}</span></div>
                        </div>
                      </td>
                      <td>{p.vendor?.shopName || '—'}<span className="sub">{p.vendor?.email}</span></td>
                      <td>{formatPrice(p.price)}</td>
                      <td className="muted">{formatDate(p.createdAt, true)}</td>
                      <td className="right">
                        <button className="btn btn-sm btn-primary" onClick={() => reviewProduct(p._id, 'approve')}>Approve</button>{' '}
                        <button className="btn btn-sm btn-outline" onClick={() => reviewProduct(p._id, 'reject')}>Reject</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {products && <Pagination page={products.page} pages={products.pages} onChange={setPage} />}
        </section>
      )}

      {tab === 'categories' && (
        <section className="panel flush">
          {!categories ? (
            <div className="skeleton tall" />
          ) : categories.categories.length === 0 ? (
            <Empty icon={FolderTree} title="No category proposals" />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr><th>Name</th><th>Proposed by</th><th>Date</th><th /></tr>
                </thead>
                <tbody>
                  {categories.categories.map((c) => (
                    <tr key={c._id}>
                      <td><strong>{c.name}</strong><span className="sub">{c.description}</span></td>
                      <td>{c.proposedBy?.name || '—'}<span className="sub">{c.proposedBy?.email}</span></td>
                      <td className="muted">{formatDate(c.createdAt)}</td>
                      <td className="right">
                        <button className="btn btn-sm btn-primary" onClick={() => reviewCategory(c._id, 'approve')}>Approve</button>{' '}
                        <button className="btn btn-sm btn-outline" onClick={() => reviewCategory(c._id, 'reject')}>Reject</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {categories && <Pagination page={categories.page} pages={categories.pages} onChange={setPage} />}
        </section>
      )}
    </>
  );
}
