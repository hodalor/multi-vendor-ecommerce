import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BadgeCheck, Headset, ShieldCheck, Truck, Zap } from 'lucide-react';
import { api } from '../lib/api';
import { useCategories } from '../lib/useCategories';
import { useSettings } from '../context/SettingsContext';
import ProductCard, { ProductSkeleton } from '../components/ProductCard';
import ComboCard from '../components/ComboCard';
import CategoryIcon from '../components/CategoryIcon';
import HeroCarousel from '../components/HeroCarousel';
import { formatPrice, FALLBACK_IMG } from '../lib/format';

function useCountdown(flashDeal) {
  const endMs = useMemo(() => {
    if (flashDeal?.mode === 'fixed' && flashDeal.endsAt) {
      const t = new Date(flashDeal.endsAt).getTime();
      return Number.isFinite(t) ? t : null;
    }
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    return end.getTime();
  }, [flashDeal?.mode, flashDeal?.endsAt]);

  const calc = () => (endMs == null ? 0 : Math.max(0, endMs - Date.now()));
  const [left, setLeft] = useState(calc);
  useEffect(() => {
    setLeft(calc());
    const t = setInterval(() => setLeft(calc()), 1000);
    return () => clearInterval(t);
  }, [endMs]);
  const pad = (n) => String(n).padStart(2, '0');
  return [Math.floor(left / 3.6e6), Math.floor((left % 3.6e6) / 6e4), Math.floor((left % 6e4) / 1000)].map(pad);
}

function Section({ title, subtitle, link, children, aside }) {
  return (
    <section className="section">
      <div className="section-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p className="muted">{subtitle}</p>}
        </div>
        <div className="section-aside">
          {aside}
          {link && (
            <Link to={link} className="link-arrow">
              View all <ArrowRight size={16} />
            </Link>
          )}
        </div>
      </div>
      {children}
    </section>
  );
}

function Grid({ products, loading, count = 10 }) {
  return (
    <div className="product-grid">
      {loading
        ? Array.from({ length: count }, (_, i) => <ProductSkeleton key={i} />)
        : products.map((p) => <ProductCard key={p._id} product={p} />)}
    </div>
  );
}

export default function Home() {
  const categories = useCategories();
  const { settings, logo } = useSettings();
  const heroCopy = settings.content.hero || {};
  const flashDeal = settings.store?.flashDeal || {};
  const [featured, setFeatured] = useState([]);
  const [flash, setFlash] = useState([]);
  const [latest, setLatest] = useState([]);
  const [promotions, setPromotions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [h, m, s] = useCountdown(flashDeal);

  useEffect(() => {
    Promise.all([
      api('/products', { params: { featured: true, limit: 10 } }),
      api('/products', { params: { flash: true, limit: 10, sort: 'popular' } }),
      api('/products', { params: { limit: 10, sort: 'newest' } }),
      api('/promotions').catch(() => ({ promotions: [] })),
    ])
      .then(([f, fl, l, promo]) => {
        setFeatured(f.products);
        setFlash(fl.products);
        setLatest(l.products);
        setPromotions(promo.promotions || []);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const hero = featured[0];
  const liveCombos = promotions.flatMap((p) => (p.combos || []).map((c) => ({ ...c, promoName: p.name })));
  const popularCats = categories.slice(0, 10);
  const dealItems = (flash.length ? flash : featured).slice(0, 5);

  return (
    <div className="home">
      {settings.apps?.maintenanceMode && (
        <div className="container">
          <div className="alert">{settings.apps.maintenanceMessage || 'The store is temporarily closed.'}</div>
        </div>
      )}

      <section className="container hero-wrap">
        <aside className="hero-cats">
          <div className="hero-cats-head">
            <strong>Categories</strong>
            <Link to="/shop">All</Link>
          </div>
          <nav className="hero-cats-list">
            {popularCats.map((c) => (
              <Link key={c._id} to={`/c/${c.slug}`} className="hero-cat-item">
                <span className="hero-cat-icon">
                  {c.image ? <img src={c.image} alt="" /> : <CategoryIcon name={c.icon} size={18} />}
                </span>
                <span className="hero-cat-name">{c.name}</span>
                <span className="hero-cat-count">{c.productCount || 0}</span>
              </Link>
            ))}
          </nav>
        </aside>

        <div className="hero-stage">
          <HeroCarousel
            carousel={settings.content.heroCarousel}
            fallback={{
              eyebrow: <> <Zap size={14} /> {heroCopy.eyebrow || 'Shop LakaBuy'}</>,
              title: heroCopy.title || 'Everything you need.',
              highlight: heroCopy.highlight || 'Better prices.',
              subtitle: heroCopy.subtitle,
              visual: hero ? (
                <Link to={`/p/${hero.slug}`} className="hero-product">
                  <img src={hero.images?.[0] || FALLBACK_IMG} alt={hero.name} />
                  <div className="hero-product-info">
                    <span>{hero.brand}</span>
                    <strong>{hero.name}</strong>
                    <em>{formatPrice(hero.price)}</em>
                  </div>
                </Link>
              ) : (
                <img src={logo} alt={settings.branding.siteName} className="hero-logo" />
              ),
            }}
          />
        </div>

        <aside className="hero-deals">
          <div className="hero-deals-head">
            <div>
              <strong>{flashDeal.title || "Today's deals"}</strong>
              {flashDeal.showCountdown !== false && (
                <span className="hero-deals-timer">{h}:{m}:{s}</span>
              )}
            </div>
            <Link to="/shop?flash=true" className="link-arrow">See all</Link>
          </div>
          <div className="hero-deals-list">
            {loading
              ? Array.from({ length: 5 }, (_, i) => <div key={i} className="skeleton deal-skel" />)
              : dealItems.map((p) => (
                <Link key={p._id} to={`/p/${p.slug}`} className="deal-row">
                  <img src={p.images?.[0] || FALLBACK_IMG} alt="" />
                  <div>
                    <strong>{p.name}</strong>
                    <span className="deal-price">
                      {formatPrice(p.price)}
                      {p.compareAtPrice > p.price && <s>{formatPrice(p.compareAtPrice)}</s>}
                    </span>
                  </div>
                </Link>
              ))}
            {!loading && dealItems.length === 0 && (
              <p className="muted small">Deals will appear here soon.</p>
            )}
          </div>
        </aside>
      </section>

      <section className="container perks">
        {[
          [Truck, 'Fast delivery', 'Same-day in Accra, 1–3 days nationwide'],
          [ShieldCheck, 'Genuine & warrantied', 'Sourced from trusted sellers'],
          [BadgeCheck, 'Secure payment', 'MoMo, card or pay on delivery'],
          [Headset, 'Real support', 'Talk to a human, 7 days a week'],
        ].map(([Icon, title, text]) => (
          <div className="perk" key={title}>
            <span className="perk-icon"><Icon size={20} /></span>
            <div>
              <strong>{title}</strong>
              <p>{text}</p>
            </div>
          </div>
        ))}
      </section>

      <div className="container">
        {error && <div className="alert">Couldn&apos;t load products: {error}. Is the API running?</div>}

        {liveCombos.length > 0 && (
          <Section
            title={promotions.length === 1 ? promotions[0].name : 'Promo combos'}
            subtitle="Bundle deals — pay less than buying each item alone"
          >
            <div className="product-grid">
              {liveCombos.map((c) => <ComboCard key={c._id} combo={c} />)}
            </div>
          </Section>
        )}

        {flashDeal.enabled !== false && (loading || flash.length > 0) && (
          <section className="flash">
            <div className="flash-head">
              <div className="flash-title">
                <Zap size={22} fill="currentColor" />
                <div>
                  <h2>{flashDeal.title || 'Flash deals'}</h2>
                  <p>{flashDeal.subtitle || 'Limited stock at these prices'}</p>
                </div>
              </div>
              {flashDeal.showCountdown !== false && (
                <div className="countdown">
                  <span>Ends in</span>
                  <b>{h}</b>:<b>{m}</b>:<b>{s}</b>
                </div>
              )}
              <Link to="/shop?flash=true" className="link-arrow light">
                See all <ArrowRight size={16} />
              </Link>
            </div>
            <Grid products={flash} loading={loading} count={10} />
          </section>
        )}

        <Section title="Featured picks" subtitle="Hand-picked by the LakaBuy team" link="/shop?featured=true">
          <Grid products={featured} loading={loading} />
        </Section>

        <section className="brand-strip">
          {['Apple', 'Samsung', 'Sony', 'HP', 'Dell', 'JBL', 'Canon', 'Google'].map((b) => (
            <Link key={b} to={`/shop?brand=${b}`}>{b}</Link>
          ))}
        </section>

        <Section title="Just arrived" subtitle="Fresh listings from sellers across Ghana" link="/shop">
          <Grid products={latest} loading={loading} />
        </Section>

        <section className="newsletter">
          <div>
            <h2>Get deals before everyone else</h2>
            <p>Join LakaBuy for early access to flash sales and new arrivals. No spam, ever.</p>
          </div>
          <form onSubmit={(e) => e.preventDefault()}>
            <input type="email" placeholder="Your email address" required />
            <button className="btn btn-primary">Subscribe</button>
          </form>
        </section>
      </div>
    </div>
  );
}
