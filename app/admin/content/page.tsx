import { redirect } from 'next/navigation';
import AdminContentManager from '@/components/AdminContentManager';
import FirebaseAdminGate from '@/components/FirebaseAdminGate';
import { requireAdmin } from '@/lib/supabase-server';

export default async function Page() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return <FirebaseAdminGate mode="content" />;
  }
  const { user, admin } = await requireAdmin();
  if (!user || !admin) redirect('/admin/login');
  return <AdminContentManager />;
}
