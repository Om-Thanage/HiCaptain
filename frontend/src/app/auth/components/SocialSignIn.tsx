'use client';

import { useEffect, useState } from 'react';
import { Github } from 'lucide-react';
import api from '@/lib/api';
import { authService } from '@/services/auth';

type Providers = { google: boolean; github: boolean };

export default function SocialSignIn({ invitation }: { invitation?: string }) {
  // Only offer providers this deployment has credentials for; a dead button is worse than none.
  const [providers, setProviders] = useState<Providers | null>(null);
  useEffect(() => {
    api.get<Providers>('/auth/oauth/providers')
      .then(response => setProviders(response.data))
      .catch(() => setProviders({ google: false, github: false }));
  }, []);
  if (!providers || (!providers.google && !providers.github)) return null;
  return <div className="hc-social-auth">
    <div className="hc-social-divider"><span>{invitation ? 'or join with' : 'or continue with'}</span></div>
    <div className="hc-social-buttons">
      {providers.google && <a href={authService.socialStartUrl('google', invitation)}><span className="hc-google-mark" aria-hidden="true">G</span> Google</a>}
      {providers.github && <a href={authService.socialStartUrl('github', invitation)}><Github size={18} aria-hidden="true" /> GitHub</a>}
    </div>
  </div>;
}
