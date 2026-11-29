'use client';

import { useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { AdminSidebar } from '@/components/admin/layout/AdminSidebar';
import { WhatsAppInbox, type InboxRequest } from '@/components/admin/whatsapp/WhatsAppInbox';

export default function WhatsAppPage() {
  const { user, role, loading, isAdmin } = useAuth();
  const router = useRouter();
  const allowed = isAdmin && role?.active !== false;
  useEffect(() => {
    if (loading) return;
    if (!user) router.replace('/admin/login');
    else if (!allowed) router.replace('/unauthorized');
  }, [user, loading, allowed, router]);

  const request: InboxRequest = useCallback(async <T,>(path: string, init?: RequestInit): Promise<T> => {
    if (!user) throw new Error('Please sign in to continue.');
    const headers = new Headers(init?.headers);
    headers.set('Authorization', `Bearer ${await user.getIdToken()}`);
    if (init?.body) headers.set('Content-Type', 'application/json');
    const response = await fetch(path, { ...init, headers, cache: 'no-store' });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Unable to complete this request.');
    return data as T;
  }, [user]);

  if (loading || !user || !allowed) return <div className="min-h-screen bg-[#f6f8f7] flex items-center justify-center text-sm text-emerald-900" role="status">Loading your workspace…</div>;
  return <><AdminSidebar /><main className="lg:ml-64"><WhatsAppInbox request={request} /></main></>;
}
