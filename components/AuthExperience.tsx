'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  Building2,
  CalendarDays,
  CheckCircle2,
  HeartPulse,
  Loader2,
  LogOut,
  Save,
  ShieldCheck,
  Stethoscope,
  Trash2,
  UserCheck,
  AlertTriangle,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, logOut, signInWithGoogle } from '@/lib/firebase';
import { handleFirestoreError, OperationType } from '@/lib/firestore-errors';
import { useFirebaseAuth } from '@/components/FirebaseProvider';
import { BrandMark } from '@/components/SiteShell';
import {
  doctors as demoDoctors,
  hospitals as demoHospitals,
  specialties as demoSpecialties,
  packages as demoPackages,
} from '@/lib/data';

type AuthPortalMode = 'patient' | 'admin';

interface SavedCareDoc {
  id: string;
  userId: string;
  kind: 'doctor' | 'hospital' | 'specialty' | 'package';
  slug: string;
  title: string;
  subtitle?: string;
}

const HOSPITALS = demoHospitals.map((h) => h.name);
const LANGUAGES = ['English', 'Hindi', 'Marathi', 'Gujarati', 'Tamil', 'Telugu'];

const DOCTOR_OPTIONS = demoDoctors.map((d) => ({
  key: `doctor-${d.slug}`,
  kind: 'doctor' as const,
  slug: d.slug,
  title: d.name,
  subtitle: `${d.specialty} · ${d.hospital}`,
}));

const HOSPITAL_OPTIONS = demoHospitals.map((h) => ({
  key: `hospital-${h.slug}`,
  kind: 'hospital' as const,
  slug: h.slug,
  title: h.name,
  subtitle: h.city,
}));

const SPECIALTY_OPTIONS = demoSpecialties.map((s) => ({
  key: `specialty-${s.slug}`,
  kind: 'specialty' as const,
  slug: s.slug,
  title: s.name,
  subtitle: 'Centre of Excellence',
}));

const PACKAGE_OPTIONS = demoPackages.map((p) => ({
  key: `package-${p.slug}`,
  kind: 'package' as const,
  slug: p.slug,
  title: p.name,
  subtitle: `${p.hospital} · ${p.tests} tests`,
}));

const ALL_CARE_OPTIONS = [
  ...DOCTOR_OPTIONS,
  ...HOSPITAL_OPTIONS,
  ...SPECIALTY_OPTIONS,
  ...PACKAGE_OPTIONS,
];

function formatAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';
  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'The sign-in window was closed before completing authentication. Try again when ready.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google sign-in popup. Allow popups for this site and try again.';
    case 'auth/network-request-failed':
      return 'Network error while reaching Google authentication. Check your connection and retry.';
    case 'auth/unauthorized-domain':
      return 'This domain is not yet authorised for Google Sign-In in Firebase Authentication.';
    case 'auth/operation-not-allowed':
      return 'Google Sign-In is not enabled for this Firebase project yet.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Contact JD Hospital support for assistance.';
    case 'auth/too-many-requests':
      return 'Too many sign-in attempts. Wait a moment before trying again.';
    default:
      return err instanceof Error && err.message && !err.message.startsWith('Firebase:')
        ? err.message
        : 'Unable to complete sign-in right now. Please try again.';
  }
}

function logAndFormatFirestoreFailure(
  err: unknown,
  op: OperationType,
  path: string,
  fallbackMessage: string
): string {
  try {
    handleFirestoreError(err, op, path);
  } catch {
    // Structured FirestoreErrorInfo has been logged for diagnostics.
  }
  return fallbackMessage;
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

export default function AuthExperience({
  initialMode = 'patient',
  redirectAdminOnSuccess = false,
  dedicatedAdminView = false,
}: {
  initialMode?: AuthPortalMode;
  redirectAdminOnSuccess?: boolean;
  dedicatedAdminView?: boolean;
}) {
  const router = useRouter();
  const { user, authReady, profileReady, isAdmin, adminChecked } = useFirebaseAuth();

  const [mode, setMode] = useState<AuthPortalMode>(initialMode);
  const [signingIn, setSigningIn] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [authError, setAuthError] = useState('');

  // Profile state
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [preferredHospital, setPreferredHospital] = useState(HOSPITALS[0] || '');
  const [preferredLanguage, setPreferredLanguage] = useState('English');
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileNotice, setProfileNotice] = useState('');
  const [profileError, setProfileError] = useState('');

  // Saved care items
  const [savedItems, setSavedItems] = useState<SavedCareDoc[]>([]);
  const [selectedCareKey, setSelectedCareKey] = useState(DOCTOR_OPTIONS[0]?.key || '');
  const [savingCare, setSavingCare] = useState(false);
  const [careError, setCareError] = useState('');

  useEffect(() => {
    if (redirectAdminOnSuccess && authReady && adminChecked && user && isAdmin) {
      router.replace('/admin');
    }
  }, [redirectAdminOnSuccess, authReady, adminChecked, user, isAdmin, router]);

  useEffect(() => {
    if (!authReady || !profileReady || !user || dedicatedAdminView) return;

    let active = true;
    const uid = user.uid;

    async function loadUserWorkspace() {
      if (!user?.emailVerified) {
        setDisplayName(user?.displayName || user?.email?.split('@')[0] || '');
        return;
      }

      setProfileLoading(true);
      setProfileError('');
      setCareError('');

      try {
        const publicSnap = await getDoc(doc(db, 'users', uid, 'public', 'profile'));
        const privateSnap = await getDoc(doc(db, 'users', uid, 'private', 'info'));

        if (active) {
          const pubData = publicSnap.exists() ? publicSnap.data() : null;
          const privData = privateSnap.exists() ? privateSnap.data() : null;
          setDisplayName(
            String(pubData?.displayName || user?.displayName || user?.email?.split('@')[0] || '')
          );
          setPhone(String(privData?.phone || ''));
          setPreferredHospital(String(privData?.preferredHospital || HOSPITALS[0] || ''));
          setPreferredLanguage(String(privData?.preferredLanguage || 'English'));
        }
      } catch (err) {
        if (active) {
          setProfileError(
            logAndFormatFirestoreFailure(
              err,
              OperationType.GET,
              `users/${uid}`,
              'Unable to load your saved preferences right now.'
            )
          );
        }
      } finally {
        if (active) setProfileLoading(false);
      }

      try {
        const q = query(collection(db, 'saved_care'), where('userId', '==', uid), limit(25));
        const snap = await getDocs(q);
        if (active) {
          setSavedItems(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<SavedCareDoc, 'id'>),
            }))
          );
        }
      } catch (err) {
        if (active) {
          setCareError(
            logAndFormatFirestoreFailure(
              err,
              OperationType.LIST,
              'saved_care',
              'Unable to load your saved doctors and hospitals.'
            )
          );
        }
      }
    }

    loadUserWorkspace();
    return () => {
      active = false;
    };
  }, [authReady, profileReady, user, dedicatedAdminView]);

  async function handleGoogleSignIn() {
    setSigningIn(true);
    setAuthError('');
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setSigningIn(false);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    setAuthError('');
    setProfileNotice('');
    setProfileError('');
    setCareError('');
    try {
      await logOut();
      setSavedItems([]);
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setSigningOut(false);
    }
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (!user.emailVerified) {
      setProfileError('Please verify your Google email address before saving profile changes.');
      return;
    }

    setProfileSaving(true);
    setProfileNotice('');
    setProfileError('');

    const cleanName = displayName.trim().slice(0, 120);
    const cleanPhone = phone.trim().slice(0, 24);
    if (!cleanName) {
      setProfileError('Enter a display name.');
      setProfileSaving(false);
      return;
    }
    if (cleanPhone && !/^\+?[0-9\s\-]{7,20}$/.test(cleanPhone)) {
      setProfileError('Enter a valid phone number (7–20 digits) or leave it blank.');
      setProfileSaving(false);
      return;
    }

    try {
      const publicRef = doc(db, 'users', user.uid, 'public', 'profile');
      const publicSnap = await getDoc(publicRef);
      if (publicSnap.exists()) {
        const updatePayload: Record<string, unknown> = {
          displayName: cleanName,
          updatedAt: serverTimestamp(),
        };
        if (user.photoURL && user.photoURL.length <= 500) {
          updatePayload.photoURL = user.photoURL;
        }
        await updateDoc(publicRef, updatePayload);
      } else {
        const createPayload: Record<string, unknown> = {
          userId: user.uid,
          displayName: cleanName,
          role: 'patient',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (user.photoURL && user.photoURL.length <= 500) {
          createPayload.photoURL = user.photoURL;
        }
        await setDoc(publicRef, createPayload);
      }
    } catch (err) {
      setProfileError(
        logAndFormatFirestoreFailure(
          err,
          OperationType.WRITE,
          `users/${user.uid}/public/profile`,
          'Could not update your display name. Please try again.'
        )
      );
      setProfileSaving(false);
      return;
    }

    try {
      const privateRef = doc(db, 'users', user.uid, 'private', 'info');
      const privateSnap = await getDoc(privateRef);
      const email = (user.email || '').slice(0, 200);
      if (privateSnap.exists()) {
        await updateDoc(privateRef, {
          email,
          phone: cleanPhone,
          preferredHospital: preferredHospital.slice(0, 120),
          preferredLanguage: preferredLanguage.slice(0, 40),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(privateRef, {
          userId: user.uid,
          email,
          phone: cleanPhone,
          preferredHospital: preferredHospital.slice(0, 120),
          preferredLanguage: preferredLanguage.slice(0, 40),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setProfileNotice('Care preferences saved securely.');
    } catch (err) {
      setProfileError(
        logAndFormatFirestoreFailure(
          err,
          OperationType.WRITE,
          `users/${user.uid}/private/info`,
          'Could not save your contact preferences. Please try again.'
        )
      );
    } finally {
      setProfileSaving(false);
    }
  }

  async function addSavedCare() {
    if (!user) return;
    if (!user.emailVerified) {
      setCareError('Please verify your email address before saving bookmarks.');
      return;
    }
    const item = ALL_CARE_OPTIONS.find((x) => x.key === selectedCareKey);
    if (!item) return;

    setSavingCare(true);
    setCareError('');
    const docId = `${user.uid}_${item.kind}_${item.slug}`
      .replace(/[^a-zA-Z0-9_\-]/g, '-')
      .slice(0, 128);
    const itemRef = doc(db, 'saved_care', docId);

    try {
      const existing = await getDoc(itemRef);
      if (existing.exists()) {
        await updateDoc(itemRef, {
          title: item.title.slice(0, 160),
          subtitle: item.subtitle.slice(0, 200),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(itemRef, {
          userId: user.uid,
          kind: item.kind,
          slug: item.slug,
          title: item.title.slice(0, 160),
          subtitle: item.subtitle.slice(0, 200),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      setSavedItems((prev) => {
        const filtered = prev.filter((p) => p.id !== docId);
        return [
          {
            id: docId,
            userId: user.uid,
            kind: item.kind,
            slug: item.slug,
            title: item.title,
            subtitle: item.subtitle,
          },
          ...filtered,
        ];
      });
    } catch (err) {
      setCareError(
        logAndFormatFirestoreFailure(
          err,
          OperationType.WRITE,
          `saved_care/${docId}`,
          'Unable to save this bookmark right now.'
        )
      );
    } finally {
      setSavingCare(false);
    }
  }

  async function removeSavedCare(id: string) {
    if (!user) return;
    const before = savedItems;
    setCareError('');
    setSavedItems((prev) => prev.filter((item) => item.id !== id));
    try {
      await deleteDoc(doc(db, 'saved_care', id));
    } catch (err) {
      setSavedItems(before);
      setCareError(
        logAndFormatFirestoreFailure(
          err,
          OperationType.DELETE,
          `saved_care/${id}`,
          'Unable to remove this bookmark right now.'
        )
      );
    }
  }

  const isStaffMode = dedicatedAdminView || mode === 'admin';

  return (
    <section className={`auth-shell ${dedicatedAdminView ? 'is-admin-login' : ''}`}>
      {dedicatedAdminView && (
        <div className="container auth-admin-topbar">
          <Link href="/" className="logo">
            <BrandMark />
            <span className="logo-text">
              JD HOSPITAL<small>ADMINISTRATION</small>
            </span>
          </Link>
          <div className="auth-admin-top-links">
            <Link href="/auth" className="btn btn-ghost">
              Patient portal
            </Link>
            <Link href="/" className="btn btn-secondary">
              <ArrowLeft size={16} /> Back to website
            </Link>
          </div>
        </div>
      )}

      <div className="container auth-grid">
        <div className="auth-narrative">
          {!dedicatedAdminView && (
            <div className="breadcrumbs" style={{ marginBottom: 0 }}>
              <Link href="/">Home</Link> / Account &amp; Sign In
            </div>
          )}

          <div className="auth-copy">
            <span className="eyebrow">
              {isStaffMode ? 'Staff & administration' : 'Patient & family access'}
            </span>
            <h1>
              {isStaffMode
                ? 'Authorised access to hospital operations.'
                : 'Your care preferences, saved in one place.'}
            </h1>
            <p>
              {isStaffMode
                ? 'Sign in with an authorised hospital Google account to manage appointment queues, clinical profiles, and service enquiries.'
                : 'Sign in securely with Google to keep your preferred JD Hospital location, consultation language, and bookmarked specialists ready before your next visit.'}
            </p>
          </div>

          <div className="auth-pillars">
            <div>
              <span className="auth-pillar-icon">
                <ShieldCheck size={18} />
              </span>
              <span>
                <strong>Verified Google identity</strong>
                <small>
                  Zero password fatigue. Protected by Firebase Authentication and per-user
                  Firestore data isolation.
                </small>
              </span>
            </div>
            <div>
              <span className="auth-pillar-icon">
                <CalendarDays size={18} />
              </span>
              <span>
                <strong>Faster care coordination</strong>
                <small>
                  Keep your preferred hospital and saved specialists accessible whenever you
                  return to book.
                </small>
              </span>
            </div>
            <div>
              <span className="auth-pillar-icon">
                <Stethoscope size={18} />
              </span>
              <span>
                <strong>Guest access always available</strong>
                <small>
                  You can search doctors, check appointment status, or request urgent help
                  without signing in.
                </small>
              </span>
            </div>
          </div>

          <div className="notice">
            <strong>Medical safety:</strong> Account sign-in is for care coordination only.
            For urgent symptoms, call <strong>112</strong> or visit your nearest{' '}
            <Link href="/emergency" className="auth-inline-link">
              emergency department
            </Link>
            .
          </div>
        </div>

        <div className="auth-panel">
          <div className="auth-card">
            {!dedicatedAdminView && (
              <div className="auth-tabs" role="tablist" aria-label="Portal access mode">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'patient'}
                  className={mode === 'patient' ? 'active' : ''}
                  onClick={() => {
                    setMode('patient');
                    setAuthError('');
                  }}
                >
                  <HeartPulse size={16} />
                  <span>Patient portal</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'admin'}
                  className={mode === 'admin' ? 'active' : ''}
                  onClick={() => {
                    setMode('admin');
                    setAuthError('');
                  }}
                >
                  <ShieldCheck size={16} />
                  <span>Staff &amp; admin</span>
                </button>
              </div>
            )}

            {!authReady || (user && !profileReady) ? (
              <div className="auth-loading">
                <Loader2 className="spin" />
                <span>Checking your secure session…</span>
              </div>
            ) : !user ? (
              <div className="auth-signin-view">
                <span className="eyebrow">
                  {isStaffMode ? 'Restricted workspace' : 'Firebase Authentication'}
                </span>
                <h2>
                  {isStaffMode
                    ? 'Sign in to JD Hospital Admin'
                    : 'Sign in or create your account'}
                </h2>
                <p className="auth-subcopy">
                  {isStaffMode
                    ? 'Continue with your authorised hospital Google account. Access is verified against the hospital administration registry.'
                    : 'Continue with Google to automatically set up your private JD Hospital profile.'}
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
                      <span>Connecting with Google…</span>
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
                  <span>{dedicatedAdminView ? 'Need patient access?' : 'Or continue without signing in'}</span>
                </div>

                <div className="auth-guest-links">
                  {dedicatedAdminView ? (
                    <Link href="/auth">
                      <span>
                        <strong>Open Patient Account Portal</strong>
                        <small>Sign in for patient preferences and saved doctors</small>
                      </span>
                      <ArrowRight size={16} />
                    </Link>
                  ) : (
                    <>
                      <Link href="/book-appointment">
                        <span>
                          <strong>Book an appointment</strong>
                          <small>Choose a specialist and live time slot</small>
                        </span>
                        <ArrowRight size={16} />
                      </Link>
                      <Link href="/appointment-status">
                        <span>
                          <strong>Check appointment status</strong>
                          <small>Look up with your reference ID and mobile</small>
                        </span>
                        <ArrowRight size={16} />
                      </Link>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <div className="auth-account-view">
                <div className="auth-identity-row">
                  <div className="auth-avatar">
                    {user.photoURL ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={user.photoURL}
                        alt={user.displayName || 'Account avatar'}
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <span>{(user.displayName || user.email || 'J')[0]?.toUpperCase()}</span>
                    )}
                  </div>
                  <div className="auth-identity-meta">
                    <strong>{displayName || user.displayName || 'JD Hospital User'}</strong>
                    <span>
                      {user.email} · {isAdmin ? 'Authorised Admin' : 'Patient Account'}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary auth-signout-btn"
                    onClick={handleSignOut}
                    disabled={signingOut}
                  >
                    {signingOut ? <Loader2 className="spin" size={16} /> : <LogOut size={16} />}
                    <span>Sign out</span>
                  </button>
                </div>

                {authError && (
                  <div className="form-error" role="alert">
                    <AlertTriangle size={18} />
                    <span>{authError}</span>
                  </div>
                )}

                {!user.emailVerified && (
                  <div className="form-error" role="alert">
                    <AlertTriangle size={18} />
                    <span>
                      Your Google account email is not marked as verified. Verify your email
                      to enable saved preferences and administrative access.
                    </span>
                  </div>
                )}

                {adminChecked && isAdmin && (
                  <div className="auth-admin-banner">
                    <div>
                      <UserCheck size={18} />
                      <span>
                        <strong>
                          {redirectAdminOnSuccess
                            ? 'Administrator verified — opening workspace…'
                            : 'Administrator access verified'}
                        </strong>
                        <small>
                          You can open the operations dashboard or manage clinical content.
                        </small>
                      </span>
                    </div>
                    <div className="auth-admin-actions">
                      <Link href="/admin" className="btn btn-primary">
                        Admin dashboard <ArrowRight size={16} />
                      </Link>
                      <Link href="/admin/content" className="btn btn-secondary">
                        Manage content
                      </Link>
                    </div>
                  </div>
                )}

                {isStaffMode && adminChecked && !isAdmin && (
                  <>
                    <div className="form-error" role="alert">
                      <AlertTriangle size={18} />
                      <span>
                        The signed-in account ({user.email}) is not authorised for hospital
                        administration.
                      </span>
                    </div>
                    <div className="auth-form-actions" style={{ marginTop: 14 }}>
                      <button
                        type="button"
                        className="auth-google-btn"
                        onClick={handleGoogleSignIn}
                        disabled={signingIn}
                      >
                        <GoogleMark />
                        <span>Switch Google account</span>
                      </button>
                      {dedicatedAdminView ? (
                        <Link href="/auth" className="btn btn-secondary" style={{ width: '100%' }}>
                          Go to Patient Portal <ArrowRight size={16} />
                        </Link>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={{ width: '100%' }}
                          onClick={() => setMode('patient')}
                        >
                          Switch to Patient Portal
                        </button>
                      )}
                    </div>
                  </>
                )}

                {!isStaffMode && (
                  <>
                    <form className="auth-profile-form" onSubmit={saveProfile}>
                      <div className="auth-section-head">
                        <h3>Care preferences</h3>
                        <span>Private to your account</span>
                      </div>

                      {profileLoading ? (
                        <div className="dashboard-skeleton">
                          <span />
                          <span />
                        </div>
                      ) : (
                        <div className="form-grid">
                          <div className="field">
                            <label htmlFor="auth-display-name">Display name</label>
                            <input
                              id="auth-display-name"
                              value={displayName}
                              onChange={(e) => setDisplayName(e.target.value)}
                              maxLength={120}
                              required
                            />
                          </div>
                          <div className="field">
                            <label htmlFor="auth-phone">Mobile number</label>
                            <input
                              id="auth-phone"
                              type="tel"
                              placeholder="+91 98765 43210"
                              value={phone}
                              onChange={(e) => setPhone(e.target.value)}
                              maxLength={24}
                            />
                          </div>
                          <div className="field">
                            <label htmlFor="auth-hospital">Preferred hospital</label>
                            <select
                              id="auth-hospital"
                              value={preferredHospital}
                              onChange={(e) => setPreferredHospital(e.target.value)}
                            >
                              {HOSPITALS.map((h) => (
                                <option key={h} value={h}>
                                  {h}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="field">
                            <label htmlFor="auth-language">Preferred language</label>
                            <select
                              id="auth-language"
                              value={preferredLanguage}
                              onChange={(e) => setPreferredLanguage(e.target.value)}
                            >
                              {LANGUAGES.map((lang) => (
                                <option key={lang} value={lang}>
                                  {lang}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      )}

                      {profileError && (
                        <div className="form-error" role="alert">
                          <AlertTriangle size={18} />
                          <span>{profileError}</span>
                        </div>
                      )}

                      {profileNotice && (
                        <div className="auth-success" role="status">
                          <CheckCircle2 size={18} />
                          <span>{profileNotice}</span>
                        </div>
                      )}

                      <div className="auth-form-actions">
                        <button
                          type="submit"
                          className="btn btn-primary"
                          disabled={profileSaving || profileLoading}
                        >
                          {profileSaving ? (
                            <>
                              <Loader2 className="spin" size={16} /> Saving…
                            </>
                          ) : (
                            <>
                              <Save size={16} /> Save preferences
                            </>
                          )}
                        </button>
                        <Link href="/book-appointment" className="btn btn-secondary">
                          Book appointment
                        </Link>
                      </div>
                    </form>

                    <div className="auth-saved-care">
                      <div className="auth-section-head">
                        <h3>Saved care</h3>
                        <span>{savedItems.length} saved</span>
                      </div>

                      <div className="auth-bookmark-bar">
                        <select
                          aria-label="Select a doctor, hospital, specialty, or package to bookmark"
                          value={selectedCareKey}
                          onChange={(e) => setSelectedCareKey(e.target.value)}
                        >
                          <optgroup label="Specialists">
                            {DOCTOR_OPTIONS.map((opt) => (
                              <option key={opt.key} value={opt.key}>
                                {opt.title} · {opt.subtitle}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="Hospitals">
                            {HOSPITAL_OPTIONS.map((opt) => (
                              <option key={opt.key} value={opt.key}>
                                {opt.title} · {opt.subtitle}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="Specialties">
                            {SPECIALTY_OPTIONS.map((opt) => (
                              <option key={opt.key} value={opt.key}>
                                {opt.title}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="Health packages">
                            {PACKAGE_OPTIONS.map((opt) => (
                              <option key={opt.key} value={opt.key}>
                                {opt.title} · {opt.subtitle}
                              </option>
                            ))}
                          </optgroup>
                        </select>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={addSavedCare}
                          disabled={savingCare}
                        >
                          {savingCare ? (
                            <Loader2 className="spin" size={16} />
                          ) : (
                            <BookmarkCheck size={16} />
                          )}
                          <span>Save</span>
                        </button>
                      </div>

                      {careError && (
                        <div className="form-error" role="alert">
                          <AlertTriangle size={18} />
                          <span>{careError}</span>
                        </div>
                      )}

                      {savedItems.length ? (
                        <ul className="auth-saved-list">
                          {savedItems.map((item) => {
                            const href =
                              item.kind === 'doctor'
                                ? `/doctors/${item.slug}`
                                : item.kind === 'hospital'
                                ? `/hospitals/${item.slug}`
                                : item.kind === 'specialty'
                                ? `/specialties/${item.slug}`
                                : `/health-packages/${item.slug}`;
                            const kindLabel =
                              item.kind === 'hospital'
                                ? 'Hospital'
                                : item.kind === 'specialty'
                                ? 'Specialty'
                                : item.kind === 'package'
                                ? 'Package'
                                : 'Specialist';
                            return (
                              <li key={item.id}>
                                <Link href={href}>
                                  {item.kind === 'hospital' ? (
                                    <Building2 size={16} />
                                  ) : (
                                    <Stethoscope size={16} />
                                  )}
                                  <span>
                                    <strong>{item.title}</strong>
                                    <small>
                                      {kindLabel} · {item.subtitle || 'JD Hospital'}
                                    </small>
                                  </span>
                                </Link>
                                <button
                                  type="button"
                                  aria-label={`Remove ${item.title}`}
                                  onClick={() => removeSavedCare(item.id)}
                                >
                                  <Trash2 size={15} />
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      ) : (
                        <p className="auth-empty-note">
                          Bookmark a specialist, hospital, specialty, or package above for quick access.
                        </p>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
