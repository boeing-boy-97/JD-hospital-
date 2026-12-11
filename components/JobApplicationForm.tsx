'use client';
import { useState } from 'react';
import { CheckCircle2, Upload, Loader2, AlertCircle } from 'lucide-react';

export default function JobApplicationForm({ jobId, jobTitle }: { jobId: string; jobTitle: string }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [fileName, setFileName] = useState('');
  const [done, setDone] = useState<{ reference: string; demo?: boolean } | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError('');
    const form = new FormData(e.currentTarget);
    form.set('job_id', jobId);
    try {
      const r = await fetch('/api/job-applications', { method: 'POST', body: form });
      const j = (await r.json().catch(() => ({}))) as { reference?: string; message?: string; demo?: boolean };
      if (!r.ok || !j.reference) throw new Error(j.message || 'Application could not be submitted.');
      setDone({ reference: j.reference, demo: j.demo });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Application could not be submitted.');
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className="form-card form-success">
        <CheckCircle2 />
        <h2>Application received.</h2>
        <p>
          Reference: <strong>{done.reference}</strong>
        </p>
        <p className="notice">Thank you for applying to JD Hospital. Our talent team reviews applications securely.</p>
      </div>
    );
  }

  return (
    <form className="form-card aside-card" onSubmit={submit}>
      <span className="eyebrow">Apply securely</span>
      <h2 style={{ fontSize: '1.7rem' }}>{jobTitle}</h2>
      <div className="field">
        <label>Full name</label>
        <input aria-label="Full name" name="name" minLength={2} required />
      </div>
      <div className="field">
        <label>Email</label>
        <input aria-label="Email address" name="email" type="email" required />
      </div>
      <div className="field">
        <label>Phone</label>
        <input aria-label="Phone number" name="phone" type="tel" placeholder="+91 98765 43210" required />
      </div>
      <div className="field">
        <label>Resume</label>
        <label className="file-input">
          <Upload /> {fileName ? fileName : 'PDF or DOCX, up to 5 MB'}
          <input
            aria-label="Resume file"
            name="resume"
            type="file"
            accept=".pdf,.docx"
            onChange={(e) => setFileName(e.target.files?.[0]?.name || '')}
            required
          />
        </label>
      </div>
      <div className="field">
        <label>Cover letter</label>
        <textarea aria-label="Cover letter" name="cover_letter" rows={4} maxLength={2000} />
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
            Uploading…
          </>
        ) : (
          'Submit application'
        )}
      </button>
    </form>
  );
}

