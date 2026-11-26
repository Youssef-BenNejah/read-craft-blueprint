import React, { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { LogOut, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { lovable } from '@/integrations/lovable/index';
import { useProjectStore } from '@/store/projectStore';
import { toast } from 'sonner';

const GoogleLogo = () => (
  <svg aria-hidden="true" width="18" height="18" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
);

const AuthScreen: React.FC = () => {
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    if (mode === 'in') {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) toast.error(error.message);
    } else {
      const { error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
      if (error) toast.error(error.message); else setSent(true);
    }
    setBusy(false);
  };

  const google = async () => {
    const result = await lovable.auth.signInWithOAuth('google', { redirect_uri: window.location.origin });
    if (result.error) toast.error('Google sign-in failed');
  };

  const input = 'w-full bg-surface-card border border-brd-subtle rounded-md px-3 py-2 text-sm text-txt-primary outline-none focus:border-primary';
  return (
    <div className="min-h-screen bg-surface-primary flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-surface-card border border-brd-subtle rounded-xl p-6 space-y-4">
        <div>
          <h1 className="font-mono text-xl font-bold text-txt-primary">NEXUS</h1>
          <p className="text-sm text-txt-muted">{mode === 'in' ? 'Sign in to your workspace' : 'Create your account'}</p>
        </div>
        {sent ? (
          <p className="text-sm text-txt-secondary">Check your email to confirm your account, then sign in.</p>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <input className={input} type="email" required placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} />
            <input className={input} type="password" required minLength={6} placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} />
            <button disabled={busy} className="w-full py-2 bg-primary text-primary-foreground rounded-md text-sm font-semibold disabled:opacity-60">
              {busy ? 'Please wait…' : mode === 'in' ? 'Sign in' : 'Sign up'}
            </button>
          </form>
        )}
        <button type="button" onClick={google}
          className="w-full flex items-center justify-center gap-[10px] px-3 py-2 rounded-md text-sm font-medium bg-[#FFFFFF] text-[#1F1F1F] border border-[#747775]">
          <GoogleLogo /> Continue with Google
        </button>
        <button type="button" onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setSent(false); }} className="w-full text-xs text-txt-muted hover:text-primary">
          {mode === 'in' ? "No account? Sign up" : 'Already have an account? Sign in'}
        </button>
      </div>
    </div>
  );
};

const AuthGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const { loadProjects } = useProjectStore();

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    return () => sub.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id;
  useEffect(() => { if (userId) loadProjects(); }, [userId, loadProjects]);

  if (session === undefined) {
    return <div className="min-h-screen bg-surface-primary flex items-center justify-center"><Loader2 className="animate-spin text-txt-muted" /></div>;
  }
  if (!session) return <AuthScreen />;
  return (
    <>
      {children}
      <button onClick={() => supabase.auth.signOut()} title="Sign out" aria-label="Sign out"
        className="fixed bottom-4 right-4 z-50 p-2 rounded-full bg-surface-card border border-brd-subtle text-txt-muted hover:text-nexus-red shadow-lg">
        <LogOut size={16} />
      </button>
    </>
  );
};

export default AuthGate;
