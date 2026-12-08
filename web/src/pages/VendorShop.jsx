import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { MapPin, Star } from 'lucide-react';
import { api } from '../lib/api';
import ProductCard, { ProductSkeleton } from '../components/ProductCard';
import VendorBadge from '../components/VendorBadge';
import { FALLBACK_IMG } from '../lib/format';

export default function VendorShop() {
  const { slug } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api(`/vendors/${slug}`, { params: { limit: 48 } })
      .then(setData)
      .catch((e) => setError(e.message));
  }, [slug]);

  if (error) return <div className="container empty"><h3>{error}</h3></div>;
  if (!data) return <div className="container"><div className="skeleton block" /></div>;

  const { vendor, products } = data;

  return (
    <div className="vendor-shop">
      <div
        className="vendor-cover"
        style={{ backgroundImage: `url(${vendor.coverImage || FALLBACK_IMG})` }}
      />
      <div className="container vendor-shop-inner">
        <div className="vendor-identity card">
          <img className="vendor-logo" src={vendor.logo || FALLBACK_IMG} alt="" />
          <div>
            <div className="vendor-title-row">
              <h1>{vendor.shopName}</h1>
              <VendorBadge badge={vendor.badge} />
            </div>
            {vendor.tagline && <p className="muted">{vendor.tagline}</p>}
            <div className="vendor-meta">
              {(vendor.city || vendor.region) && (
                <span><MapPin size={14} /> {[vendor.city, vendor.region].filter(Boolean).join(', ')}</span>
              )}
              {vendor.rating > 0 && (
                <span><Star size={14} fill="currentColor" /> {vendor.rating.toFixed(1)} ({vendor.reviewCount})</span>
              )}
              <span>{vendor.soldCount || 0} sold</span>
            </div>
            {vendor.about && <p className="vendor-about">{vendor.about}</p>}
          </div>
        </div>

        <h2>Products</h2>
        <div className="product-grid">
          {!products ? (
            Array.from({ length: 8 }).map((_, i) => <ProductSkeleton key={i} />)
          ) : products.length === 0 ? (
            <p className="muted">No products yet.</p>
          ) : (
            products.map((p) => <ProductCard key={p._id} product={p} />)
          )}
        </div>
      </div>
    </div>
  );
}
