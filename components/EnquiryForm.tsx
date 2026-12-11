'use client';
import { useState } from 'react';
import { CheckCircle2, Loader2, AlertCircle } from 'lucide-react';

export default function EnquiryForm({
  type = 'general',
  title = 'Send an enquiry',
}: {
  type?: 'general' | 'international' | 'insurance' | 'homecare';
  title?: string;
}) {
  const [data, setData] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ reference: string; demo?: boolean } | null>(null);
  const set = (k: string, v: string) => setData((prev) => ({ ...prev, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const r = await fetch('/api/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, enquiry_type: type }),
      });
      const j = (await r.json().catch(() => ({}))) as { reference?: string; message?: string; demo?: boolean };
      if (!r.ok || !j.reference) throw new Error(j.message || 'Unable to submit enquiry right now.');
      setDone({ reference: j.reference, demo: j.demo });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Unable to submit enquiry right now.');
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className="form-card form-success">
        <CheckCircle2 />
        <span className="eyebrow">Enquiry received</span>
        <h2>Thank you. We’ll be in touch.</h2>
        <p>
          Your reference is <strong>{done.reference}</strong>.
        </p>
        <p className="notice">Our care coordination desk will follow up using the contact details provided.</p>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => {
            setDone(null);
            setData({});
          }}
        >
          Send another enquiry
        </button>
      </div>
    );
  }

  return (
    <form className="form-card" onSubmit={submit}>
      <span className="eyebrow">We’re here to help</span>
      <h2>{title}</h2>
      <div className="form-grid">
        <div className="field">
          <label>Full name</label>
          <input
            aria-label="Full name"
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
        <div className="field">
          <label>Email</label>
          <input
            aria-label="Email address"
            type="email"
            value={data.email || ''}
            onChange={(e) => set('email', e.target.value)}
          />
        </div>
        <div className="field">
          <label>Subject</label>
          <input
            aria-label="Enquiry subject"
            minLength={2}
            value={data.subject || ''}
            onChange={(e) => set('subject', e.target.value)}
            required
          />
        </div>
        <div className="field full">
          <label>How can we help?</label>
          <textarea
            aria-label="How can we help?"
            rows={5}
            minLength={10}
            maxLength={2000}
            value={data.message || ''}
            onChange={(e) => set('message', e.target.value)}
            required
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
            <Loader2 className="spin" /> Sending securely…
          </>
        ) : (
          'Submit enquiry'
        )}
      </button>
    </form>
  );
}

