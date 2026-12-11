'use client';
import { useState } from 'react';
import { CheckCircle2, Loader2, AlertCircle } from 'lucide-react';

function getIstTomorrow(): string {
  return new Date(Date.now() + 86_400_000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

export default function PackageBookingForm({
  packageId,
  hospitalId,
  packageName,
}: {
  packageId: string;
  hospitalId: string;
  packageName: string;
}) {
  const [data, setData] = useState({ name: '', phone: '', email: '', preferred_date: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ reference: string; demo?: boolean } | null>(null);
  const set = (key: keyof typeof data, value: string) => setData((prev) => ({ ...prev, [key]: value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const r = await fetch('/api/package-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, package_id: packageId, hospital_id: hospitalId }),
      });
      const j = (await r.json().catch(() => ({}))) as { reference?: string; message?: string; demo?: boolean };
      if (!r.ok || !j.reference) throw new Error(j.message || 'Unable to submit this request.');
      setDone({ reference: j.reference, demo: j.demo });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to submit this request.');
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className="package-success">
        <CheckCircle2 />
        <h3>Package request received</h3>
        <p>
          Reference <strong>{done.reference}</strong>
        </p>
        <small>A care coordinator will confirm fasting instructions and reporting times.</small>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="package-booking">
      <h3>Request {packageName}</h3>
      <p>A care coordinator will confirm preparation and availability.</p>
      <div className="field">
        <label>Preferred date</label>
        <input
          aria-label="Preferred date"
          type="date"
          min={getIstTomorrow()}
          value={data.preferred_date}
          onChange={(e) => set('preferred_date', e.target.value)}
          required
        />
      </div>
      <div className="field">
        <label>Full name</label>
        <input
          aria-label="Full name"
          minLength={2}
          value={data.name}
          onChange={(e) => set('name', e.target.value)}
          autoComplete="name"
          required
        />
      </div>
      <div className="field">
        <label>Mobile number</label>
        <input
          aria-label="Mobile number"
          type="tel"
          inputMode="numeric"
          placeholder="98765 43210"
          value={data.phone}
          onChange={(e) => set('phone', e.target.value.replace(/[^+\d -]/g, ''))}
          autoComplete="tel"
          required
        />
      </div>
      <div className="field">
        <label>
          Email <span>(optional)</span>
        </label>
        <input
          aria-label="Email address"
          type="email"
          value={data.email}
          onChange={(e) => set('email', e.target.value)}
          autoComplete="email"
        />
      </div>
      {error && (
        <div className="form-error" role="alert">
          <AlertCircle />
          {error}
        </div>
      )}
      <button className="btn btn-primary" disabled={loading}>
        {loading ? (
          <>
            <Loader2 className="spin" />
            Submitting…
          </>
        ) : (
          'Request package'
        )}
      </button>
    </form>
  );
}

