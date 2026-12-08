import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Check, ChevronRight, Heart, Minus, Plus, RotateCcw, ShieldCheck, ShoppingBag, Truck, Zap } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { formatPrice, FALLBACK_IMG } from '../lib/format';
import { findMatchingVariation } from '../lib/productVariants';
import ProductCard, { Rating } from '../components/ProductCard';

export default function ProductDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { add } = useCart();
  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [error, setError] = useState('');
  const [active, setActive] = useState(0);
  const [qty, setQty] = useState(1);
  const [tab, setTab] = useState('overview');
  const [saved, setSaved] = useState(false);
  const [selected, setSelected] = useState({});

  const toggleWish = async () => {
    if (!user) {
      navigate('/login', { state: { from: `/p/${slug}` } });
      return;
    }
    try {
      if (saved) {
        await api(`/wishlist/${product._id}`, { method: 'DELETE' });
        setSaved(false);
      } else {
        await api(`/wishlist/${product._id}`, { method: 'POST' });
        setSaved(true);
      }
    } catch (e) {
      alert(e.message);
    }
  };

  useEffect(() => {
    setProduct(null);
    setError('');
    setActive(0);
    setQty(1);
    setSelected({});
    api(`/products/${slug}`)
      .then((d) => {
        setProduct(d.product);
        setRelated(d.related);
        const attrs = (d.product.attributes || []).filter((a) => a.variation !== false);
        const initial = {};
        for (const a of attrs) {
          const firstInStock = (a.options || []).find((o) =>
            (d.product.variations || []).some(
              (v) =>
                v.enabled !== false &&
                v.stock > 0 &&
                String((v.attributes || {})[a.name]) === String(o.value || o.label)
            )
          );
          if (firstInStock) initial[a.name] = firstInStock.value || firstInStock.label;
        }
        setSelected(initial);
      })
      .catch((e) => setError(e.message));
  }, [slug]);

  const variation = useMemo(
    () => (product ? findMatchingVariation(product, selected) : null),
    [product, selected]
  );

  if (error) {
    return (
      <div className="container empty">
        <h3>{error}</h3>
        <Link to="/shop" className="btn btn-primary">Back to shop</Link>
      </div>
    );
  }
  if (!product) return <div className="container pdp-skeleton"><div className="skeleton" /><div className="skeleton" /></div>;

  const isVariable = product.productType === 'variable';
  const variationAttrs = (product.attributes || []).filter((a) => a.variation !== false && a.options?.length);
  const displayPrice = variation ? variation.price : product.price;
  const displayCompare = variation?.compareAtPrice ?? product.compareAtPrice;
  const stock = variation ? variation.stock : product.stock;
  const images = (() => {
    const base = product.images?.length ? [...product.images] : [];
    if (variation?.image && !base.includes(variation.image)) base.unshift(variation.image);
    return base.length ? base : [FALLBACK_IMG];
  })();
  const out = isVariable ? !variation || stock <= 0 : stock <= 0;
  const needsOptions = isVariable && variationAttrs.some((a) => !selected[a.name]);

  const addToCart = () => {
    if (isVariable) {
      if (!variation) {
        alert('Please select all options');
        return false;
      }
      return add(product, qty, variation);
    }
    return add(product, qty);
  };

  return (
    <div className="container pdp">
      <nav className="crumbs">
        <Link to="/">Home</Link>
        <ChevronRight size={14} />
        {product.category && (
          <>
            <Link to={`/c/${product.category.slug}`}>{product.category.name}</Link>
            <ChevronRight size={14} />
          </>
        )}
        <span>{product.name}</span>
      </nav>

      <div className="pdp-grid">
        <div className="gallery">
          <div className="gallery-main">
            <img src={images[active]} alt={product.name} onError={(e) => (e.currentTarget.src = FALLBACK_IMG)} />
            {product.discountPercent > 0 && <span className="tag tag-deal">-{product.discountPercent}%</span>}
          </div>
          {images.length > 1 && (
            <div className="gallery-thumbs">
              {images.map((src, i) => (
                <button key={src} className={i === active ? 'active' : ''} onClick={() => setActive(i)}>
                  <img src={src} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="pdp-info">
          <div className="pdp-brand">
            <span>{product.brand}</span>
            {product.condition !== 'new' && <span className="tag">{product.condition}</span>}
            {product.isFlashDeal && <span className="tag tag-deal"><Zap size={12} /> Flash deal</span>}
          </div>
          <h1>{product.name}</h1>
          {product.rating > 0 && (
            <div className="pdp-rating">
              <Rating value={product.rating} count={product.reviewCount} />
              <span className="muted">· {product.soldCount} sold</span>
            </div>
          )}

          <div className="pdp-price">
            <strong>{formatPrice(displayPrice)}{isVariable && !variation ? '+' : ''}</strong>
            {displayCompare > displayPrice && (
              <>
                <s>{formatPrice(displayCompare)}</s>
                <span className="save">Save {formatPrice(displayCompare - displayPrice)}</span>
              </>
            )}
          </div>

          {product.highlights?.length > 0 && (
            <ul className="highlights">
              {product.highlights.map((h) => (
                <li key={h}><Check size={16} /> {h}</li>
              ))}
            </ul>
          )}

          {isVariable && variationAttrs.map((attr) => (
            <div key={attr.name} className="pdp-attr">
              <div className="pdp-attr-label">
                <strong>{attr.name}</strong>
                {selected[attr.name] && <span className="muted">{selected[attr.name]}</span>}
              </div>
              <div className="pdp-attr-options">
                {(attr.options || []).map((opt) => {
                  const value = opt.value || opt.label;
                  const activeOpt = selected[attr.name] === value;
                  const isColor = /color/i.test(attr.name) && opt.color;
                  const available = (product.variations || []).some((v) => {
                    if (v.enabled === false || v.stock <= 0) return false;
                    const attrs = { ...selected, [attr.name]: value };
                    return Object.entries(attrs).every(([k, val]) => !val || String((v.attributes || {})[k]) === String(val));
                  });
                  return (
                    <button
                      key={value}
                      type="button"
                      className={`pdp-opt ${activeOpt ? 'active' : ''} ${!available ? 'disabled' : ''} ${isColor ? 'swatch' : ''}`}
                      style={isColor ? { '--swatch': opt.color } : undefined}
                      disabled={!available && !activeOpt}
                      onClick={() => setSelected((s) => ({ ...s, [attr.name]: value }))}
                      title={opt.label}
                    >
                      {isColor ? <span className="swatch-dot" /> : opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          <div className={`stock ${out ? 'out' : stock <= product.lowStockThreshold ? 'low' : ''}`}>
            <span className="dot" />
            {needsOptions
              ? 'Select options'
              : out
                ? 'Out of stock'
                : stock <= product.lowStockThreshold
                  ? `Hurry, only ${stock} left`
                  : 'In stock, ready to ship'}
          </div>

          <div className="buy-row">
            <div className="qty">
              <button onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} aria-label="Decrease"><Minus size={16} /></button>
              <span>{qty}</span>
              <button onClick={() => setQty((q) => Math.min(Math.max(stock, 1), q + 1))} disabled={qty >= stock} aria-label="Increase"><Plus size={16} /></button>
            </div>
            <button className="btn btn-dark btn-lg grow" disabled={out || needsOptions} onClick={addToCart}>
              <ShoppingBag size={18} /> Add to cart
            </button>
            <button
              className="btn btn-primary btn-lg grow"
              disabled={out || needsOptions}
              onClick={() => {
                if (addToCart()) navigate('/cart');
              }}
            >
              Buy now
            </button>
            <button type="button" className={`btn btn-outline btn-lg ${saved ? 'active' : ''}`} onClick={toggleWish} aria-label="Save to wishlist">
              <Heart size={18} fill={saved ? 'currentColor' : 'none'} />
            </button>
          </div>

          <div className="assurance">
            <div><Truck size={18} /><span><strong>Free delivery</strong> on orders above GH₵1,500</span></div>
            <div><ShieldCheck size={18} /><span><strong>{product.warranty || 'Warranty included'}</strong></span></div>
            <div><RotateCcw size={18} /><span><strong>7-day returns</strong> for eligible items</span></div>
          </div>
        </div>
      </div>

      <div className="pdp-tabs">
        <div className="tabs">
          {['overview', 'specs'].map((t) => (
            <button key={t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>
              {t === 'overview' ? 'Overview' : 'Specifications'}
            </button>
          ))}
        </div>
        {tab === 'overview' ? (
          <div className="pdp-overview">
            <p className="pdp-desc">{product.description || 'No description yet.'}</p>
            {product.highlights?.length > 0 && (
              <ul className="pdp-highlights">
                {product.highlights.map((h) => <li key={h}>{h}</li>)}
              </ul>
            )}
          </div>
        ) : product.specs?.length ? (
          <table className="specs">
            <tbody>
              {product.specs.map((s, i) => (
                <tr key={`${s.key}-${i}`}><th>{s.key}</th><td>{s.value}</td></tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="muted">No specifications listed for this product yet.</p>
        )}
      </div>

      {related.length > 0 && (
        <section className="section">
          <div className="section-head"><h2>You may also like</h2></div>
          <div className="product-grid">
            {related.slice(0, 4).map((p) => <ProductCard key={p._id} product={p} />)}
          </div>
        </section>
      )}
    </div>
  );
}
