import { Suspense } from 'react';
import type { Metadata } from 'next';
import AuthExperience from '@/components/AuthExperience';

export const metadata: Metadata = {
  title: 'Patient Sign In & Account Portal',
  description:
    'Sign in securely with Google on the JD Hospital Patient Portal to book appointments, review upcoming visits, and manage care preferences.',
};

export default function Page() {
  return (
    <Suspense
      fallback={
        <section className="auth-shell">
          <div className="container" style={{ maxWidth: 680 }}>
            <div className="auth-card">
              <div className="auth-loading">Loading patient sign-in…</div>
            </div>
          </div>
        </section>
      }
    >
      <AuthExperience initialMode="patient" />
    </Suspense>
  );
}
