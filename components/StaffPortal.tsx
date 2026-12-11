'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Loader2,
  LogOut,
  Menu,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, logOut, signInWithGoogle } from '@/lib/firebase';
import { handleFirestoreError, OperationType } from '@/lib/firestore-errors';
import { normalizeStaffKey, useFirebaseAuth } from '@/components/FirebaseProvider';
import { BrandMark } from '@/components/SiteShell';
import { hospitals as hospitalList, specialties as specialtyList } from '@/lib/data';

interface StaffAppointment {
  id: string;
  appointmentNumber: string;
  patientUid: string;
  patientName: string;
  patientPhone: string;
  patientEmail: string;
  dob?: string;
  gender?: string;
  hospitalName: string;
  specialtyName?: string;
  doctorName: string;
  consultationType: string;
  appointmentDate: string;
  appointmentTime: string;
  preferredLanguage?: string;
  reason?: string;
  staffNotes?: string;
  status: string;
}

interface PatientRecord {
  userId: string;
  displayName: string;
  role: string;
  email: string;
  phone: string;
  preferredHospital: string;
  preferredLanguage: string;
}

interface StaffAccessRecord {
  staffKey: string;
  email: string;
  fullName: string;
  role: 'doctor' | 'staff';
  department: string;
  hospitalName: string;
  status: 'active' | 'suspended';
  grantedBy: string;
}

function logFirestoreIssue(err: unknown, op: OperationType, path: string, fallback: string): string {
  try {
    handleFirestoreError(err, op, path);
  } catch {
    // Structured diagnostic logged.
  }
  return fallback;
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.08.72-2.46 1.15-4.22 1.15-3.24 0-5.99-2.19-6.97-5.13H1.02v3.14C3.03 21.14 7.19 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.03 14.01A7.19 7.19 0 0 1 4.65 12c0-.7.13-1.38.38-2.01V6.85H1.02A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.02 5.15l4.01-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.19 0 3.03 2.86 1.02 6.85l4.01 3.14C6.01 6.94 8.76 4.75 12 4.75Z"
      />
    </svg>
  );
}

export default function StaffPortal() {
  const { user, authReady, isOwner, isAdmin, isStaff, staffRole, adminChecked } =
    useFirebaseAuth();

  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState('');
  const [dataNotice, setDataNotice] = useState('');

  const [appointments, setAppointments] = useState<StaffAppointment[]>([]);
  const [patients, setPatients] = useState<PatientRecord[]>([]);
  const [staffMembers, setStaffMembers] = useState<StaffAccessRecord[]>([]);

  const [aptSearch, setAptSearch] = useState('');
  const [patientSearch, setPatientSearch] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);

  // Owner-only staff grant form
  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<'doctor' | 'staff'>('doctor');
  const [newDept, setNewDept] = useState(specialtyList[0]?.name || 'Cardiac Sciences');
  const [newHospital, setNewHospital] = useState(hospitalList[0]?.name || 'JD Hospital, Nagpur');
  const [granting, setGranting] = useState(false);
  const [staffError, setStaffError] = useState('');
  const [staffNotice, setStaffNotice] = useState('');
  const [confirmRevokeKey, setConfirmRevokeKey] = useState<string | null>(null);

  const loadClinicalData = useCallback(async () => {
    if (!user?.emailVerified || !isStaff) return;
    setLoadingData(true);
    setDataError('');

    try {
      const aptSnap = await getDocs(query(collection(db, 'appointments'), limit(100)));
      const aptRows: StaffAppointment[] = aptSnap.docs
        .map((d) => {
          const x = d.data();
          return {
            id: d.id,
            appointmentNumber: String(x.appointmentNumber || d.id),
            patientUid: String(x.patientUid || ''),
            patientName: String(x.patientName || 'Patient'),
            patientPhone: String(x.patientPhone || ''),
            patientEmail: String(x.patientEmail || ''),
            dob: x.dob ? String(x.dob) : undefined,
            gender: x.gender ? String(x.gender) : undefined,
            hospitalName: String(x.hospitalName || 'JD Hospital'),
            specialtyName: x.specialtyName ? String(x.specialtyName) : undefined,
            doctorName: String(x.doctorName || 'Specialist'),
            consultationType: String(x.consultationType || 'In-person'),
            appointmentDate: String(x.appointmentDate || ''),
            appointmentTime: String(x.appointmentTime || ''),
            preferredLanguage: x.preferredLanguage ? String(x.preferredLanguage) : undefined,
            reason: x.reason ? String(x.reason) : undefined,
            staffNotes: x.staffNotes ? String(x.staffNotes) : '',
            status: String(x.status || 'pending'),
          };
        })
        .sort((a, b) => b.appointmentDate.localeCompare(a.appointmentDate));
      setAppointments(aptRows);
    } catch (err) {
      setDataError(
        logFirestoreIssue(
          err,
          OperationType.LIST,
          'appointments',
          'Could not load appointment queue.'
        )
      );
    }

    try {
      const [pubSnap, privSnap] = await Promise.all([
        getDocs(query(collectionGroup(db, 'public'), limit(100))),
        getDocs(query(collectionGroup(db, 'private'), limit(100))),
      ]);
      const map = new Map<string, PatientRecord>();
      pubSnap.docs.forEach((d) => {
        const x = d.data();
        const uid = String(x.userId || '');
        if (!uid) return;
        map.set(uid, {
          userId: uid,
          displayName: String(x.displayName || 'Patient'),
          role: String(x.role || 'patient'),
          email: '',
          phone: '',
          preferredHospital: '',
          preferredLanguage: 'English',
        });
      });
      privSnap.docs.forEach((d) => {
        const x = d.data();
        const uid = String(x.userId || '');
        if (!uid) return;
        const existing = map.get(uid) || {
          userId: uid,
          displayName: String(x.email || 'Patient').split('@')[0],
          role: 'patient',
          email: '',
          phone: '',
          preferredHospital: '',
          preferredLanguage: 'English',
        };
        map.set(uid, {
          ...existing,
          email: String(x.email || existing.email),
          phone: String(x.phone || existing.phone),
          preferredHospital: String(x.preferredHospital || existing.preferredHospital),
          preferredLanguage: String(x.preferredLanguage || existing.preferredLanguage),
        });
      });
      setPatients(Array.from(map.values()));
    } catch (err) {
      setDataError((prev) =>
        prev ||
        logFirestoreIssue(
          err,
          OperationType.LIST,
          'users/private',
          'Could not load registered patient records.'
        )
      );
    }

    if (isOwner) {
      try {
        const staffSnap = await getDocs(query(collection(db, 'staff_access'), limit(100)));
        setStaffMembers(
          staffSnap.docs.map((d) => {
            const x = d.data();
            return {
              staffKey: String(x.staffKey || d.id),
              email: String(x.email || ''),
              fullName: String(x.fullName || ''),
              role: x.role === 'doctor' ? 'doctor' : 'staff',
              department: String(x.department || ''),
              hospitalName: String(x.hospitalName || ''),
              status: x.status === 'suspended' ? 'suspended' : 'active',
              grantedBy: String(x.grantedBy || ''),
            };
          })
        );
      } catch (err) {
        setStaffError(
          logFirestoreIssue(
            err,
            OperationType.LIST,
            'staff_access',
            'Could not load authorised staff roster.'
          )
        );
      }
    }

    setLoadingData(false);
  }, [user, isStaff, isOwner]);

  useEffect(() => {
    if (!authReady || !adminChecked || !user || !isStaff) return;
    const timer = setTimeout(() => {
      void loadClinicalData();
    }, 0);
    return () => clearTimeout(timer);
  }, [authReady, adminChecked, user, isStaff, loadClinicalData]);

  async function handleGoogleSignIn() {
    setSigningIn(true);
    setAuthError('');
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(
        err instanceof Error && !err.message.startsWith('Firebase:')
          ? err.message
          : 'Unable to complete Google sign-in right now.'
      );
    } finally {
      setSigningIn(false);
    }
  }

  async function updateAppointment(
    apt: StaffAppointment,
    patch: Partial<Pick<StaffAppointment, 'status' | 'appointmentDate' | 'appointmentTime' | 'staffNotes'>>
  ) {
    setDataError('');
    setDataNotice('');
    const nextStatus = patch.status ?? apt.status;
    const nextDate = patch.appointmentDate ?? apt.appointmentDate;
    const nextTime = patch.appointmentTime ?? apt.appointmentTime;
    const nextNotes = (patch.staffNotes ?? apt.staffNotes ?? '').slice(0, 1000);

    const before = appointments;
    setAppointments((prev) =>
      prev.map((row) =>
        row.id === apt.id
          ? {
              ...row,
              status: nextStatus,
              appointmentDate: nextDate,
              appointmentTime: nextTime,
              staffNotes: nextNotes,
            }
          : row
      )
    );

    try {
      await updateDoc(doc(db, 'appointments', apt.id), {
        status: nextStatus,
        appointmentDate: nextDate,
        appointmentTime: nextTime.slice(0, 5),
        staffNotes: nextNotes,
        updatedAt: serverTimestamp(),
      });
      setDataNotice(`Updated ${apt.appointmentNumber} (${nextStatus}).`);
    } catch (err) {
      setAppointments(before);
      setDataError(
        logFirestoreIssue(
          err,
          OperationType.UPDATE,
          `appointments/${apt.id}`,
          'Unable to update this appointment. Completed/cancelled records can only be reopened by the owner.'
        )
      );
    }
  }

  async function grantStaffAccess(e: React.FormEvent) {
    e.preventDefault();
    if (!isOwner || !user?.email) return;

    const cleanEmail = newEmail.trim().toLowerCase().slice(0, 200);
    const cleanName = newName.trim().slice(0, 120);
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setStaffError('Enter a valid Google email address for the doctor or staff member.');
      return;
    }
    if (cleanName.length < 2) {
      setStaffError('Enter the full name of the doctor or staff member.');
      return;
    }

    const staffKey = normalizeStaffKey(cleanEmail);
    setGranting(true);
    setStaffError('');
    setStaffNotice('');

    try {
      await setDoc(doc(db, 'staff_access', staffKey), {
        staffKey,
        email: cleanEmail,
        fullName: cleanName,
        role: newRole,
        department: newDept.slice(0, 120),
        hospitalName: newHospital.slice(0, 160),
        status: 'active',
        grantedBy: user.email.toLowerCase().slice(0, 200),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNewEmail('');
      setNewName('');
      setStaffNotice(`Authorised ${cleanName} (${newRole}) for Doctor & Staff Portal access.`);
      await loadClinicalData();
    } catch (err) {
      setStaffError(
        logFirestoreIssue(
          err,
          OperationType.WRITE,
          `staff_access/${staffKey}`,
          'Only the hospital owner can grant Doctor & Staff access.'
        )
      );
    } finally {
      setGranting(false);
    }
  }

  async function toggleStaffStatus(member: StaffAccessRecord) {
    if (!isOwner || !user?.email) return;
    const nextStatus = member.status === 'active' ? 'suspended' : 'active';
    setStaffError('');
    try {
      await updateDoc(doc(db, 'staff_access', member.staffKey), {
        status: nextStatus,
        grantedBy: user.email.toLowerCase().slice(0, 200),
        updatedAt: serverTimestamp(),
      });
      setStaffMembers((prev) =>
        prev.map((m) => (m.staffKey === member.staffKey ? { ...m, status: nextStatus } : m))
      );
      setStaffNotice(`${member.fullName} is now ${nextStatus}.`);
    } catch (err) {
      setStaffError(
        logFirestoreIssue(
          err,
          OperationType.UPDATE,
          `staff_access/${member.staffKey}`,
          'Unable to update staff status.'
        )
      );
    }
  }

  async function revokeStaffAccess(member: StaffAccessRecord) {
    if (!isOwner) return;
    setStaffError('');
    setConfirmRevokeKey(null);
    try {
      await deleteDoc(doc(db, 'staff_access', member.staffKey));
      setStaffMembers((prev) => prev.filter((m) => m.staffKey !== member.staffKey));
      setStaffNotice(`Removed portal access for ${member.email}.`);
    } catch (err) {
      setStaffError(
        logFirestoreIssue(
          err,
          OperationType.DELETE,
          `staff_access/${member.staffKey}`,
          'Unable to revoke staff access.'
        )
      );
    }
  }

  const filteredAppointments = useMemo(() => {
    const q = aptSearch.trim().toLowerCase();
    if (!q) return appointments;
    return appointments.filter((a) =>
      `${a.appointmentNumber} ${a.patientName} ${a.patientPhone} ${a.patientEmail} ${a.doctorName} ${a.hospitalName}`
        .toLowerCase()
        .includes(q)
    );
  }, [appointments, aptSearch]);

  const filteredPatients = useMemo(() => {
    const q = patientSearch.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter((p) =>
      `${p.displayName} ${p.email} ${p.phone} ${p.preferredHospital}`.toLowerCase().includes(q)
    );
  }, [patients, patientSearch]);

  if (!authReady || !adminChecked) {
    return (
      <section className="auth-shell is-admin-login">
        <div className="container" style={{ maxWidth: 640 }}>
          <div className="auth-card">
            <div className="auth-loading">
              <Loader2 className="spin" />
              <span>Verifying clinical portal access…</span>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (!user) {
    return (
      <section className="auth-shell is-admin-login">
        <div className="container auth-admin-topbar">
          <Link href="/" className="logo">
            <BrandMark />
            <span className="logo-text">
              JD HOSPITAL<small>DOCTOR &amp; STAFF PORTAL</small>
            </span>
          </Link>
          <div className="auth-admin-top-links">
            <Link href="/auth" className="btn btn-ghost">
              Patient sign in
            </Link>
            <Link href="/" className="btn btn-secondary">
              <ArrowLeft size={16} /> Back to website
            </Link>
          </div>
        </div>

        <div className="container auth-grid">
          <div className="auth-narrative">
            <div className="auth-copy">
              <span className="eyebrow">Restricted clinical portal</span>
              <h1>Doctor &amp; Staff Workspace.</h1>
              <p>
                Authorised doctors, nurses, and care coordinators sign in here to review patient
                profiles and manage booked consultations. Access is controlled strictly by the
                hospital owner.
              </p>
            </div>

            <div className="auth-pillars">
              <div>
                <span className="auth-pillar-icon">
                  <ShieldCheck size={18} />
                </span>
                <span>
                  <strong>Owner-controlled clinical access</strong>
                  <small>
                    Only accounts explicitly granted by the hospital owner can view patient records.
                  </small>
                </span>
              </div>
              <div>
                <span className="auth-pillar-icon">
                  <Stethoscope size={18} />
                </span>
                <span>
                  <strong>Live patient &amp; booking queue</strong>
                  <small>
                    Inspect patient contact details, consultation reasons, and confirm visit slots.
                  </small>
                </span>
              </div>
            </div>

            <div className="notice">
              <strong>Looking for patient sign-in?</strong> Patients can only log in and book
              appointments through the{' '}
              <Link href="/auth" className="auth-inline-link">
                Patient Portal
              </Link>
              .
            </div>
          </div>

          <div className="auth-panel">
            <div className="auth-card">
              <div className="auth-signin-view">
                <span className="eyebrow">Doctor &amp; staff sign in</span>
                <h2>Verify your clinical account</h2>
                <p className="auth-subcopy">
                  Continue with the Google email authorised by the JD Hospital owner.
                </p>

                <button
                  type="button"
                  className="auth-google-btn"
                  onClick={handleGoogleSignIn}
                  disabled={signingIn}
                >
                  {signingIn ? (
                    <>
                      <Loader2 className="spin" />
                      <span>Verifying with Google…</span>
                    </>
                  ) : (
                    <>
                      <GoogleMark />
                      <span>Continue with Google</span>
                    </>
                  )}
                </button>

                {authError && (
                  <div className="form-error" role="alert">
                    <AlertTriangle size={18} />
                    <span>{authError}</span>
                  </div>
                )}

                <div className="auth-divider">
                  <span>Patient login is separate</span>
                </div>

                <div className="auth-guest-links">
                  <Link href="/auth">
                    <span>
                      <strong>Open Patient Portal</strong>
                      <small>Patients log in here to book appointments and manage preferences</small>
                    </span>
                    <ArrowRight size={16} />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (!isStaff) {
    return (
      <section className="auth-shell is-admin-login">
        <div className="container auth-admin-topbar">
          <Link href="/" className="logo">
            <BrandMark />
            <span className="logo-text">
              JD HOSPITAL<small>DOCTOR &amp; STAFF PORTAL</small>
            </span>
          </Link>
          <div className="auth-admin-top-links">
            <Link href="/auth" className="btn btn-primary">
              Patient portal <ArrowRight size={16} />
            </Link>
          </div>
        </div>
        <div className="container" style={{ maxWidth: 660 }}>
          <div className="form-card">
            <span className="icon-box">
              <ShieldAlert />
            </span>
            <span className="eyebrow">Owner permission required</span>
            <h1>Restricted to owner-authorised doctors and staff</h1>
            <p>
              {!user.emailVerified ? (
                <>
                  Your Google account email (<strong>{user.email}</strong>) is not marked as verified.
                  Verify your email address with Google before accessing clinical records.
                </>
              ) : (
                <>
                  You are signed in as <strong>{user.email}</strong>, which is a patient account without
                  clinical staff authorisation. Only the hospital owner and owner-approved doctors/staff
                  can view patient records here.
                </>
              )}
            </p>
            <div className="hero-buttons" style={{ marginTop: 22 }}>
              <Link href="/auth" className="btn btn-primary">
                Go to Patient Portal <ArrowRight size={16} />
              </Link>
              <button type="button" className="btn btn-secondary" onClick={handleGoogleSignIn}>
                Switch Google account
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => logOut()}>
                <LogOut size={16} /> Sign out
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const roleLabel =
    staffRole === 'owner'
      ? 'Hospital Owner'
      : staffRole === 'admin'
      ? 'Administrator'
      : staffRole === 'doctor'
      ? 'Authorised Doctor'
      : 'Clinical Staff';

  return (
    <div className="admin-layout">
      <aside className={`admin-sidebar ${menuOpen ? 'open' : ''}`}>
        <div className="admin-brand">
          <BrandMark />
          <b>
            JD Hospital<small>Doctor &amp; Staff</small>
          </b>
        </div>
        <nav>
          <a className="active" href="#appointments" onClick={() => setMenuOpen(false)}>
            Patient appointments
          </a>
          <a href="#patients" onClick={() => setMenuOpen(false)}>
            Registered patients
          </a>
          {isOwner && (
            <a href="#owner-access" onClick={() => setMenuOpen(false)}>
              Owner staff access
            </a>
          )}
          {isAdmin && (
            <Link href="/admin" onClick={() => setMenuOpen(false)}>
              Operations admin
            </Link>
          )}
          <Link href="/auth" onClick={() => setMenuOpen(false)}>
            Patient portal
          </Link>
          <Link href="/" onClick={() => setMenuOpen(false)}>
            Public website
          </Link>
        </nav>
        <button
          className="admin-user"
          onClick={async () => {
            await logOut().catch(() => undefined);
          }}
        >
          <span>{(user.email || 'S')[0]?.toUpperCase()}</span>
          <b>
            {user.email}
            <small>{roleLabel} · Sign out</small>
          </b>
          <LogOut />
        </button>
      </aside>

      <main className="admin-content">
        <header className="admin-top">
          <button
            className="icon-button"
            aria-label={menuOpen ? 'Close clinical menu' : 'Open clinical menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            {menuOpen ? <X /> : <Menu />}
          </button>
          <div>
            <span className="eyebrow">
              {roleLabel} · Owner-Controlled Clinical Portal
            </span>
            <h1>Patient Info &amp; Appointments</h1>
          </div>
          <div className="admin-top-actions">
            <button className="btn btn-secondary" onClick={() => loadClinicalData()}>
              <RefreshCw size={16} /> Refresh
            </button>
          </div>
        </header>

        <section className="admin-metrics">
          <div className="admin-metric">
            <Users />
            <span>Registered patients</span>
            <strong>{loadingData ? '—' : patients.length}</strong>
          </div>
          <div className="admin-metric">
            <CalendarDays />
            <span>Total appointments</span>
            <strong>{loadingData ? '—' : appointments.length}</strong>
          </div>
          <div className="admin-metric">
            <Clock3 />
            <span>Pending review</span>
            <strong>
              {loadingData ? '—' : appointments.filter((a) => a.status === 'pending').length}
            </strong>
          </div>
          <div className="admin-metric">
            <CheckCircle2 />
            <span>Confirmed</span>
            <strong>
              {loadingData ? '—' : appointments.filter((a) => a.status === 'confirmed').length}
            </strong>
          </div>
          <div className="admin-metric">
            <ShieldCheck />
            <span>{isOwner ? 'Authorised staff' : 'Access role'}</span>
            <strong>{isOwner ? staffMembers.filter((s) => s.status === 'active').length : roleLabel}</strong>
          </div>
        </section>

        {dataError && (
          <div className="form-error" role="alert" style={{ marginBottom: 16 }}>
            <AlertTriangle size={18} />
            <span>{dataError}</span>
          </div>
        )}
        {dataNotice && (
          <div className="auth-success" role="status" style={{ marginBottom: 16 }}>
            <CheckCircle2 size={18} />
            <span>{dataNotice}</span>
          </div>
        )}

        <section className="admin-table-card" id="appointments">
          <div className="admin-table-head">
            <div>
              <h2>Booked Patient Appointments</h2>
              <p>
                Visible only to the hospital owner and owner-authorised doctors and staff.
              </p>
            </div>
            <div className="input-icon">
              <Search />
              <input
                aria-label="Search patient appointments"
                value={aptSearch}
                onChange={(e) => setAptSearch(e.target.value)}
                placeholder="Search patient, ID, doctor…"
              />
            </div>
          </div>

          {loadingData ? (
            <div className="dashboard-skeleton">
              <span />
              <span />
              <span />
            </div>
          ) : filteredAppointments.length ? (
            <div className="responsive-table">
              <table>
                <thead>
                  <tr>
                    <th>Reference</th>
                    <th>Patient Details</th>
                    <th>Clinician &amp; Campus</th>
                    <th>Schedule</th>
                    <th>Status</th>
                    <th>Update</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAppointments.map((apt) => {
                    const isTerminal = apt.status === 'completed' || apt.status === 'cancelled';
                    const canModify = !isTerminal || isOwner || isAdmin;
                    return (
                      <tr key={apt.id}>
                        <td>
                          <strong>{apt.appointmentNumber}</strong>
                          <small>{apt.consultationType}</small>
                        </td>
                        <td>
                          <strong>{apt.patientName}</strong>
                          <small>{apt.patientPhone}</small>
                          {apt.patientEmail && <small>{apt.patientEmail}</small>}
                          {(apt.gender || apt.dob) && (
                            <small>
                              {[apt.gender, apt.dob ? `DOB: ${apt.dob}` : ''].filter(Boolean).join(' · ')}
                            </small>
                          )}
                          {apt.reason && <small>Reason: {apt.reason}</small>}
                        </td>
                        <td>
                          <strong>{apt.doctorName}</strong>
                          <small>{apt.hospitalName}</small>
                          {apt.preferredLanguage && <small>Lang: {apt.preferredLanguage}</small>}
                        </td>
                        <td>
                          <div className="admin-reschedule">
                            <input
                              aria-label={`Date for ${apt.appointmentNumber}`}
                              type="date"
                              disabled={!canModify}
                              value={apt.appointmentDate}
                              onChange={(e) =>
                                setAppointments((prev) =>
                                  prev.map((row) =>
                                    row.id === apt.id
                                      ? { ...row, appointmentDate: e.target.value }
                                      : row
                                  )
                                )
                              }
                            />
                            <input
                              aria-label={`Time for ${apt.appointmentNumber}`}
                              type="time"
                              disabled={!canModify}
                              value={apt.appointmentTime.slice(0, 5)}
                              onChange={(e) =>
                                setAppointments((prev) =>
                                  prev.map((row) =>
                                    row.id === apt.id
                                      ? { ...row, appointmentTime: e.target.value }
                                      : row
                                  )
                                )
                              }
                            />
                            <button
                              type="button"
                              disabled={!canModify}
                              onClick={() => updateAppointment(apt, {})}
                            >
                              Save
                            </button>
                          </div>
                          <div className="admin-reschedule" style={{ marginTop: 6, gridTemplateColumns: '1fr auto' }}>
                            <input
                              aria-label={`Clinical notes for ${apt.appointmentNumber}`}
                              placeholder="Clinical note…"
                              disabled={!canModify}
                              maxLength={1000}
                              value={apt.staffNotes || ''}
                              onChange={(e) =>
                                setAppointments((prev) =>
                                  prev.map((row) =>
                                    row.id === apt.id ? { ...row, staffNotes: e.target.value } : row
                                  )
                                )
                              }
                            />
                            <button
                              type="button"
                              disabled={!canModify}
                              onClick={() => updateAppointment(apt, { staffNotes: apt.staffNotes || '' })}
                            >
                              Save note
                            </button>
                          </div>
                        </td>
                        <td>
                          <span className={`status-pill ${apt.status}`}>{apt.status}</span>
                        </td>
                        <td>
                          <select
                            aria-label={`Status for ${apt.appointmentNumber}`}
                            value={apt.status}
                            disabled={!canModify}
                            onChange={(e) => updateAppointment(apt, { status: e.target.value })}
                          >
                            <option value="pending">Pending</option>
                            <option value="confirmed">Confirm</option>
                            <option value="completed">Complete</option>
                            <option value="cancelled">Cancel</option>
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty compact">
              <CalendarDays />
              <h3>No booked appointments yet</h3>
              <p>Authenticated patient bookings will appear here automatically.</p>
            </div>
          )}
        </section>

        <section className="admin-table-card" id="patients" style={{ marginTop: 22 }}>
          <div className="admin-table-head">
            <div>
              <h2>Registered Patient Directory</h2>
              <p>Verified patient profiles, mobile contacts, and hospital preferences.</p>
            </div>
            <div className="input-icon">
              <Search />
              <input
                aria-label="Search registered patients"
                value={patientSearch}
                onChange={(e) => setPatientSearch(e.target.value)}
                placeholder="Search name, email, phone…"
              />
            </div>
          </div>

          {loadingData ? (
            <div className="dashboard-skeleton">
              <span />
              <span />
            </div>
          ) : filteredPatients.length ? (
            <div className="responsive-table">
              <table>
                <thead>
                  <tr>
                    <th>Patient Name</th>
                    <th>Email</th>
                    <th>Mobile</th>
                    <th>Preferred Hospital</th>
                    <th>Language</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPatients.map((p) => (
                    <tr key={p.userId}>
                      <td>
                        <strong>{p.displayName}</strong>
                        <small>{p.role}</small>
                      </td>
                      <td>{p.email || '—'}</td>
                      <td>{p.phone || 'Not provided'}</td>
                      <td>{p.preferredHospital || 'Not set'}</td>
                      <td>{p.preferredLanguage || 'English'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty compact">
              <Users />
              <h3>No patient profiles found</h3>
              <p>Patient details appear once users sign in on the Patient Portal.</p>
            </div>
          )}
        </section>

        {isOwner && (
          <section className="admin-table-card" id="owner-access" style={{ marginTop: 22 }}>
            <div className="admin-table-head">
              <div>
                <h2>Owner Access Control — Doctors &amp; Staff</h2>
                <p>
                  Only the hospital owner ({user.email}) can grant, suspend, or revoke access to
                  this Doctor &amp; Staff Portal.
                </p>
              </div>
            </div>

            <div style={{ padding: '0 20px 24px' }}>
              <form className="form-grid" onSubmit={grantStaffAccess}>
                <div className="field">
                  <label htmlFor="staff-email">Doctor or staff Google email</label>
                  <input
                    id="staff-email"
                    type="email"
                    placeholder="doctor@gmail.com"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="staff-name">Full name</label>
                  <input
                    id="staff-name"
                    placeholder="Dr. Ananya Rao"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="staff-role">Role</label>
                  <select
                    id="staff-role"
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value === 'staff' ? 'staff' : 'doctor')}
                  >
                    <option value="doctor">Doctor</option>
                    <option value="staff">Clinical Staff / Coordinator</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="staff-dept">Department</label>
                  <select
                    id="staff-dept"
                    value={newDept}
                    onChange={(e) => setNewDept(e.target.value)}
                  >
                    {specialtyList.map((s) => (
                      <option key={s.slug} value={s.name}>
                        {s.name}
                      </option>
                    ))}
                    <option value="Nursing & Critical Care">Nursing &amp; Critical Care</option>
                    <option value="Patient Coordination">Patient Coordination</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="staff-hospital">Campus</label>
                  <select
                    id="staff-hospital"
                    value={newHospital}
                    onChange={(e) => setNewHospital(e.target.value)}
                  >
                    {hospitalList.map((h) => (
                      <option key={h.slug} value={h.name}>
                        {h.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field" style={{ display: 'flex', alignItems: 'flex-end' }}>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    style={{ width: '100%' }}
                    disabled={granting}
                  >
                    {granting ? (
                      <>
                        <Loader2 className="spin" size={16} /> Authorising…
                      </>
                    ) : (
                      <>
                        <UserPlus size={16} /> Grant portal access
                      </>
                    )}
                  </button>
                </div>
              </form>

              {staffError && (
                <div className="form-error" role="alert">
                  <AlertTriangle size={18} />
                  <span>{staffError}</span>
                </div>
              )}
              {staffNotice && (
                <div className="auth-success" role="status">
                  <CheckCircle2 size={18} />
                  <span>{staffNotice}</span>
                </div>
              )}

              <div className="responsive-table" style={{ marginTop: 20 }}>
                <table>
                  <thead>
                    <tr>
                      <th>Name &amp; Email</th>
                      <th>Role</th>
                      <th>Department &amp; Campus</th>
                      <th>Status</th>
                      <th>Owner Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {staffMembers.length ? (
                      staffMembers.map((m) => (
                        <tr key={m.staffKey}>
                          <td>
                            <strong>{m.fullName}</strong>
                            <small>{m.email}</small>
                          </td>
                          <td style={{ textTransform: 'capitalize' }}>{m.role}</td>
                          <td>
                            {m.department || 'General'}
                            <small>{m.hospitalName || 'All campuses'}</small>
                          </td>
                          <td>
                            <span
                              className={`status-pill ${
                                m.status === 'active' ? 'confirmed' : 'cancelled'
                              }`}
                            >
                              {m.status}
                            </span>
                          </td>
                          <td>
                            <div className="row-actions">
                              <button type="button" onClick={() => toggleStaffStatus(m)}>
                                {m.status === 'active' ? 'Suspend' : 'Activate'}
                              </button>
                              {confirmRevokeKey === m.staffKey ? (
                                <>
                                  <button
                                    type="button"
                                    className="danger"
                                    onClick={() => revokeStaffAccess(m)}
                                  >
                                    Confirm
                                  </button>
                                  <button type="button" onClick={() => setConfirmRevokeKey(null)}>
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  className="danger"
                                  aria-label={`Revoke ${m.email}`}
                                  onClick={() => setConfirmRevokeKey(m.staffKey)}
                                >
                                  <Trash2 size={14} /> Revoke
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={5} style={{ textAlign: 'center', color: 'var(--muted)' }}>
                          No external doctors or staff added yet. Only the owner currently has
                          access.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
