import type { Metadata } from 'next';
import AuthExperience from '@/components/AuthExperience';

export const metadata: Metadata = {
  title: 'Sign In & Account Portal',
  description:
    'Sign in securely with Google via Firebase Authentication to manage your JD Hospital care preferences, saved doctors, and authorised staff access.',
};

export default function Page() {
  return <AuthExperience initialMode="patient" />;
}
