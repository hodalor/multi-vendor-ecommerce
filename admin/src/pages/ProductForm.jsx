import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Plus, Trash2, X } from 'lucide-react';
import { api, formatPrice } from '../lib/api';
import { PageHeader, Status } from '../components/ui';
import ImageUploader from '../components/ImageUploader';
import {
  generateVariationMatrix,
  optionsToInput,
  parseOptionsInput,
  variationLabel,
} from '../lib/productVariants';

const EMPTY = {
  productType: 'simple',
  name: '', brand: '', sku: '', category: '', vendor: '', description: '', price: '', compareAtPrice: '', costPrice: '',
  stock: 0, lowStockThreshold: 5, condition: 'new', warranty: '', status: 'active', isFeatured: false,
  isFlashDeal: false, images: [], highlights: [], specs: [], tags: [], attributes: [], variations: [],
};

export default function ProductForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [vendorInfo, setVendorInfo] = useState(null);
  const [vendors, setVendors] = useState([]);
  const [categories, setCategories] = useState([]);
  const [highlight, setHighlight] = useState('');
  const [saving, setSaving] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    api('/categories', { params: { all: true } }).then((d) => {
      setCategories(d.categories);
      if (!isEdit && d.categories[0]) setForm((f) => ({ ...f, category: f.category || d.categories[0]._id }));
    });
    api('/admin/vendors', { params: { status: 'approved', limit: 100 } })
      .then((d) => setVendors(d.vendors || []))
      .catch(() => setVendors([]));
    if (isEdit) {
      api(`/products/${id}`).then(({ product }) => {
        const vendorId = product.vendor?._id || product.vendor || '';
        setForm({
          ...EMPTY,
          ...product,
          productType: product.productType === 'variable' ? 'variable' : 'simple',
          category: product.category?._id || product.category,
          vendor: vendorId,
          compareAtPrice: product.compareAtPrice ?? '',
          specs: Array.isArray(product.specs) ? product.specs.map((s) => ({ key: s.key || '', value: s.value || '' })) : [],
          highlights: Array.isArray(product.highlights) ? product.highlights : [],
          attributes: Array.isArray(product.attributes)
            ? product.attributes.map((a) => ({
                name: a.name || '',
                options: a.options || [],
                optionsText: optionsToInput(a.options),
                variation: a.variation !== false,
                visible: a.visible !== false,
              }))
            : [],
          variations: Array.isArray(product.variations)
            ? product.variations.map((v) => ({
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
        setVendorInfo(product.vendor && typeof product.vendor === 'object' ? product.vendor : null);
      });
    }
  }, [id, isEdit]);

  const isVariable = form.productType === 'variable';

  const reviewProduct = async (decision) => {
    const rejectionReason =
      decision === 'reject' ? prompt('Rejection reason') || 'Does not meet marketplace guidelines' : undefined;
    setReviewing(true);
    setError('');
    setNotice('');
    try {
      const d = await api(`/admin/products/${id}/review`, { method: 'POST', body: { decision, rejectionReason } });
      setForm((f) => ({ ...f, ...d.product, category: d.product.category?._id || d.product.category || f.category }));
      setNotice(decision === 'approve' ? 'Product approved and live on the storefront.' : 'Product rejected.');
    } catch (err) {
      setError(err.message);
    } finally {
      setReviewing(false);
    }
  };

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const margin = form.price && form.costPrice ? ((form.price - form.costPrice) / form.price) * 100 : null;

  const addHighlight = () => {
    if (!highlight.trim()) return;
    setForm({ ...form, highlights: [...form.highlights, highlight.trim()] });
    setHighlight('');
  };

  const addAttribute = () =>
    setForm({
      ...form,
      attributes: [...(form.attributes || []), { name: '', optionsText: '', options: [], variation: true, visible: true }],
    });

  const setAttribute = (i, patch) =>
    setForm({
      ...form,
      attributes: form.attributes.map((a, j) => {
        if (j !== i) return a;
        const next = { ...a, ...patch };
        if (patch.optionsText !== undefined) next.options = parseOptionsInput(patch.optionsText);
        return next;
      }),
    });

  const setOptionColor = (attrIndex, optIndex, color) =>
    setForm({
      ...form,
      attributes: form.attributes.map((a, i) => {
        if (i !== attrIndex) return a;
        return { ...a, options: a.options.map((o, j) => (j === optIndex ? { ...o, color } : o)) };
      }),
    });

  const generateVars = () => {
    const attrs = (form.attributes || [])
      .filter((a) => a.name?.trim() && (a.options?.length || a.optionsText))
      .map((a) => ({
        name: a.name.trim(),
        options: a.options?.length ? a.options : parseOptionsInput(a.optionsText),
        variation: a.variation !== false,
        visible: a.visible !== false,
      }));
    setForm({
      ...form,
      attributes: attrs.map((a) => ({ ...a, optionsText: optionsToInput(a.options) })),
      variations: generateVariationMatrix(attrs, form.variations),
    });
  };

  const setVariation = (i, field, value) =>
    setForm({ ...form, variations: form.variations.map((v, j) => (j === i ? { ...v, [field]: value } : v)) });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.vendor) {
      setError('Assign this product to an approved vendor');
      return;
    }
    setSaving(true);
    const attributes = (form.attributes || [])
      .filter((a) => a.name?.trim() && (a.options?.length || a.optionsText))
      .map((a) => ({
        name: a.name.trim(),
        options: a.options?.length ? a.options : parseOptionsInput(a.optionsText),
        variation: a.variation !== false,
        visible: a.visible !== false,
      }));

    const payload = {
      ...form,
      vendor: form.vendor,
      productType: form.productType === 'variable' ? 'variable' : 'simple',
      lowStockThreshold: Number(form.lowStockThreshold),
      specs: form.specs.filter((s) => s.key && s.value),
      sku: form.sku || undefined,
    };

    if (payload.productType === 'variable') {
      payload.attributes = attributes;
      payload.variations = (form.variations || []).map((v) => ({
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
      const enabled = payload.variations.filter((v) => v.enabled);
      payload.price = enabled.length ? Math.min(...enabled.map((v) => v.price)) : 0;
      payload.stock = enabled.reduce((s, v) => s + (v.stock || 0), 0);
      payload.costPrice = 0;
      payload.compareAtPrice = null;
    } else {
      payload.price = Number(form.price);
      payload.costPrice = Number(form.costPrice) || 0;
      payload.compareAtPrice = form.compareAtPrice === '' || form.compareAtPrice === null ? null : Number(form.compareAtPrice);
      payload.stock = Number(form.stock);
      payload.attributes = [];
      payload.variations = [];
    }

    ['_id', 'id', 'slug', 'createdAt', 'updatedAt', '__v', 'discountPercent', 'inStock', 'soldCount', 'rating', 'reviewCount', 'approvedAt', 'approvedBy', 'boostEndsAt', 'rejectionReason'].forEach((k) => delete payload[k]);
    try {
      if (isEdit) await api(`/admin/products/${id}`, { method: 'PATCH', body: payload });
      else await api('/admin/products', { method: 'POST', body: payload });
      navigate('/products');
    } catch (err) {
      setError(err.details ? Object.values(err.details).join(', ') : err.message);
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit}>
      <Link to="/products" className="back"><ArrowLeft size={16} /> Products</Link>
      <PageHeader
        title={isEdit ? 'Edit product' : 'New product'}
        actions={
          <>
            <Link to="/products" className="btn btn-outline">Cancel</Link>
            {form.status === 'pending_approval' && (
              <>
                <button type="button" className="btn btn-outline" disabled={reviewing} onClick={() => reviewProduct('reject')}>
                  Reject
                </button>
                <button type="button" className="btn btn-primary" disabled={reviewing} onClick={() => reviewProduct('approve')}>
                  <Check size={16} /> {reviewing ? 'Working…' : 'Approve & publish'}
                </button>
              </>
            )}
            <button className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : isEdit ? 'Save changes' : 'Publish product'}</button>
          </>
        }
      />
      {error && <div className="alert">{error}</div>}
      {notice && <div className="alert ok">{notice}</div>}
      {form.status === 'pending_approval' && (
        <div className="alert">
          This listing is awaiting moderation{vendorInfo?.shopName ? ` from vendor “${vendorInfo.shopName}”` : ''}. Approve to make it public, or reject it.
        </div>
      )}

      <div className="form-layout">
        <div className="stack">
          <section className="panel">
            <h3>Product data</h3>
            <label className="field">
              <span>Product type</span>
              <select value={form.productType} onChange={set('productType')}>
                <option value="simple">Simple product — one price &amp; stock</option>
                <option value="variable">Variable product — attributes &amp; variations</option>
              </select>
            </label>
            <p className="muted small">
              {isVariable
                ? 'WooCommerce-style: define Color/Size attributes, generate variations, set price/stock per combination.'
                : 'Standard single SKU listing. Specs below are display-only.'}
            </p>
          </section>

          <section className="panel">
            <h3>Basic information</h3>
            <label className="field"><span>Product name</span><input required value={form.name} onChange={set('name')} placeholder="e.g. iPhone 15 Pro Max 256GB" /></label>
            <div className="form-row">
              <label className="field"><span>Brand</span><input value={form.brand} onChange={set('brand')} placeholder="Apple" /></label>
              {!isVariable && (
                <label className="field"><span>SKU</span><input value={form.sku || ''} onChange={set('sku')} placeholder="NB-IP15PM-256" /></label>
              )}
            </div>
            <label className="field"><span>Description</span><textarea rows={5} value={form.description} onChange={set('description')} /></label>
            <div className="field">
              <span>Key highlights</span>
              <div className="inline-add">
                <input value={highlight} onChange={(e) => setHighlight(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addHighlight())} placeholder="e.g. 48MP Pro camera" />
                <button type="button" className="btn btn-outline" onClick={addHighlight}><Plus size={16} /></button>
              </div>
              <div className="tag-list">
                {form.highlights.map((h, i) => (
                  <span key={i} className="tag">{h}<button type="button" onClick={() => setForm({ ...form, highlights: form.highlights.filter((_, j) => j !== i) })}><X size={12} /></button></span>
                ))}
              </div>
            </div>
          </section>

          <section className="panel">
            <h3>Images</h3>
            <ImageUploader
              multiple
              folder="products"
              value={form.images}
              onChange={(images) => setForm((f) => ({ ...f, images }))}
              hint="JPG, PNG or WebP up to 8MB. Images are optimised automatically; the first image is the cover."
            />
          </section>

          {isVariable && (
            <section className="panel">
              <div className="panel-head">
                <h3>Attributes</h3>
                <button type="button" className="btn btn-outline btn-sm" onClick={addAttribute}><Plus size={15} /> Add attribute</button>
              </div>
              <p className="muted small">Used for variations (Color, Size…). Comma-separate options.</p>
              {(form.attributes || []).map((a, i) => (
                <div key={i} className="attr-block" style={{ marginBottom: 12 }}>
                  <div className="form-row">
                    <label className="field"><span>Name</span><input value={a.name} onChange={(e) => setAttribute(i, { name: e.target.value })} placeholder="Color" /></label>
                    <label className="field"><span>Options</span>
                      <input
                        value={a.optionsText ?? optionsToInput(a.options)}
                        onChange={(e) => setAttribute(i, { optionsText: e.target.value })}
                        placeholder="Red, Blue, Black"
                      />
                    </label>
                    <button type="button" className="icon-btn danger" onClick={() => setForm({ ...form, attributes: form.attributes.filter((_, j) => j !== i) })}><Trash2 size={16} /></button>
                  </div>
                  {/color/i.test(a.name) && (a.options || []).map((o, j) => (
                    <label key={j} className="field" style={{ display: 'inline-flex', gap: 8, alignItems: 'center', marginRight: 12 }}>
                      <span>{o.label}</span>
                      <input type="color" value={o.color || '#cccccc'} onChange={(e) => setOptionColor(i, j, e.target.value)} />
                    </label>
                  ))}
                </div>
              ))}
              <button type="button" className="btn btn-outline" onClick={generateVars}>Generate variations</button>
            </section>
          )}

          {isVariable && (
            <section className="panel">
              <h3>Variations ({(form.variations || []).length})</h3>
              {(form.variations || []).length === 0 && <p className="muted small">Generate from attributes, then set price &amp; stock.</p>}
              {(form.variations || []).map((v, i) => (
                <div key={i} className="variation-row" style={{ borderTop: '1px solid var(--line, #eee)', paddingTop: 12, marginTop: 12 }}>
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 8 }}>
                    <label className="toggle"><input type="checkbox" checked={v.enabled !== false} onChange={(e) => setVariation(i, 'enabled', e.target.checked)} /><span>Enabled</span></label>
                    <strong>{variationLabel(v.attributes) || `Variation ${i + 1}`}</strong>
                  </div>
                  <div className="form-row">
                    <label className="field"><span>Price</span><input required type="number" min="0" step="0.01" value={v.price} onChange={(e) => setVariation(i, 'price', e.target.value)} /></label>
                    <label className="field"><span>Stock</span><input type="number" min="0" value={v.stock} onChange={(e) => setVariation(i, 'stock', e.target.value)} /></label>
                    <label className="field"><span>SKU</span><input value={v.sku} onChange={(e) => setVariation(i, 'sku', e.target.value)} /></label>
                    <label className="field"><span>Cost</span><input type="number" min="0" step="0.01" value={v.costPrice} onChange={(e) => setVariation(i, 'costPrice', e.target.value)} /></label>
                  </div>
                  <ImageUploader
                    folder="products"
                    value={v.image ? [v.image] : []}
                    onChange={(imgs) => setVariation(i, 'image', imgs[0] || '')}
                    hint="Optional variation image"
                  />
                </div>
              ))}
            </section>
          )}

          <section className="panel">
            <div className="panel-head">
              <h3>Specifications</h3>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setForm({ ...form, specs: [...form.specs, { key: '', value: '' }] })}><Plus size={15} /> Add row</button>
            </div>
            {form.specs.length === 0 && <p className="muted small">Display-only (e.g. Storage → 256GB). Buying options use Attributes above.</p>}
            {form.specs.map((s, i) => (
              <div key={i} className="spec-row">
                <input placeholder="Label" value={s.key} onChange={(e) => setForm({ ...form, specs: form.specs.map((x, j) => (j === i ? { ...x, key: e.target.value } : x)) })} />
                <input placeholder="Value" value={s.value} onChange={(e) => setForm({ ...form, specs: form.specs.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)) })} />
                <button type="button" className="icon-btn danger" onClick={() => setForm({ ...form, specs: form.specs.filter((_, j) => j !== i) })}><Trash2 size={16} /></button>
              </div>
            ))}
          </section>
        </div>

        <div className="stack">
          <section className="panel">
            <h3>Visibility</h3>
            <label className="field">
              <span>Status {form.status === 'pending_approval' && <Status value="pending_approval" />}</span>
              <select value={form.status} onChange={set('status')}>
                <option value="active">Active — visible in store</option>
                <option value="pending_approval">Pending approval</option>
                <option value="rejected">Rejected</option>
                <option value="draft">Draft — hidden</option>
                <option value="archived">Archived</option>
              </select>
            </label>
            {form.rejectionReason && <p className="muted small">Rejection reason: {form.rejectionReason}</p>}
            <label className="field">
              <span>Vendor <em>(required)</em></span>
              <select required value={form.vendor} onChange={set('vendor')}>
                <option value="">Select approved vendor…</option>
                {vendors.map((v) => (
                  <option key={v._id} value={v._id}>{v.shopName} · {v.city || v.email}</option>
                ))}
                {form.vendor && !vendors.some((v) => v._id === form.vendor) && vendorInfo && (
                  <option value={form.vendor}>{vendorInfo.shopName || form.vendor}</option>
                )}
              </select>
            </label>
            {!vendors.length && (
              <p className="muted small">No approved vendors yet. Approve a seller under Vendors first.</p>
            )}
            <label className="field">
              <span>Category</span>
              <select required value={form.category} onChange={set('category')}>
                {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
            </label>
            <label className="toggle"><input type="checkbox" checked={form.isFeatured} onChange={set('isFeatured')} /><span>Featured on homepage</span></label>
            <label className="toggle"><input type="checkbox" checked={form.isFlashDeal} onChange={set('isFlashDeal')} /><span>Include in flash deals</span></label>
          </section>

          {!isVariable && (
            <section className="panel">
              <h3>Pricing</h3>
              <label className="field"><span>Selling price (GH₵)</span><input required type="number" min="0" step="0.01" value={form.price} onChange={set('price')} /></label>
              <label className="field"><span>Compare-at price <em>(was)</em></span><input type="number" min="0" step="0.01" value={form.compareAtPrice} onChange={set('compareAtPrice')} /></label>
              <label className="field"><span>Cost price <em>(private)</em></span><input type="number" min="0" step="0.01" value={form.costPrice} onChange={set('costPrice')} /></label>
              {margin !== null && (
                <div className="margin">
                  <span>Profit per unit</span>
                  <strong>{formatPrice(form.price - form.costPrice)}</strong>
                  <span className={margin >= 0 ? 'green' : 'red'}>{margin.toFixed(1)}% margin</span>
                </div>
              )}
            </section>
          )}

          <section className="panel">
            <h3>Inventory</h3>
            {isVariable ? (
              <p className="muted small">Stock is managed per variation. Parent stock shows the total of enabled variations.</p>
            ) : (
              <div className="form-row">
                <label className="field"><span>Stock</span><input type="number" min="0" value={form.stock} onChange={set('stock')} /></label>
                <label className="field"><span>Low stock alert</span><input type="number" min="0" value={form.lowStockThreshold} onChange={set('lowStockThreshold')} /></label>
              </div>
            )}
            {isVariable && (
              <label className="field"><span>Low stock alert</span><input type="number" min="0" value={form.lowStockThreshold} onChange={set('lowStockThreshold')} /></label>
            )}
            <label className="field">
              <span>Condition</span>
              <select value={form.condition} onChange={set('condition')}>
                <option value="new">Brand new</option>
                <option value="refurbished">Refurbished</option>
                <option value="used">Used</option>
              </select>
            </label>
            <label className="field"><span>Warranty</span><input value={form.warranty || ''} onChange={set('warranty')} placeholder="1 year warranty" /></label>
          </section>
        </div>
      </div>
    </form>
  );
}
