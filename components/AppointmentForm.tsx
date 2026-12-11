'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import type { Doctor, Hospital, Specialty } from '@/lib/repositories';
import { db } from '@/lib/firebase';
import { handleFirestoreError, OperationType } from '@/lib/firestore-errors';
import { useFirebaseAuth } from '@/components/FirebaseProvider';
import {
  ArrowLeft,
  ArrowRight,
  Loader2,
  CalendarClock,
  AlertCircle,
  LockKeyhole,
  ShieldCheck,
} from 'lucide-react';

const steps = ['Care location', 'Specialist', 'Consultation', 'Date & time', 'Patient details', 'Review'];

const MOBILE_REGEX = /^(?:\+91)?[6-9]\d{9}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getIstDateOffset(days: number): string {
  const target = new Date(Date.now() + days * 86_400_000);
  return target.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

export default function AppointmentForm({
  hospitals,
  specialties,
  doctors,
}: {
  hospitals: Hospital[];
  specialties: Specialty[];
  doctors: Doctor[];
}) {
  const qs = useSearchParams();
  const router = useRouter();
  const { user, authReady, profileReady } = useFirebaseAuth();

  const presetDoctor = qs.get('doctor') || '';
  const presetHospital = qs.get('hospital') || '';
  const preset = doctors.find((d) => d.id === presetDoctor);

  const [step, setStep] = useState(0);
  const [data, setData] = useState<Record<string, string>>({
    hospital: presetHospital || preset?.hospital_id || hospitals[0]?.id || '',
    doctor: presetDoctor,
    specialty: preset?.specialty_id || specialties.find((s) => s.name === preset?.specialty)?.id || '',
    consultation_type: 'In-person',
    preferred_language: 'English',
    idempotency_key: crypto.randomUUID(),
  });
  const [slots, setSlots] = useState<string[]>([]);
  const [slotLoading, setSlotLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!authReady || !profileReady || !user?.emailVerified) return;
    let active = true;
    const uid = user.uid;

    async function prefillFromProfile() {
      try {
        const [pubSnap, privSnap] = await Promise.all([
          getDoc(doc(db, 'users', uid, 'public', 'profile')),
          getDoc(doc(db, 'users', uid, 'private', 'info')),
        ]);
        if (!active) return;
        const pub = pubSnap.exists() ? pubSnap.data() : null;
        const priv = privSnap.exists() ? privSnap.data() : null;
        const preferredHospitalId =
          !presetHospital && !preset?.hospital_id && priv?.preferredHospital
            ? hospitals.find((h) => h.name === priv.preferredHospital)?.id
            : undefined;

        setData((prev) => ({
          ...prev,
          full_name: prev.full_name || String(pub?.displayName || user?.displayName || ''),
          email: prev.email || String(priv?.email || user?.email || ''),
          mobile: prev.mobile || String(priv?.phone || ''),
          preferred_language: prev.preferred_language || String(priv?.preferredLanguage || 'English'),
          hospital: preferredHospitalId || prev.hospital,
        }));
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.GET, `users/${uid}`);
        } catch {
          // Logged for diagnostics; booking form still remains usable.
        }
      }
    }

    prefillFromProfile();
    return () => {
      active = false;
    };
  }, [authReady, profileReady, user, hospitals, presetHospital, preset]);

  const set = (k: string, v: string) => {
    setData((d) => {
      const nextState: Record<string, string> = { ...d, [k]: v };
      if (k === 'hospital' || k === 'specialty') {
        const nextHospital = k === 'hospital' ? v : d.hospital;
        const nextSpecialty = k === 'specialty' ? v : d.specialty;
        const stillMatches = doctors.some(
          (docItem) =>
            docItem.id === d.doctor &&
            (!nextHospital || !docItem.hospital_id || docItem.hospital_id === nextHospital) &&
            (!nextSpecialty || !docItem.specialty_id || docItem.specialty_id === nextSpecialty)
        );
        if (!stillMatches) {
          nextState.doctor = '';
          nextState.date = '';
          nextState.time = '';
          setSlots([]);
        }
      } else if (k === 'doctor') {
        nextState.date = '';
        nextState.time = '';
        setSlots([]);
      }
      return nextState;
    });
    setError('');
  };

  const selectedDoctor = doctors.find((d) => d.id === data.doctor);
  const availableDoctors = useMemo(
    () =>
      doctors.filter(
        (d) =>
          (!data.hospital || !d.hospital_id || d.hospital_id === data.hospital) &&
          (!data.specialty || !d.specialty_id || d.specialty_id === data.specialty)
      ),
    [doctors, data.hospital, data.specialty]
  );

  async function loadSlots(date: string) {
    setData((d) => ({ ...d, date, time: '' }));
    setError('');
    setSlots([]);
    if (!date) return;
    if (!data.doctor || !data.hospital) {
      setError('Choose a hospital and doctor before selecting a date.');
      return;
    }
    setSlotLoading(true);
    try {
      const r = await fetch(
        `/api/availability?doctor=${encodeURIComponent(data.doctor)}&hospital=${encodeURIComponent(data.hospital)}&date=${encodeURIComponent(date)}`
      );
      const j = (await r.json().catch(() => ({}))) as { slots?: string[]; message?: string };
      if (!r.ok) throw new Error(j.message || 'Could not load appointment times. Please retry.');
      setSlots(j.slots || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load appointment times. Please retry.');
    } finally {
      setSlotLoading(false);
    }
  }

  function next() {
    if (step === 0 && !data.hospital) {
      setError('Select a hospital location to continue.');
      return;
    }
    if (step === 1 && !data.doctor) {
      setError('Select a specialist doctor before continuing.');
      return;
    }
    if (step === 2 && !data.consultation_type) {
      setError('Choose a consultation type to continue.');
      return;
    }
    if (step === 3 && (!data.date || !data.time)) {
      setError('Choose both an appointment date and an available time slot.');
      return;
    }
    if (step === 4) {
      const cleanName = (data.full_name || '').trim();
      const cleanMobile = (data.mobile || '').replace(/[\s-]/g, '');
      const cleanEmail = (data.email || '').trim();
      if (cleanName.length < 2) {
        setError('Enter the patient’s full name (at least 2 characters).');
        return;
      }
      if (!MOBILE_REGEX.test(cleanMobile)) {
        setError('Enter a valid 10-digit Indian mobile number (e.g. 9876543210 or +919876543210).');
        return;
      }
      if (cleanEmail && !EMAIL_REGEX.test(cleanEmail)) {
        setError('Enter a valid email address or leave the email field blank.');
        return;
      }
    }
    setStep((s) => Math.min(5, s + 1));
    setError('');
  }

  async function submit() {
    if (!user || !user.emailVerified) {
      setError('Please sign in on the Patient Portal before confirming an appointment.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const idToken = await user.getIdToken();
      const r = await fetch('/api/appointments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify(data),
      });
      const j = (await r.json().catch(() => ({}))) as {
        appointmentId?: string;
        message?: string;
        details?: Record<string, string>;
      };
      if (!r.ok || !j.appointmentId) {
        throw new Error(j.message || 'Unable to complete your booking right now.');
      }

      const hospital = hospitals.find((h) => h.id === data.hospital);
      const doctor = doctors.find((d) => d.id === data.doctor);
      const specialty =
        specialties.find((s) => s.id === (data.specialty || doctor?.specialty_id)) ||
        specialties.find((s) => s.name === doctor?.specialty);

      const appointmentId = String(j.appointmentId);
      const normalizedPhone = String(data.mobile || '').replace(/[\s-]/g, '').slice(0, 24);
      const appointmentPayload: Record<string, unknown> = {
        appointmentNumber: appointmentId,
        patientUid: user.uid,
        patientName: String(data.full_name || user.displayName || 'Patient').trim().slice(0, 120),
        patientPhone: normalizedPhone,
        patientEmail: String(data.email || user.email || '').trim().slice(0, 200),
        hospitalId: String(data.hospital || '').slice(0, 120),
        hospitalName: String(hospital?.name || 'JD Hospital').slice(0, 160),
        doctorId: String(data.doctor || '').slice(0, 120),
        doctorName: String(doctor?.name || 'Specialist').slice(0, 160),
        consultationType: data.consultation_type,
        appointmentDate: String(data.date || '').slice(0, 20),
        appointmentTime: String(data.time || '').slice(0, 10),
        preferredLanguage: String(data.preferred_language || 'English').slice(0, 40),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (data.dob) appointmentPayload.dob = String(data.dob).slice(0, 20);
      if (data.gender) appointmentPayload.gender = String(data.gender).slice(0, 30);
      if (specialty?.id) appointmentPayload.specialtyId = specialty.id.slice(0, 120);
      if (specialty?.name || doctor?.specialty) {
        appointmentPayload.specialtyName = String(specialty?.name || doctor?.specialty).slice(0, 120);
      }
      if (data.reason?.trim()) appointmentPayload.reason = data.reason.trim().slice(0, 1000);

      try {
        await setDoc(doc(db, 'appointments', appointmentId), appointmentPayload);
      } catch (fsErr) {
        try {
          handleFirestoreError(fsErr, OperationType.CREATE, `appointments/${appointmentId}`);
        } catch {
          // Structured error logged.
        }
        throw new Error('Could not save your appointment to your account. Please try again.');
      }

      sessionStorage.setItem(
        'jd-appointment-confirmation',
        JSON.stringify({
          ...j,
          doctor: doctor?.name,
          hospital: hospital?.name,
          patient: data.full_name,
        })
      );
      router.push('/book-appointment/confirmation');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Unable to complete your booking.');
    } finally {
      setLoading(false);
    }
  }

  if (!authReady || (user && !profileReady)) {
    return (
      <div className="booking-shell">
        <div className="form-card booking-card">
          <div className="auth-loading">
            <Loader2 className="spin" />
            <span>Checking your patient session…</span>
          </div>
        </div>
      </div>
    );
  }

  if (!user || !user.emailVerified) {
    const returnQuery = qs.toString();
    const nextTarget = returnQuery ? `/book-appointment?${returnQuery}` : '/book-appointment';
    return (
      <div className="booking-shell">
        <div className="form-card booking-card">
          <span className="icon-box">
            <LockKeyhole />
          </span>
          <span className="eyebrow">Patient sign-in required</span>
          <h2>Sign in on the Patient Portal to book</h2>
          <p className="step-intro">
            To protect patient privacy and confirm real appointment slots, only signed-in patients
            with a verified Google account can book an appointment.
          </p>
          <div className="notice" style={{ marginTop: 18 }}>
            <ShieldCheck size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
            <strong>Patient-only sign-in:</strong> Once you sign in on the Patient Portal, your
            contact details are pre-filled and your booking is saved to your account.
          </div>
          <div className="booking-actions" style={{ marginTop: 24 }}>
            <Link href="/doctors" className="btn btn-secondary">
              <ArrowLeft size={16} /> Browse doctors
            </Link>
            <Link
              href={`/auth?next=${encodeURIComponent(nextTarget)}`}
              className="btn btn-primary"
            >
              Sign in on Patient Portal <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="booking-shell">
      <nav className="booking-progress" aria-label="Booking progress">
        {steps.map((x, i) => (
          <div key={x} className={i === step ? 'current' : i < step ? 'complete' : ''}>
            <span>{i < step ? '✓' : i + 1}</span>
            <small>{x}</small>
          </div>
        ))}
      </nav>
      <div className="form-card booking-card">
        <p className="eyebrow">
          Step {step + 1} of {steps.length} · Signed in as {user.email}
        </p>
        <h2>{steps[step]}</h2>
        <p className="step-intro">
          {
            [
              'Choose where you would like to receive care.',
              'Choose a specialty and clinician.',
              'Select how you would like to meet.',
              'Only currently available times are shown.',
              'Tell us who the appointment is for.',
              'Check the details before confirming.',
            ][step]
          }
        </p>

        {step === 0 && (
          <div className="choice-grid">
            {hospitals.map((h) => (
              <button
                key={h.id}
                type="button"
                className={'choice-card ' + (data.hospital === h.id ? 'selected' : '')}
                onClick={() => set('hospital', h.id)}
              >
                <strong>{h.name}</strong>
                <span>{h.city}</span>
                <small>{h.address}</small>
              </button>
            ))}
          </div>
        )}

        {step === 1 && (
          <div className="form-grid">
            <div className="field full">
              <label>
                Specialty <span>(optional)</span>
              </label>
              <select
                aria-label="Specialty"
                value={data.specialty || ''}
                onChange={(e) => set('specialty', e.target.value)}
              >
                <option value="">All specialties</option>
                {specialties.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field full">
              <label>Doctor</label>
              <select
                aria-label="Doctor"
                value={data.doctor || ''}
                onChange={(e) => set('doctor', e.target.value)}
                required
              >
                <option value="">Choose a doctor</option>
                {availableDoctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} — {d.specialty}
                  </option>
                ))}
              </select>
              {!availableDoctors.length && (
                <small>No doctors match this combination. Choose another specialty.</small>
              )}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="choice-grid two">
            {['In-person', 'Video consultation'].map((x) => (
              <button
                key={x}
                type="button"
                onClick={() => set('consultation_type', x)}
                className={'choice-card ' + (data.consultation_type === x ? 'selected' : '')}
              >
                <strong>{x}</strong>
                <span>
                  {x === 'In-person'
                    ? 'Visit your selected hospital'
                    : 'Connect from a private location'}
                </span>
              </button>
            ))}
          </div>
        )}

        {step === 3 && (
          <div>
            <div className="field">
              <label>Appointment date</label>
              <input
                aria-label="Appointment date"
                type="date"
                min={getIstDateOffset(1)}
                value={data.date || ''}
                onChange={(e) => loadSlots(e.target.value)}
              />
            </div>
            {data.date && (
              <div className="slot-section">
                <label>Available times</label>
                {slotLoading ? (
                  <div className="skeleton-row">
                    <span />
                    <span />
                    <span />
                  </div>
                ) : slots.length ? (
                  <div className="slot-grid">
                    {slots.map((x) => (
                      <button
                        type="button"
                        key={x}
                        onClick={() => set('time', x)}
                        className={'slot ' + (data.time === x ? 'selected' : '')}
                      >
                        {x}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="empty compact">
                    <CalendarClock />
                    <strong>No appointments available</strong>
                    <p>Try another date or clinician.</p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {step === 4 && (
          <div className="form-grid">
            <div className="field">
              <label>Full name</label>
              <input
                aria-label="Full name"
                value={data.full_name || ''}
                onChange={(e) => set('full_name', e.target.value)}
                autoComplete="name"
                required
              />
            </div>
            <div className="field">
              <label>Mobile number</label>
              <input
                aria-label="Mobile number"
                type="tel"
                value={data.mobile || ''}
                onChange={(e) => set('mobile', e.target.value)}
                autoComplete="tel"
                placeholder="+91 98765 43210"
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
                autoComplete="email"
              />
            </div>
            <div className="field">
              <label>Date of birth</label>
              <input
                aria-label="Date of birth"
                type="date"
                max={getIstDateOffset(0)}
                value={data.dob || ''}
                onChange={(e) => set('dob', e.target.value)}
              />
            </div>
            <div className="field">
              <label>Gender</label>
              <select
                aria-label="Gender"
                value={data.gender || ''}
                onChange={(e) => set('gender', e.target.value)}
              >
                <option value="">Prefer not to say</option>
                <option>Female</option>
                <option>Male</option>
                <option>Non-binary</option>
              </select>
            </div>
            <div className="field">
              <label>Preferred language</label>
              <select
                aria-label="Preferred language"
                value={data.preferred_language}
                onChange={(e) => set('preferred_language', e.target.value)}
              >
                <option>English</option>
                <option>Hindi</option>
                <option>Marathi</option>
              </select>
            </div>
            <div className="field full">
              <label>
                Reason for consultation <span>(optional)</span>
              </label>
              <textarea
                aria-label="Reason for consultation"
                rows={3}
                maxLength={1000}
                value={data.reason || ''}
                onChange={(e) => set('reason', e.target.value)}
              />
            </div>
          </div>
        )}

        {step === 5 && (
          <div>
            <div className="review-grid">
              <div>
                <span>Patient</span>
                <strong>{data.full_name}</strong>
              </div>
              <div>
                <span>Doctor</span>
                <strong>{selectedDoctor?.name}</strong>
              </div>
              <div>
                <span>Hospital</span>
                <strong>{hospitals.find((h) => h.id === data.hospital)?.name}</strong>
              </div>
              <div>
                <span>Date &amp; time</span>
                <strong>
                  {data.date} · {data.time}
                </strong>
              </div>
              <div>
                <span>Consultation</span>
                <strong>{data.consultation_type}</strong>
              </div>
              <div>
                <span>Mobile</span>
                <strong>{data.mobile}</strong>
              </div>
            </div>
            <div className="notice">
              <strong>Important:</strong> This request is pending until confirmed by the hospital. For
              urgent symptoms, use emergency services.
            </div>
          </div>
        )}

        {error && (
          <div className="form-error" role="alert">
            <AlertCircle />
            {error}
          </div>
        )}

        <div className="booking-actions">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={step === 0 || loading}
            onClick={() => setStep((s) => s - 1)}
          >
            <ArrowLeft size={16} /> Back
          </button>
          {step < 5 ? (
            <button type="button" className="btn btn-primary" onClick={next}>
              Continue <ArrowRight size={16} />
            </button>
          ) : (
            <button type="button" className="btn btn-primary" disabled={loading} onClick={submit}>
              {loading ? (
                <>
                  <Loader2 className="spin" size={16} /> Securing appointment…
                </>
              ) : (
                'Confirm appointment'
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
