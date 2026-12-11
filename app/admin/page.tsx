import { redirect } from 'next/navigation';
import AdminDashboard from '@/components/AdminDashboard';
import FirebaseAdminGate from '@/components/FirebaseAdminGate';
import { requireAdmin } from '@/lib/supabase-server';

export default async function Page() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return <FirebaseAdminGate mode="dashboard" />;
  }
  const { user, admin } = await requireAdmin();
  if (!user || !admin) redirect('/admin/login');
  return <AdminDashboard email={user.email || 'Administrator'} />;
}
