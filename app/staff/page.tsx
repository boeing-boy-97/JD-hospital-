import type { Metadata } from 'next';
import StaffPortal from '@/components/StaffPortal';

export const metadata: Metadata = {
  title: 'Doctor & Staff Clinical Portal',
  description:
    'Authorised clinical workspace for JD Hospital doctors, staff, and the hospital owner to view patient details and manage appointments.',
  robots: { index: false, follow: false },
};

export default function Page() {
  return <StaffPortal />;
}
