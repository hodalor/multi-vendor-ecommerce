import { useEffect, useState } from 'react';
import { api, uploadFiles } from '../../lib/api';
import { formatPrice, FALLBACK_IMG } from '../../lib/format';
import { useCategories } from '../../lib/useCategories';

const empty = { name: '', price: '', stock: '', description: '', category: '', brand: '', condition: 'new', images: [] };

export default function SellerProducts() {
  const categories = useCategories();
  const [data, setData] = useState(null);
  const [form, setForm] = useState(empty);
  const [newCat, setNewCat] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const load = () => api('/vendor/products', { params: { limit: 50 } }).then(setData);
  useEffect(() => { load(); }, []);

  const upload = async (files) => {
    const urls = await uploadFiles(files, 'products');
    setForm((f) => ({ ...f, images: [...f.images, ...urls] }));
  };

  const create = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    try {
      const d = await api('/vendor/products', {
        method: 'POST',
        body: {
          ...form,
          price: Number(form.price),
          stock: Number(form.stock) || 0,
        },
      });
      setMsg(d.message || 'Saved');
      setForm(empty);
      load();
    } catch (err) {
      setMsg(err.message);
    } finally {
      setBusy(false);
    }
  };

  const proposeCategory = async () => {
    if (!newCat.trim()) return;
    try {
      const d = await api('/categories/propose', { method: 'POST', body: { name: newCat.trim() } });
      setMsg(d.message || 'Category submitted');
      setNewCat('');
      if (d.existed && d.category?.status === 'approved') setForm((f) => ({ ...f, category: d.category._id }));
    } catch (e) {
      setMsg(e.message);
    }
  };

  return (
    <div>
      <h1>Products</h1>
      {msg && <div className="alert">{msg}</div>}

      <form className="card sell-form" onSubmit={create}>
        <h3>List a product</h3>
        <div className="form-row">
          <label>Name<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label>Brand<input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} /></label>
          <label>Price (GH₵)<input required type="number" min={0} step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></label>
          <label>Stock<input type="number" min={0} value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} /></label>
        </div>
        <div className="form-row">
          <label>Category
            <select required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              <option value="">Select…</option>
              {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
          </label>
          <label>Condition
            <select value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value })}>
              <option value="new">New</option>
              <option value="refurbished">Refurbished</option>
              <option value="used">Used</option>
            </select>
          </label>
        </div>
        <label>Description<textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
        <label className="btn btn-outline btn-sm" style={{ width: 'fit-content' }}>
          Upload images
          <input hidden type="file" accept="image/*" multiple onChange={(e) => upload(e.target.files)} />
        </label>
        <div className="thumb-row">
          {form.images.map((u) => <img key={u} src={u} alt="" />)}
        </div>
        <div className="form-row">
          <label>Can't find category?<input placeholder="Propose new category" value={newCat} onChange={(e) => setNewCat(e.target.value)} /></label>
          <button type="button" className="btn btn-outline" onClick={proposeCategory}>Send for approval</button>
        </div>
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Submit product'}</button>
      </form>

      <div className="table-like">
        {(data?.products || []).map((p) => (
          <div key={p._id} className={`card product-row ${p.isBoosted ? 'pcard-boosted' : ''}`}>
            <img src={p.images?.[0] || FALLBACK_IMG} alt="" />
            <div>
              <strong>{p.name}</strong>
              <span className="muted small">{p.status}{p.isBoosted ? ' · Boosted' : ''}</span>
            </div>
            <strong>{formatPrice(p.price)}</strong>
            <span>Stock {p.stock}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
