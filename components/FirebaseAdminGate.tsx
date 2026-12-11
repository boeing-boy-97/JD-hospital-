'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, LogOut, ShieldAlert, ArrowRight } from 'lucide-react';
import { useFirebaseAuth } from '@/components/FirebaseProvider';
import { logOut, signInWithGoogle } from '@/lib/firebase';
import AdminDashboard from '@/components/AdminDashboard';
import AdminContentManager from '@/components/AdminContentManager';

export default function FirebaseAdminGate({ mode }: { mode: 'dashboard' | 'content' }) {
  const { user, authReady, isAdmin, adminChecked } = useFirebaseAuth();
  const router = useRouter();

  useEffect(() => {
    if (authReady && !user) {
      router.replace('/admin/login');
    }
  }, [authReady, user, router]);

  if (!authReady || !adminChecked) {
    return (
      <section className="section section-tint">
        <div className="container" style={{ maxWidth: 640 }}>
          <div className="form-card" style={{ textAlign: 'center', padding: 48 }}>
            <Loader2 className="spin" style={{ margin: '0 auto 14px', color: 'var(--teal)' }} />
            <h2>Verifying administrator session…</h2>
            <p className="muted">Checking your Firebase authentication and access permissions.</p>
          </div>
        </div>
      </section>
    );
  }

  if (!user) {
    return null;
  }

  if (!isAdmin) {
    return (
      <section className="section section-tint">
        <div className="container" style={{ maxWidth: 640 }}>
          <div className="form-card">
            <span className="icon-box">
              <ShieldAlert />
            </span>
            <span className="eyebrow">Access restricted</span>
            <h1>Administrator permission required</h1>
            <p>
              Signed in as <strong>{user.email}</strong>, which is not listed in the JD
              Hospital administration registry.
            </p>
            <div className="hero-buttons" style={{ marginTop: 22 }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => signInWithGoogle()}
              >
                Switch Google account
              </button>
              <Link href="/auth" className="btn btn-secondary">
                Patient portal <ArrowRight size={16} />
              </Link>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={async () => {
                  await logOut();
                  router.replace('/admin/login');
                }}
              >
                <LogOut size={16} /> Sign out
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (mode === 'content') {
    return <AdminContentManager demoMode />;
  }

  return <AdminDashboard email={user.email || 'Administrator'} demoMode />;
}
