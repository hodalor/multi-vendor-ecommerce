import { Link } from 'react-router-dom';
import { useCategories } from '../lib/useCategories';
import { useSettings } from '../context/SettingsContext';

function socialHref(kind, raw) {
  const value = String(raw || '').trim();
  if (!value) return '';
  if (/^https?:\/\//i.test(value)) return value;
  if (/^(www\.)?(facebook|instagram|tiktok|x|twitter|wa\.me|whatsapp)\./i.test(value)) {
    return `https://${value.replace(/^\/\//, '')}`;
  }
  if (kind === 'whatsapp') {
    let digits = value.replace(/\D/g, '');
    if (digits.startsWith('0')) digits = `233${digits.slice(1)}`;
    return digits ? `https://wa.me/${digits}` : '';
  }
  const handle = value.replace(/^@/, '').replace(/\/+$/, '');
  if (!handle) return '';
  if (kind === 'facebook') return `https://facebook.com/${handle}`;
  if (kind === 'instagram') return `https://instagram.com/${handle}`;
  if (kind === 'tiktok') return `https://www.tiktok.com/@${handle}`;
  if (kind === 'x') return `https://x.com/${handle}`;
  return value;
}

function iconProps(size = 18) {
  return { width: size, height: size, viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': true };
}

function WhatsAppIcon() {
  return (
    <svg {...iconProps()}>
      <path d="M12.04 2C6.5 2 2 6.37 2 11.78c0 1.72.46 3.4 1.34 4.88L2 22l5.5-1.44a10.2 10.2 0 0 0 4.54 1.05h.01c5.54 0 10.04-4.37 10.04-9.78C22.09 6.37 17.58 2 12.04 2zm5.85 13.98c-.25.7-1.45 1.28-2.02 1.36-.52.07-1.18.1-1.9-.12-.44-.13-1-.32-1.72-.63-3.03-1.3-5-4.33-5.15-4.53-.15-.2-1.23-1.63-1.23-3.11 0-1.48.78-2.2 1.05-2.5.27-.3.6-.37.8-.37h.57c.18 0 .43-.07.67.51.25.6.84 2.07.92 2.22.07.15.12.32.02.52-.1.2-.15.32-.3.5-.15.17-.31.39-.44.52-.15.15-.3.31-.13.6.17.3.76 1.25 1.63 2.02 1.12 1 2.07 1.31 2.36 1.46.3.15.47.12.64-.07.18-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.72.81 2.01.96.3.15.5.22.57.35.07.12.07.72-.18 1.42z" />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg {...iconProps()}>
      <path d="M14.5 8.5V6.8c0-.7.5-1.3 1.3-1.3H17V3h-2.2C12.4 3 11 4.6 11 6.7v1.8H9v2.7h2V21h3.5v-9.8h2.4l.4-2.7h-2.8z" />
    </svg>
  );
}

function InstagramIcon() {
  return (
    <svg {...iconProps()} fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function XIcon() {
  return (
    <svg {...iconProps()}>
      <path d="M14.7 10.3 21.2 3h-1.7l-5.6 6.3L9.4 3H3.8l6.9 9.7L3.8 21h1.7l6-6.8 4.8 6.8h5.6l-7.2-10.7zm-2.1 2.4-.7-1-5.5-7.6h2.4l4.4 6.1.7 1 5.8 8H17l-4.4-6.5z" />
    </svg>
  );
}

function TikTokIcon() {
  return (
    <svg {...iconProps()}>
      <path d="M14.5 3c.4 2.6 1.9 4.4 4.5 4.7v3.1c-1.5 0-2.9-.5-4.1-1.3v6.6c0 3.3-2.6 5.9-5.9 5.9S3.1 19.4 3.1 16.1 5.7 10.2 9 10.2c.4 0 .8 0 1.2.1v3.3c-.4-.1-.8-.2-1.2-.2-1.6 0-2.9 1.3-2.9 2.9s1.3 2.9 2.9 2.9 2.9-1.3 2.9-2.9V3h2.6z" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#34A853" d="M3.6 20.8V3.2c0-.7.4-1.1 1-1.3l10 10-10 10c-.6-.2-1-.6-1-1.1z" />
      <path fill="#FBBC04" d="m14.6 12 2.7-2.7 3.4 1.9c.8.5.8 1.6 0 2.1l-3.4 1.9L14.6 12z" />
      <path fill="#EA4335" d="M4.6 1.9 14.6 12 12.3 14.3 4.6 1.9z" />
      <path fill="#4285F4" d="m4.6 22.1 7.7-12.4L14.6 12l-10 10.1z" />
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M16.7 12.6c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.2-2.8.9-3.5.9s-1.8-.8-3-.8c-1.5 0-3 .9-3.8 2.3-1.6 2.8-.4 7 1.2 9.3.8 1.1 1.7 2.4 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3 .7 2-1.1 2.8-2.2c.9-1.3 1.2-2.5 1.2-2.6-.1 0-2.4-.9-2.4-3.9zM14.8 5.8c.6-.8 1.1-1.9.9-3-.9 0-2 .6-2.7 1.4-.6.7-1.2 1.8-.9 2.9 1 .1 2-.5 2.7-1.3z" />
    </svg>
  );
}

const SOCIALS = [
  ['whatsapp', 'WhatsApp', WhatsAppIcon],
  ['facebook', 'Facebook', FacebookIcon],
  ['instagram', 'Instagram', InstagramIcon],
  ['tiktok', 'TikTok', TikTokIcon],
  ['x', 'X', XIcon],
];

export default function Footer() {
  const categories = useCategories();
  const { settings, logo } = useSettings();
  const { branding, content } = settings;
  const f = content.footer || {};
  const methods = settings.payments.methods || [];
  const apps = settings.apps || {};
  const socials = SOCIALS.map(([key, label, Icon]) => ({ key, label, Icon, href: socialHref(key, f[key]) })).filter((s) => s.href);

  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <Link to="/" className="brand brand-light">
            <img src={logo} alt={branding.siteName} />
            <span>{branding.siteName}</span>
          </Link>
          <p>{f.about || branding.tagline}</p>
          {methods.length > 0 && (
            <div className="pay-badges">
              {methods.map((m) => <span key={m.key}>{m.label}</span>)}
            </div>
          )}
          {socials.length > 0 && (
            <div className="footer-social">
              {socials.map(({ key, label, Icon, href }) => (
                <a key={key} href={href} target="_blank" rel="noreferrer" aria-label={label} title={label}>
                  <Icon />
                </a>
              ))}
            </div>
          )}
          {(apps.androidUrl || apps.iosUrl) && (
            <div className="footer-apps">
              {apps.androidUrl && (
                <a className="store-badge" href={apps.androidUrl} target="_blank" rel="noreferrer">
                  <PlayIcon />
                  <span><small>GET IT ON</small>Google Play</span>
                </a>
              )}
              {apps.iosUrl && (
                <a className="store-badge" href={apps.iosUrl} target="_blank" rel="noreferrer">
                  <AppleIcon />
                  <span><small>Download on the</small>App Store</span>
                </a>
              )}
            </div>
          )}
        </div>
        <div>
          <h4>Shop</h4>
          {categories.slice(0, 6).map((c) => (
            <Link key={c._id} to={`/c/${c.slug}`}>{c.name}</Link>
          ))}
        </div>
        <div>
          <h4>Help</h4>
          <Link to="/account">Track my order</Link>
          {content.pages?.map((p) => (
            <Link key={p.slug} to={`/pages/${p.slug}`}>{p.title}</Link>
          ))}
          {content.faqs?.length > 0 && <Link to="/faq">FAQs</Link>}
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
          <Link to="/delete">Delete account</Link>
        </div>
        <div>
          <h4>Contact</h4>
          {f.phone && <a href={`tel:${f.phone.replace(/\s/g, '')}`}>{f.phone}</a>}
          {f.email && <a href={`mailto:${f.email}`}>{f.email}</a>}
          {f.address && <span>{f.address}</span>}
          {f.hours && <span>{f.hours}</span>}
        </div>
      </div>
      <div className="container footer-bottom">
        <span>© {new Date().getFullYear()} {branding.siteName}. All rights reserved.</span>
        <span>
          {content.pages?.find((p) => p.slug === 'privacy') && <Link to="/pages/privacy">Privacy</Link>}
          {content.pages?.find((p) => p.slug === 'terms') && <> · <Link to="/pages/terms">Terms</Link></>}
        </span>
      </div>
    </footer>
  );
}
