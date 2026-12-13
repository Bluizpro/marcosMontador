'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/services/supabase';
import type { Session } from '@supabase/supabase-js';
import AdminLogin from '@/components/admin/Login';
import GalleryManager from '@/components/admin/GalleryManager';

export default function AdminPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
      </div>
    );
  }

  return session ? <GalleryManager userEmail={session.user.email} /> : <AdminLogin />;
}
