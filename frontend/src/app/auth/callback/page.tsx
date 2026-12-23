'use client';

import { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';

function AuthCallbackInner() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const handleCallback = () => {
      // GitHub OAuth callback
      const githubConnected = searchParams.get('connected');
      const githubUsername = searchParams.get('username');
      const githubError = searchParams.get('error');
      
      // Google Calendar OAuth callback
      const googleAuth = searchParams.get('google_auth');
      
      if (githubConnected === 'true' && githubUsername) {
        toast.success(`GitHub connected successfully! Welcome ${githubUsername}`);
        router.push('/settings?tab=integrations');
      } else if (githubError) {
        const errorMessage = searchParams.get('message') || 'Failed to connect GitHub';
        toast.error(`GitHub connection failed: ${errorMessage}`);
        router.push('/settings?tab=integrations');
      } else if (googleAuth === 'success') {
        toast.success('Google Calendar connected successfully!');
        router.push('/settings?tab=integrations');
      } else if (googleAuth === 'error') {
        toast.error('Failed to connect Google Calendar');
        router.push('/settings?tab=integrations');
      } else {
        // No valid callback parameters, redirect to settings
        router.push('/settings');
      }
    };

    handleCallback();
  }, [router, searchParams]);

  return (
    <div className="min-h-screen bg-[#f8f5f2] flex items-center justify-center p-6" role="status">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-2 border-[#e6ddff] border-t-[#7a5ce0] mx-auto" aria-hidden="true"></div>
        <h2 className="text-xl font-extrabold tracking-tight text-[#241c1d] mt-5">Connecting your account…</h2>
        <p className="text-[#716a66] mt-2 text-sm">This takes a moment. You will be sent back automatically.</p>
      </div>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#f8f5f2] flex items-center justify-center p-6" role="status">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-2 border-[#e6ddff] border-t-[#7a5ce0] mx-auto" aria-hidden="true"></div>
        <h2 className="text-xl font-extrabold tracking-tight text-[#241c1d] mt-5">Connecting your account…</h2>
        <p className="text-[#716a66] mt-2 text-sm">This takes a moment. You will be sent back automatically.</p>
      </div>
    </div>
    }>
      <AuthCallbackInner />
    </Suspense>
  );
}