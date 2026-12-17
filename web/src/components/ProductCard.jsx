import { Link } from 'react-router-dom';
import { ShoppingBag, Star } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { formatPrice, FALLBACK_IMG } from '../lib/format';
import VendorBadge from './VendorBadge';

export function Rating({ value = 0, count }) {
  return (
    <span className="rating">
      <Star size={13} fill="currentColor" strokeWidth={0} />
      {value.toFixed(1)}
      {count !== undefined && <span className="muted">({count})</span>}
    </span>
  );
}

export default function ProductCard({ product }) {
  const { add, items, setQuantity, remove } = useCart();
  const variable = product.productType === 'variable';
  const out = product.stock <= 0;
  const low = !out && product.stock <= (product.lowStockThreshold ?? 5);
  const vendor = product.vendor;
  const line = items.find((i) => i._id === product._id);
  const qty = line?.quantity || 0;

  const bump = (next) => {
    if (next <= 0) remove(product._id);
    else setQuantity(product._id, next);
  };

  return (
    <article className={`pcard ${product.isBoosted ? 'pcard-boosted' : ''}`}>
      <Link to={`/p/${product.slug}`} className="pcard-media">
        <img
          src={product.images?.[0] || FALLBACK_IMG}
          alt={product.name}
          loading="lazy"
          onError={(e) => (e.currentTarget.src = FALLBACK_IMG)}
        />
        <div className="pcard-tags">
          {product.isBoosted && <span className="tag tag-boosted">Boosted</span>}
          {product.discountPercent > 0 && <span className="tag tag-deal">-{product.discountPercent}%</span>}
          {variable && <span className="tag">Options</span>}
          {product.condition && product.condition !== 'new' && <span className="tag">{product.condition}</span>}
        </div>
      </Link>
      <div className="pcard-body">
        <div className="pcard-meta">
          <span className="pcard-brand">{product.brand}</span>
          {product.rating > 0 && <Rating value={product.rating} />}
        </div>
        <Link to={`/p/${product.slug}`} className="pcard-title">{product.name}</Link>
        {vendor?.shopName && (
          <Link to={`/vendors/${vendor.slug}`} className="pcard-vendor">
            {vendor.shopName} <VendorBadge badge={vendor.badge} size={12} />
          </Link>
        )}
        <div className="pcard-foot">
          <div className="price">
            <strong>{formatPrice(product.price)}{variable ? '+' : ''}</strong>
            {product.compareAtPrice > product.price && <s>{formatPrice(product.compareAtPrice)}</s>}
          </div>
          {variable ? (
            <Link to={`/p/${product.slug}`} className="pcard-add" aria-label={`Choose options for ${product.name}`}>
              <ShoppingBag size={17} />
            </Link>
          ) : qty > 0 ? (
            <div className="pcard-qty">
              <button type="button" onClick={() => bump(qty - 1)} aria-label={`Remove one ${product.name}`}>−</button>
              <span>{qty}</span>
              <button type="button" disabled={qty >= product.stock} onClick={() => add(product)} aria-label={`Add one ${product.name}`}>+</button>
            </div>
          ) : (
            <button
              className="pcard-add"
              disabled={out}
              onClick={() => add(product)}
              aria-label={`Add ${product.name} to cart`}
            >
              <ShoppingBag size={17} />
            </button>
          )}
        </div>
        {out ? (
          <span className="stock-note out">Out of stock</span>
        ) : low ? (
          <span className="stock-note low">Only {product.stock} left</span>
        ) : null}
      </div>
    </article>
  );
}

export function ProductSkeleton() {
  return (
    <div className="pcard skeleton-card">
      <div className="pcard-media skeleton" />
      <div className="pcard-body">
        <div className="skeleton line w40" />
        <div className="skeleton line" />
        <div className="skeleton line w60" />
      </div>
    </div>
  );
}
