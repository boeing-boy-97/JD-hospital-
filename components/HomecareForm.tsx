'use client';
import { useState } from 'react';
import { CheckCircle2, Loader2, AlertCircle } from 'lucide-react';

function getIstTomorrow(): string {
  return new Date(Date.now() + 86_400_000).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

export default function HomecareForm() {
  const [data, setData] = useState<Record<string, string>>({ service: 'doctor-visit' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ reference: string; demo?: boolean } | null>(null);
  const set = (k: string, v: string) => setData((prev) => ({ ...prev, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const r = await fetch('/api/homecare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const j = (await r.json().catch(() => ({}))) as { reference?: string; message?: string; demo?: boolean };
      if (!r.ok || !j.reference) throw new Error(j.message || 'Unable to send this request right now.');
      setDone({ reference: j.reference, demo: j.demo });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Unable to send this request right now.');
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className="form-card form-success">
        <CheckCircle2 />
        <h2>Home care request received.</h2>
        <p>
          Reference: <strong>{done.reference}</strong>
        </p>
        <p className="notice">Our JD Home Healthcare team will call you to confirm availability and visit timing.</p>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => {
            setDone(null);
            setData({ service: 'doctor-visit' });
          }}
        >
          Submit another request
        </button>
      </div>
    );
  }

  return (
    <form className="form-card" onSubmit={submit}>
      <span className="eyebrow">Request home care</span>
      <h2>Tell us what you need.</h2>
      <div className="form-grid">
        <div className="field">
          <label>Service</label>
          <select aria-label="Home care service" value={data.service} onChange={(e) => set('service', e.target.value)}>
            <option value="doctor-visit">Doctor visit</option>
            <option value="nursing">Nursing</option>
            <option value="physiotherapy">Physiotherapy</option>
            <option value="pathology">Pathology collection</option>
            <option value="equipment">Medical equipment</option>
          </select>
        </div>
        <div className="field">
          <label>Location</label>
          <input
            aria-label="Service location"
            minLength={3}
            value={data.location || ''}
            onChange={(e) => set('location', e.target.value)}
            required
          />
        </div>
        <div className="field">
          <label>Preferred date</label>
          <input
            aria-label="Preferred date"
            type="date"
            min={getIstTomorrow()}
            value={data.date || ''}
            onChange={(e) => set('date', e.target.value)}
            required
          />
        </div>
        <div className="field">
          <label>Preferred time</label>
          <input
            aria-label="Preferred time"
            type="time"
            value={data.time || ''}
            onChange={(e) => set('time', e.target.value)}
            required
          />
        </div>
        <div className="field">
          <label>Patient name</label>
          <input
            aria-label="Patient name"
            minLength={2}
            value={data.name || ''}
            onChange={(e) => set('name', e.target.value)}
            required
          />
        </div>
        <div className="field">
          <label>Phone</label>
          <input
            aria-label="Phone number"
            type="tel"
            placeholder="+91 98765 43210"
            value={data.phone || ''}
            onChange={(e) => set('phone', e.target.value)}
            required
          />
        </div>
        <div className="field full">
          <label>Email</label>
          <input
            aria-label="Email address"
            type="email"
            value={data.email || ''}
            onChange={(e) => set('email', e.target.value)}
          />
        </div>
        <div className="field full">
          <label>Additional information</label>
          <textarea
            aria-label="Additional information"
            maxLength={1000}
            rows={3}
            value={data.notes || ''}
            onChange={(e) => set('notes', e.target.value)}
          />
        </div>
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
            <Loader2 className="spin" /> Sending…
          </>
        ) : (
          'Request a callback'
        )}
      </button>
    </form>
  );
}

