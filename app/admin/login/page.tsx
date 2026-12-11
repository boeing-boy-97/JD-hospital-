'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { LockKeyhole, Loader2, ChevronDown } from 'lucide-react';
import AuthExperience from '@/components/AuthExperience';
import { browserSupabase } from '@/lib/supabase-browser';

export default function Page() {
  const [showLegacy, setShowLegacy] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const hasSupabase = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL);

  async function submitLegacy(e: React.FormEvent) {
    e.preventDefault();
    const db = browserSupabase();
    if (!db) {
      setError('Supabase credentials are not configured. Use Google Sign-In above.');
      return;
    }
    setLoading(true);
    setError('');
    const { data, error: signInErr } = await db.auth.signInWithPassword({ email, password });
    if (signInErr) {
      setError('Email or password is incorrect.');
      setLoading(false);
      return;
    }
    const { data: admin } = await db
      .from('admins')
      .select('role')
      .eq('user_id', data.user.id)
      .maybeSingle();
    if (!admin) {
      await db.auth.signOut();
      setError('This account is not authorised for administration.');
      setLoading(false);
      return;
    }
    router.replace('/admin');
    router.refresh();
  }

  return (
    <>
      <AuthExperience initialMode="admin" redirectAdminOnSuccess dedicatedAdminView />
      {hasSupabase && (
        <section className="auth-legacy-wrap">
          <div className="container" style={{ maxWidth: 520 }}>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ width: '100%', justifyContent: 'space-between' }}
              onClick={() => setShowLegacy((v) => !v)}
            >
              <span>Legacy Supabase staff credentials</span>
              <ChevronDown size={16} />
            </button>
            {showLegacy && (
              <div className="form-card" style={{ marginTop: 12 }}>
                <span className="icon-box">
                  <LockKeyhole />
                </span>
                <h2>Staff email sign in</h2>
                <form onSubmit={submitLegacy}>
                  <div className="field">
                    <label>Email</label>
                    <input
                      aria-label="Email address"
                      type="email"
                      autoComplete="username"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label>Password</label>
                    <input
                      aria-label="Password"
                      type="password"
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                  </div>
                  {error && (
                    <div className="form-error" role="alert">
                      {error}
                    </div>
                  )}
                  <button className="btn btn-primary" style={{ width: '100%', marginTop: 18 }} disabled={loading}>
                    {loading ? (
                      <>
                        <Loader2 className="spin" /> Signing in…
                      </>
                    ) : (
                      'Sign in with staff email'
                    )}
                  </button>
                </form>
                <div style={{ marginTop: 12, textAlign: 'center' }}>
                  <Link href="/" className="quick-link" style={{ justifyContent: 'center' }}>
                    Return to website
                  </Link>
                </div>
              </div>
            )}
          </div>
        </section>
      )}
    </>
  );
}
