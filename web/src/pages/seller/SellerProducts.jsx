import { useEffect, useState } from 'react';
import { api, uploadFiles } from '../../lib/api';
import { formatPrice, FALLBACK_IMG } from '../../lib/format';
import { useCategories } from '../../lib/useCategories';
import {
  generateVariationMatrix,
  optionsToInput,
  parseOptionsInput,
  variationLabel,
} from '../../lib/productVariants';

const empty = {
  productType: 'simple',
  name: '',
  sku: '',
  price: '',
  compareAtPrice: '',
  stock: '',
  description: '',
  category: '',
  brand: '',
  condition: 'new',
  warranty: '',
  images: [],
  specs: [],
  attributes: [],
  variations: [],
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

  const isVariable = form.productType === 'variable';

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

  const addAttribute = () =>
    setForm((f) => ({
      ...f,
      attributes: [...(f.attributes || []), { name: '', optionsText: '', options: [], variation: true, visible: true }],
    }));

  const setAttribute = (i, patch) =>
    setForm((f) => ({
      ...f,
      attributes: f.attributes.map((a, j) => {
        if (j !== i) return a;
        const next = { ...a, ...patch };
        if (patch.optionsText !== undefined) next.options = parseOptionsInput(patch.optionsText);
        return next;
      }),
    }));

  const removeAttribute = (i) => setForm((f) => ({ ...f, attributes: f.attributes.filter((_, j) => j !== i) }));

  const setOptionColor = (attrIndex, optIndex, color) =>
    setForm((f) => ({
      ...f,
      attributes: f.attributes.map((a, i) => {
        if (i !== attrIndex) return a;
        const options = a.options.map((o, j) => (j === optIndex ? { ...o, color } : o));
        return { ...a, options };
      }),
    }));

  const generateVars = () => {
    const attrs = (form.attributes || [])
      .filter((a) => a.name?.trim() && a.options?.length)
      .map((a) => ({
        name: a.name.trim(),
        options: a.options,
        variation: a.variation !== false,
        visible: a.visible !== false,
      }));
    const variations = generateVariationMatrix(attrs, form.variations);
    setForm((f) => ({ ...f, attributes: attrs.map((a, i) => ({ ...a, optionsText: optionsToInput(a.options) || form.attributes[i]?.optionsText || '' })), variations }));
    setMsg(variations.length ? `Generated ${variations.length} variation(s). Set price & stock for each.` : 'Add attributes with options first (e.g. Color: Red, Blue).');
  };

  const setVariation = (i, field, value) =>
    setForm((f) => ({
      ...f,
      variations: f.variations.map((v, j) => (j === i ? { ...v, [field]: value } : v)),
    }));

  const uploadVarImage = async (i, file) => {
    if (!file) return;
    const [url] = await uploadFiles([file], 'products');
    setVariation(i, 'image', url);
  };

  const reset = () => {
    setForm(empty);
    setEditingId(null);
  };

  const startEdit = (p) => {
    setEditingId(p._id);
    const attrs = Array.isArray(p.attributes)
      ? p.attributes.map((a) => ({
          name: a.name || '',
          options: a.options || [],
          optionsText: optionsToInput(a.options),
          variation: a.variation !== false,
          visible: a.visible !== false,
        }))
      : [];
    setForm({
      productType: p.productType === 'variable' ? 'variable' : 'simple',
      name: p.name || '',
      sku: p.sku || '',
      price: p.price ?? '',
      compareAtPrice: p.compareAtPrice ?? '',
      stock: p.stock ?? '',
      description: p.description || '',
      category: p.category?._id || p.category || '',
      brand: p.brand || '',
      condition: p.condition || 'new',
      warranty: p.warranty || '',
      images: p.images || [],
      specs: Array.isArray(p.specs) && p.specs.length ? p.specs.map((s) => ({ key: s.key || '', value: s.value || '' })) : [],
      attributes: attrs,
      variations: Array.isArray(p.variations)
        ? p.variations.map((v) => ({
            _id: v._id,
            sku: v.sku || '',
            attributes: v.attributes || {},
            price: v.price ?? '',
            compareAtPrice: v.compareAtPrice ?? '',
            costPrice: v.costPrice ?? '',
            stock: v.stock ?? 0,
            image: v.image || '',
            enabled: v.enabled !== false,
          }))
        : [],
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    const attributes = (form.attributes || [])
      .filter((a) => a.name?.trim() && (a.options?.length || a.optionsText))
      .map((a) => ({
        name: a.name.trim(),
        options: a.options?.length ? a.options : parseOptionsInput(a.optionsText),
        variation: a.variation !== false,
        visible: a.visible !== false,
      }));

    const body = {
      productType: form.productType,
      name: form.name,
      brand: form.brand,
      sku: form.sku || undefined,
      description: form.description,
      category: form.category,
      condition: form.condition,
      warranty: form.warranty,
      images: form.images,
      specs: (form.specs || []).filter((s) => s.key?.trim() && s.value?.trim()),
    };

    if (form.productType === 'variable') {
      body.attributes = attributes;
      body.variations = (form.variations || []).map((v) => ({
        _id: v._id,
        sku: v.sku,
        attributes: v.attributes,
        price: Number(v.price),
        compareAtPrice: v.compareAtPrice === '' || v.compareAtPrice == null ? null : Number(v.compareAtPrice),
        costPrice: Number(v.costPrice) || 0,
        stock: Number(v.stock) || 0,
        image: v.image || '',
        enabled: v.enabled !== false,
      }));
      body.price = body.variations.filter((v) => v.enabled).reduce((min, v) => Math.min(min, v.price), Infinity);
      if (!Number.isFinite(body.price)) body.price = 0;
    } else {
      body.price = Number(form.price);
      body.compareAtPrice = form.compareAtPrice === '' ? null : Number(form.compareAtPrice);
      body.stock = Number(form.stock) || 0;
      body.attributes = [];
      body.variations = [];
    }

    try {
      if (editingId) {
        await api(`/vendor/products/${editingId}`, { method: 'PATCH', body });
        setMsg('Product updated.');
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

        <div className="product-type-tabs" role="tablist">
          <button
            type="button"
            className={`btn ${!isVariable ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setForm((f) => ({ ...f, productType: 'simple' }))}
          >
            Simple product
          </button>
          <button
            type="button"
            className={`btn ${isVariable ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setForm((f) => ({ ...f, productType: 'variable' }))}
          >
            Variable product
          </button>
        </div>
        <p className="muted small">
          {isVariable
            ? 'Like WooCommerce variable products — add attributes (Color, Size), then generate variations with their own price and stock.'
            : 'One price and one stock quantity. Use Specs for display-only details.'}
        </p>

        <div className="form-row">
          <label>Name<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label>Brand<input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} /></label>
          {!isVariable && (
            <label>SKU<input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} placeholder="Optional" /></label>
          )}
        </div>

        {!isVariable && (
          <div className="form-row">
            <label>Price (GH₵)<input required type="number" min={0} step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></label>
            <label>Compare-at <em>(optional)</em><input type="number" min={0} step="0.01" value={form.compareAtPrice} onChange={(e) => setForm({ ...form, compareAtPrice: e.target.value })} /></label>
            <label>Stock<input type="number" min={0} value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} /></label>
          </div>
        )}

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

        {isVariable && (
          <div className="specs-editor variant-editor">
            <div className="specs-editor-head">
              <strong>Attributes</strong>
              <button type="button" className="btn btn-outline btn-sm" onClick={addAttribute}>Add attribute</button>
            </div>
            <p className="muted small">Examples: Color → Red, Blue, Black · Size → S, M, L. Color attributes can set swatch hex.</p>
            {(form.attributes || []).length === 0 && <p className="muted small">No attributes yet.</p>}
            {(form.attributes || []).map((a, i) => (
              <div key={i} className="attr-block">
                <div className="form-row">
                  <label>Name<input placeholder="Color" value={a.name} onChange={(e) => setAttribute(i, { name: e.target.value })} /></label>
                  <label>Options (comma-separated)
                    <input
                      placeholder="Red, Blue, Black"
                      value={a.optionsText ?? optionsToInput(a.options)}
                      onChange={(e) => setAttribute(i, { optionsText: e.target.value })}
                    />
                  </label>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => removeAttribute(i)}>Remove</button>
                </div>
                {/color/i.test(a.name) && (a.options || []).length > 0 && (
                  <div className="swatch-row">
                    {a.options.map((o, j) => (
                      <label key={j} className="swatch-edit">
                        <span>{o.label}</span>
                        <input type="color" value={o.color || '#cccccc'} onChange={(e) => setOptionColor(i, j, e.target.value)} />
                      </label>
                    ))}
                  </div>
                )}
              </div>
            ))}
            <button type="button" className="btn btn-outline" onClick={generateVars}>Generate variations</button>
          </div>
        )}

        {isVariable && (
          <div className="specs-editor variant-editor">
            <div className="specs-editor-head">
              <strong>Variations</strong>
              <span className="muted small">{(form.variations || []).length} row(s)</span>
            </div>
            {(form.variations || []).length === 0 && (
              <p className="muted small">Generate variations from attributes, then set price and stock for each.</p>
            )}
            {(form.variations || []).map((v, i) => (
              <div key={i} className="variation-row">
                <div className="variation-label">
                  <label className="toggle-inline">
                    <input type="checkbox" checked={v.enabled !== false} onChange={(e) => setVariation(i, 'enabled', e.target.checked)} />
                    Enabled
                  </label>
                  <strong>{variationLabel(v.attributes) || `Variation ${i + 1}`}</strong>
                </div>
                <div className="form-row">
                  <label>Price<input required type="number" min={0} step="0.01" value={v.price} onChange={(e) => setVariation(i, 'price', e.target.value)} /></label>
                  <label>Stock<input type="number" min={0} value={v.stock} onChange={(e) => setVariation(i, 'stock', e.target.value)} /></label>
                  <label>SKU<input value={v.sku} onChange={(e) => setVariation(i, 'sku', e.target.value)} /></label>
                  <label className="btn btn-outline btn-sm" style={{ width: 'fit-content', alignSelf: 'end' }}>
                    {v.image ? 'Change image' : 'Image'}
                    <input hidden type="file" accept="image/*" onChange={(e) => uploadVarImage(i, e.target.files?.[0])} />
                  </label>
                  {v.image && <img src={v.image} alt="" className="var-thumb" />}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="specs-editor">
          <div className="specs-editor-head">
            <strong>Specifications</strong>
            <button type="button" className="btn btn-outline btn-sm" onClick={addSpec}>Add row</button>
          </div>
          <p className="muted small">Display-only details (Storage → 256GB). Not used for buying options — use attributes for that.</p>
          {(form.specs || []).map((s, i) => (
            <div key={i} className="spec-row">
              <input placeholder="Label" value={s.key} onChange={(e) => setSpec(i, 'key', e.target.value)} />
              <input placeholder="Value" value={s.value} onChange={(e) => setSpec(i, 'value', e.target.value)} />
              <button type="button" className="btn btn-outline btn-sm" onClick={() => removeSpec(i)}>Remove</button>
            </div>
          ))}
        </div>

        <label className="btn btn-outline btn-sm" style={{ width: 'fit-content' }}>
          Upload gallery images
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
                {p.productType === 'variable' ? 'Variable' : 'Simple'} · {p.status}
                {p.productType === 'variable' && p.variations?.length ? ` · ${p.variations.length} variations` : ''}
                {p.specs?.length ? ` · ${p.specs.length} specs` : ''}
              </span>
            </div>
            <strong>{formatPrice(p.price)}{p.productType === 'variable' ? '+' : ''}</strong>
            <span>Stock {p.stock}</span>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => startEdit(p)}>Edit</button>
          </div>
        ))}
      </div>
    </div>
  );
}
