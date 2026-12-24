import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Appointment Status',
  robots: { index: false, follow: false },
};

export default function AppointmentStatusLayout({ children }: { children: React.ReactNode }) {
  return children;
}
