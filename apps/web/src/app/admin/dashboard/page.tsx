import { redirect } from 'next/navigation';
import { requireVerifiedAdminSession } from '@/lib/admin-session';

export const dynamic = 'force-dynamic';

export default async function AdminDashboardAliasPage() {
  const access = await requireVerifiedAdminSession();
  if (!access.ok) {
    redirect('/admin/login');
  }
  redirect('/admin/console');
}
