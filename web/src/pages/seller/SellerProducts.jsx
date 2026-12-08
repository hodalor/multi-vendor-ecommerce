import { useEffect, useState } from 'react';
import { api, uploadFiles } from '../../lib/api';
import { formatPrice, FALLBACK_IMG } from '../../lib/format';
import { useCategories } from '../../lib/useCategories';

const empty = {
  name: '',
  price: '',
  stock: '',
  description: '',
  category: '',
  brand: '',
  condition: 'new',
  warranty: '',
  images: [],
  specs: [],
};

export default function SellerProducts() {
  const categories = useCategories();
  const [data, setData] = useState(null);
  const [form, setForm] = useState(empty);
  const [editingId, setEditingId] = useState(null);
  const [newCat, setNewCat] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const load = () => api('/vendor/products', { params: { limit: 50 } }).then(setData);
  useEffect(() => { load(); }, []);

  const upload = async (files) => {
    const urls = await uploadFiles(files, 'products');
    setForm((f) => ({ ...f, images: [...f.images, ...urls] }));
  };

  const addSpec = () => setForm((f) => ({ ...f, specs: [...(f.specs || []), { key: '', value: '' }] }));
  const setSpec = (i, field, value) =>
    setForm((f) => ({
      ...f,
      specs: f.specs.map((s, j) => (j === i ? { ...s, [field]: value } : s)),
    }));
  const removeSpec = (i) => setForm((f) => ({ ...f, specs: f.specs.filter((_, j) => j !== i) }));

  const reset = () => {
    setForm(empty);
    setEditingId(null);
  };

  const startEdit = (p) => {
    setEditingId(p._id);
    setForm({
      name: p.name || '',
      price: p.price ?? '',
      stock: p.stock ?? '',
      description: p.description || '',
      category: p.category?._id || p.category || '',
      brand: p.brand || '',
      condition: p.condition || 'new',
      warranty: p.warranty || '',
      images: p.images || [],
      specs: Array.isArray(p.specs) && p.specs.length ? p.specs.map((s) => ({ key: s.key || '', value: s.value || '' })) : [],
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    const body = {
      ...form,
      price: Number(form.price),
      stock: Number(form.stock) || 0,
      specs: (form.specs || []).filter((s) => s.key?.trim() && s.value?.trim()),
    };
    try {
      if (editingId) {
        await api(`/vendor/products/${editingId}`, { method: 'PATCH', body });
        setMsg('Product updated — specs saved.');
      } else {
        const d = await api('/vendor/products', { method: 'POST', body });
        setMsg(d.message || 'Saved');
      }
      reset();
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

      <form className="card sell-form" onSubmit={save}>
        <h3>{editingId ? 'Edit product' : 'List a product'}</h3>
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
          <label>Warranty<input placeholder="e.g. 12 months" value={form.warranty} onChange={(e) => setForm({ ...form, warranty: e.target.value })} /></label>
        </div>
        <label>Description<textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>

        <div className="specs-editor">
          <div className="specs-editor-head">
            <strong>Specifications</strong>
            <button type="button" className="btn btn-outline btn-sm" onClick={addSpec}>Add row</button>
          </div>
          <p className="muted small">Shown on the product page under Specifications (e.g. Storage → 256GB).</p>
          {(form.specs || []).length === 0 && (
            <p className="muted small">No specs yet — click Add row.</p>
          )}
          {(form.specs || []).map((s, i) => (
            <div key={i} className="spec-row">
              <input placeholder="Label" value={s.key} onChange={(e) => setSpec(i, 'key', e.target.value)} />
              <input placeholder="Value" value={s.value} onChange={(e) => setSpec(i, 'value', e.target.value)} />
              <button type="button" className="btn btn-outline btn-sm" onClick={() => removeSpec(i)}>Remove</button>
            </div>
          ))}
        </div>

        <label className="btn btn-outline btn-sm" style={{ width: 'fit-content' }}>
          Upload images
          <input hidden type="file" accept="image/*" multiple onChange={(e) => upload(e.target.files)} />
        </label>
        <div className="thumb-row">
          {form.images.map((u) => <img key={u} src={u} alt="" />)}
        </div>
        <div className="form-row">
          <label>Can&apos;t find category?<input placeholder="Propose new category" value={newCat} onChange={(e) => setNewCat(e.target.value)} /></label>
          <button type="button" className="btn btn-outline" onClick={proposeCategory}>Send for approval</button>
        </div>
        <div className="form-row" style={{ alignItems: 'center' }}>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : editingId ? 'Update product' : 'Submit product'}</button>
          {editingId && (
            <button type="button" className="btn btn-outline" onClick={reset}>Cancel edit</button>
          )}
        </div>
      </form>

      <div className="table-like">
        {(data?.products || []).map((p) => (
          <div key={p._id} className={`card product-row ${p.isBoosted ? 'pcard-boosted' : ''}`}>
            <img src={p.images?.[0] || FALLBACK_IMG} alt="" />
            <div>
              <strong>{p.name}</strong>
              <span className="muted small">
                {p.status}{p.isBoosted ? ' · Boosted' : ''}
                {p.specs?.length ? ` · ${p.specs.length} specs` : ''}
              </span>
            </div>
            <strong>{formatPrice(p.price)}</strong>
            <span>Stock {p.stock}</span>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => startEdit(p)}>Edit</button>
          </div>
        ))}
      </div>
    </div>
  );
}
