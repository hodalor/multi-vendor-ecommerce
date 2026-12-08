import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Store, Upload } from 'lucide-react';
import { api, uploadFiles } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { GHANA_REGIONS } from '../lib/format';

const DOC_TYPES = [
  { type: 'business_registration', label: 'Business registration' },
  { type: 'proof_of_address', label: 'Proof of address / bank statement' },
  { type: 'national_id', label: 'National ID / Ghana Card' },
];

const empty = {
  shopName: '',
  tagline: '',
  about: '',
  phone: '',
  email: '',
  whatsapp: '',
  region: 'Greater Accra',
  city: '',
  address: '',
  businessType: 'individual',
  businessName: '',
  registrationNumber: '',
  bank: { preferredPayout: 'momo', momoNetwork: 'MTN', momoNumber: '', accountName: '', bankName: '', accountNumber: '' },
};

export default function Sell() {
  const { user, ready, refresh } = useAuth();
  const [form, setForm] = useState(empty);
  const [docs, setDocs] = useState([]);
  const [existing, setExisting] = useState(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');

  useEffect(() => {
    if (!user) return;
    setForm((f) => ({ ...f, phone: user.phone || '', email: user.email || '' }));
    api('/vendors/me/profile')
      .then((d) => setExisting(d.vendor))
      .catch(() => setExisting(null));
  }, [user]);

  if (!ready) return <div className="page-loader" />;
  if (!user) return <Navigate to="/login" replace state={{ from: '/sell' }} />;

  if (existing === undefined) return <div className="container"><div className="skeleton block" /></div>;

  if (existing) {
    return (
      <div className="container sell-page">
        <div className="card sell-status">
          <Store size={36} />
          <h1>Your seller application</h1>
          <p className={`status status-${existing.status}`}>{existing.status}</p>
          {existing.status === 'pending' && <p className="muted">Your seller account is under review. Documents are optional — you can upload them later for a verified checkmark.</p>}
          {existing.status === 'rejected' && <p className="muted">Reason: {existing.rejectionReason || 'Please update your details and resubmit.'}</p>}
          {existing.status === 'approved' && existing.kycStatus !== 'verified' && (
            <p className="muted">Account approved. Upload KYC docs from Seller hub → Shop profile to request a verified checkmark.</p>
          )}
          {existing.status === 'approved' && (
            <Link to="/seller" className="btn btn-primary">Open seller hub</Link>
          )}
          {existing.status === 'rejected' && (
            <button className="btn btn-outline" onClick={() => setExisting(null)}>Resubmit application</button>
          )}
        </div>
      </div>
    );
  }

  const set = (key, val) => setForm((f) => ({ ...f, [key]: val }));
  const setBank = (key, val) => setForm((f) => ({ ...f, bank: { ...f.bank, [key]: val } }));

  const uploadDoc = async (type, fileList) => {
    if (!fileList?.length) return;
    setBusy(true);
    setError('');
    try {
      const urls = await uploadFiles(fileList, 'kyc');
      setDocs((d) => [...d.filter((x) => x.type !== type), { type, label: type, url: urls[0] }]);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setOk('');
    try {
      const d = await api('/vendors/apply', { method: 'POST', body: { ...form, documents: docs } });
      setOk(d.message || 'Submitted');
      setExisting(d.vendor);
      refresh?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container sell-page">
      <header className="sell-hero">
        <h1>Sell on NOVABUY</h1>
        <p className="muted">Reach buyers across Ghana. Complete KYC — admins approve every seller before listing.</p>
      </header>

      <form className="card sell-form" onSubmit={submit}>
        {error && <div className="alert">{error}</div>}
        {ok && <div className="alert ok">{ok}</div>}

        <h3>Shop details</h3>
        <div className="form-row">
          <label>Shop name<input required value={form.shopName} onChange={(e) => set('shopName', e.target.value)} /></label>
          <label>Tagline<input value={form.tagline} onChange={(e) => set('tagline', e.target.value)} /></label>
        </div>
        <label>About<textarea rows={3} value={form.about} onChange={(e) => set('about', e.target.value)} /></label>
        <div className="form-row">
          <label>Phone<input required value={form.phone} onChange={(e) => set('phone', e.target.value)} /></label>
          <label>Email<input required type="email" value={form.email} onChange={(e) => set('email', e.target.value)} /></label>
          <label>WhatsApp<input value={form.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} /></label>
        </div>
        <div className="form-row">
          <label>Region
            <select value={form.region} onChange={(e) => set('region', e.target.value)}>
              {GHANA_REGIONS.map((r) => <option key={r}>{r}</option>)}
            </select>
          </label>
          <label>City<input required value={form.city} onChange={(e) => set('city', e.target.value)} /></label>
          <label>Address<input value={form.address} onChange={(e) => set('address', e.target.value)} /></label>
        </div>

        <h3>Business type</h3>
        <div className="form-row">
          <label>Type
            <select value={form.businessType} onChange={(e) => set('businessType', e.target.value)}>
              <option value="individual">Individual</option>
              <option value="registered_business">Registered business</option>
            </select>
          </label>
          <label>Business name<input value={form.businessName} onChange={(e) => set('businessName', e.target.value)} /></label>
          <label>Registration #<input value={form.registrationNumber} onChange={(e) => set('registrationNumber', e.target.value)} /></label>
        </div>

        <h3>KYC documents <em className="muted" style={{ fontWeight: 500 }}>(optional)</em></h3>
        <p className="muted small">
          Not required to open a seller account. If you upload registration, proof of address, or ID, admin will review them before awarding a verified checkmark.
        </p>
        <div className="doc-upload-grid">
          {DOC_TYPES.map((d) => (
            <label key={d.type} className="doc-upload">
              <Upload size={18} />
              <strong>{d.label}</strong>
              <span className="muted small">{docs.find((x) => x.type === d.type) ? 'Uploaded ✓' : 'Optional — choose file'}</span>
              <input type="file" accept="image/*,application/pdf" hidden onChange={(e) => uploadDoc(d.type, e.target.files)} />
            </label>
          ))}
        </div>

        <h3>Payout details</h3>
        <div className="form-row">
          <label>Preferred
            <select value={form.bank.preferredPayout} onChange={(e) => setBank('preferredPayout', e.target.value)}>
              <option value="momo">Mobile Money</option>
              <option value="bank">Bank</option>
            </select>
          </label>
          <label>MoMo network
            <select value={form.bank.momoNetwork} onChange={(e) => setBank('momoNetwork', e.target.value)}>
              <option>MTN</option><option>Telecel</option><option>AT</option>
            </select>
          </label>
          <label>MoMo number<input value={form.bank.momoNumber} onChange={(e) => setBank('momoNumber', e.target.value)} /></label>
        </div>
        <div className="form-row">
          <label>Account name<input value={form.bank.accountName} onChange={(e) => setBank('accountName', e.target.value)} /></label>
          <label>Bank name<input value={form.bank.bankName} onChange={(e) => setBank('bankName', e.target.value)} /></label>
          <label>Account number<input value={form.bank.accountNumber} onChange={(e) => setBank('accountNumber', e.target.value)} /></label>
        </div>

        <button className="btn btn-primary btn-lg" disabled={busy}>
          {busy ? 'Submitting…' : 'Submit for approval'}
        </button>
      </form>
    </div>
  );
}
