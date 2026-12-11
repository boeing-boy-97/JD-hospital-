'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { handleFirestoreError, OperationType } from '@/lib/firestore-errors';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'bansods685@gmail.com';

interface FirebaseContextValue {
  user: User | null;
  authReady: boolean;
  profileReady: boolean;
  isAdmin: boolean;
  adminChecked: boolean;
}

const FirebaseContext = createContext<FirebaseContextValue>({
  user: null,
  authReady: false,
  profileReady: false,
  isAdmin: false,
  adminChecked: false,
});

export function useFirebaseAuth() {
  return useContext(FirebaseContext);
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class FirebaseErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <section className="section section-tint">
          <div className="container" style={{ maxWidth: 680 }}>
            <div className="form-card">
              <span className="eyebrow">Account service notice</span>
              <h2>Unable to complete this request</h2>
              <p>
                A permission or connection issue interrupted your account request.
                Please refresh the page or sign in again.
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  this.setState({ hasError: false, message: '' });
                  window.location.reload();
                }}
              >
                Reload page
              </button>
            </div>
          </div>
        </section>
      );
    }
    return this.props.children;
  }
}

async function ensureUserProfiles(user: User) {
  if (!user.emailVerified || !user.email) return;

  const publicPath = `users/${user.uid}/public`;
  const publicRef = doc(db, 'users', user.uid, 'public', 'profile');
  try {
    const snap = await getDoc(publicRef);
    if (!snap.exists()) {
      const displayName = (user.displayName || user.email.split('@')[0] || 'JD Patient')
        .trim()
        .slice(0, 120);
      const payload: Record<string, unknown> = {
        userId: user.uid,
        displayName,
        role: 'patient',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (user.photoURL && user.photoURL.length <= 500) {
        payload.photoURL = user.photoURL;
      }
      await setDoc(publicRef, payload);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${publicPath}/profile`);
  }

  const privatePath = `users/${user.uid}/private`;
  const privateRef = doc(db, 'users', user.uid, 'private', 'info');
  try {
    const snap = await getDoc(privateRef);
    if (!snap.exists()) {
      await setDoc(privateRef, {
        userId: user.uid,
        email: user.email.slice(0, 200),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${privatePath}/info`);
  }
}

async function resolveAdminRole(user: User): Promise<boolean> {
  if (!user.emailVerified) return false;
  if (user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL) return true;
  const adminPath = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, adminPath);
  }
}

export default function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileReady, setProfileReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminChecked, setAdminChecked] = useState(false);

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      if (!active) return;
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        setProfileReady(true);
        setIsAdmin(false);
        setAdminChecked(true);
        return;
      }

      setProfileReady(false);
      setAdminChecked(false);

      try {
        await ensureUserProfiles(nextUser);
      } catch (err) {
        console.error('[auth] profile sync failed:', err);
      } finally {
        if (active) setProfileReady(true);
      }

      try {
        const adminStatus = await resolveAdminRole(nextUser);
        if (active) {
          setIsAdmin(adminStatus);
          setAdminChecked(true);
        }
      } catch (err) {
        console.error('[auth] admin check failed:', err);
        if (active) {
          setIsAdmin(false);
          setAdminChecked(true);
        }
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return (
    <FirebaseContext.Provider value={{ user, authReady, profileReady, isAdmin, adminChecked }}>
      {children}
    </FirebaseContext.Provider>
  );
}
