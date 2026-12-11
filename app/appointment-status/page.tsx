'use client';

import { useState } from 'react';
import Link from 'next/link';
import { doc, getDoc } from 'firebase/firestore';
import { Search, Loader2, ShieldCheck } from 'lucide-react';
import { db } from '@/lib/firebase';
import { useFirebaseAuth } from '@/components/FirebaseProvider';

export default function Page() {
  const { user } = useFirebaseAuth();
  const [id, setId] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{
    appointment: {
      appointment_number: string;
      status: string;
      appointment_date: string;
      appointment_time: string;
      doctor: string;
      hospital: string;
    };
    demo?: boolean;
  } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    setResult(null);

    const cleanId = id.trim().toUpperCase();
    const cleanPhone = phone.replace(/[\s-]/g, '');

    try {
      if (user?.emailVerified && /^APT-\d{4}-\d{6}$/.test(cleanId)) {
        try {
          const snap = await getDoc(doc(db, 'appointments', cleanId));
          if (snap.exists()) {
            const apt = snap.data();
            const storedPhone = String(apt.patientPhone || '').replace(/[\s-]/g, '');
            const matchesPhone =
              storedPhone === cleanPhone ||
              storedPhone.replace(/^\+91/, '') === cleanPhone.replace(/^\+91/, '');
            if (matchesPhone) {
              setResult({
                appointment: {
                  appointment_number: String(apt.appointmentNumber || cleanId),
                  status: String(apt.status || 'pending'),
                  appointment_date: String(apt.appointmentDate || ''),
                  appointment_time: String(apt.appointmentTime || ''),
                  doctor: String(apt.doctorName || 'Specialist'),
                  hospital: String(apt.hospitalName || 'JD Hospital'),
                },
              });
              setLoading(false);
              return;
            }
          }
        } catch {
          // Fall back to API check below.
        }
      }

      const r = await fetch('/api/appointment-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ appointment_id: cleanId, phone }),
      });
      const j = (await r.json().catch(() => ({}))) as {
        appointment?: {
          appointment_number: string;
          status: string;
          appointment_date: string;
          appointment_time: string;
          doctor: string;
          hospital: string;
        };
        demo?: boolean;
        message?: string;
      };
      if (!r.ok || !j.appointment) throw new Error(j.message || 'Unable to check status.');
      setResult({ appointment: j.appointment, demo: j.demo });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to check status.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <section className="page-hero compact">
        <div className="container">
          <span className="eyebrow">Private appointment lookup</span>
          <h1>Check appointment status.</h1>
          <p>Use your appointment reference and the mobile number supplied during booking.</p>
        </div>
      </section>
      <section className="section section-tint">
        <div className="container" style={{ maxWidth: 700 }}>
          <form className="form-card" onSubmit={submit}>
            <ShieldCheck className="form-hero-icon" />
            <div className="form-grid">
              <div className="field">
                <label>Appointment ID</label>
                <input
                  aria-label="Appointment ID"
                  value={id}
                  onChange={(e) => setId(e.target.value)}
                  placeholder="APT-2026-004821"
                  required
                />
              </div>
              <div className="field">
                <label>Mobile number</label>
                <input
                  aria-label="Mobile number"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="98765 43210"
                  required
                />
              </div>
            </div>
            {error && (
              <div className="form-error" role="alert">
                {error}
              </div>
            )}
            <div className="auth-form-actions" style={{ marginTop: 18 }}>
              <button className="btn btn-primary" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="spin" />
                    Checking…
                  </>
                ) : (
                  <>
                    <Search />
                    Check status
                  </>
                )}
              </button>
              <Link href="/auth" className="btn btn-secondary">
                View in Patient Portal
              </Link>
            </div>
          </form>
          {result && (
            <div className="status-result" aria-live="polite">
              <span className={`status-pill ${result.appointment.status}`}>
                {result.appointment.status}
              </span>
              <h2>{result.appointment.appointment_number}</h2>
              <dl>
                <div>
                  <dt>Doctor</dt>
                  <dd>{result.appointment.doctor}</dd>
                </div>
                <div>
                  <dt>Hospital</dt>
                  <dd>{result.appointment.hospital}</dd>
                </div>
                <div>
                  <dt>Date</dt>
                  <dd>{result.appointment.appointment_date}</dd>
                </div>
                <div>
                  <dt>Time</dt>
                  <dd>{result.appointment.appointment_time}</dd>
                </div>
              </dl>
              {result.demo && (
                <p className="notice">
                  Sign in on the{' '}
                  <Link href="/auth" className="auth-inline-link">
                    Patient Portal
                  </Link>{' '}
                  to view live appointment bookings saved to your account.
                </p>
              )}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
