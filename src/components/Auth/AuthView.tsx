import React, { useEffect, useState } from 'react';
import { ArrowRight, KeyRound, Lock, Mail, RefreshCw, ShieldCheck, UserPlus } from 'lucide-react';
import { AuthStatusResponse } from '../../services/apiClient';
import { VoicyyLogo } from '../Common/VoicyyLogo';

interface AuthViewProps {
  authStatus: AuthStatusResponse | null;
  onRefreshAuthStatus: () => Promise<AuthStatusResponse | null>;
  onClaimAdmin: (passcode: string) => Promise<void>;
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (params: {
    email: string;
    password: string;
    displayName: string;
    organization?: string;
  }) => Promise<void>;
}

export const AuthView: React.FC<AuthViewProps> = ({
  authStatus,
  onRefreshAuthStatus,
  onClaimAdmin,
  onLogin,
  onRegister,
}) => {
  // Only show initialization setup when NO environment passcode is set AND account is not yet claimed
  const showInitializeSetup = Boolean(
    authStatus && authStatus.needsAdminClaim && !authStatus.envPasscodeActive
  );
  const envConfigured = Boolean(authStatus?.envPasscodeActive);

  const [mode, setMode] = useState<'login' | 'register'>('login');

  // Claim state
  const [claimPasscode, setClaimPasscode] = useState('');
  const [claimConfirm, setClaimConfirm] = useState('');

  // Login state
  const [email, setEmail] = useState(authStatus?.testAccountEmail || 'ananya@voicyy.io');
  const [password, setPassword] = useState('');

  // Register state
  const [regName, setRegName] = useState('');
  const [regOrg, setRegOrg] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [retryingStatus, setRetryingStatus] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync default email & clear stale claim errors if server transitions from setup -> login
  useEffect(() => {
    if (authStatus?.testAccountEmail) {
      setEmail((prev) => prev || authStatus.testAccountEmail);
    }
    if (!showInitializeSetup) {
      setClaimPasscode('');
      setClaimConfirm('');
      setError(null);
    }
  }, [authStatus?.testAccountEmail, showInitializeSetup]);

  // Re-check auth status on window focus when setup screen is visible
  useEffect(() => {
    if (!showInitializeSetup) return;
    const onFocus = () => {
      void onRefreshAuthStatus();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [onRefreshAuthStatus, showInitializeSetup]);

  const handleRetryStatus = async () => {
    setRetryingStatus(true);
    setError(null);
    try {
      await onRefreshAuthStatus();
    } finally {
      setRetryingStatus(false);
    }
  };

  const handleClaimSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (claimPasscode.length < 6) {
      setError('Please choose a passcode of at least 6 characters.');
      return;
    }
    if (claimPasscode !== claimConfirm) {
      setError('Passcodes do not match.');
      return;
    }
    try {
      setSubmitting(true);
      await onClaimAdmin(claimPasscode);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to initialize passcode.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      setSubmitting(true);
      await onLogin(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Incorrect email or passcode.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      setSubmitting(true);
      await onRegister({
        email: regEmail,
        password: regPassword,
        displayName: regName,
        organization: regOrg,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-screen flex flex-col justify-center items-center p-4 sm:p-8"
      style={{
        backgroundColor: 'var(--bg-canvas)',
        color: 'var(--text-primary)',
      }}
    >
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <VoicyyLogo />
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Multilingual Voice-Enabled Feedback Platform
          </p>
        </div>

        <div
          className="border p-6 sm:p-7 space-y-5"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            borderRadius: 'var(--radius-card)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          {!authStatus ? (
            <div className="py-6 text-center space-y-3">
              <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                Unable to verify workspace authentication status
              </p>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Confirm the VOICYY server is running and retry.
              </p>
              <button
                type="button"
                disabled={retryingStatus}
                onClick={() => void handleRetryStatus()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-contrast)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${retryingStatus ? 'animate-spin' : ''}`} />
                {retryingStatus ? 'Checking...' : 'Retry Connection'}
              </button>
            </div>
          ) : showInitializeSetup ? (
            <>
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                  <h1 className="text-lg font-bold font-display">
                    Initialize VOICYY Test Account
                  </h1>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  Set an initial server-hashed passcode for{' '}
                  <strong style={{ color: 'var(--text-primary)' }}>
                    {authStatus.testAccountDisplayName || 'VOICYY Test Account'}
                  </strong>{' '}
                  ({authStatus.testAccountEmail}). This account stores all your forms, voice
                  recordings, transcripts, and translations securely.
                </p>
              </div>

              <form onSubmit={(e) => void handleClaimSubmit(e)} className="space-y-4">
                <div>
                  <label
                    htmlFor="claim-passcode"
                    className="block text-xs font-medium mb-1.5"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Create Passcode (min. 6 characters)
                  </label>
                  <input
                    id="claim-passcode"
                    type="password"
                    required
                    minLength={6}
                    value={claimPasscode}
                    onChange={(e) => setClaimPasscode(e.target.value)}
                    placeholder="Enter a passcode..."
                    className="w-full px-3.5 py-2.5 text-sm border"
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                      borderRadius: 'var(--radius-control)',
                    }}
                  />
                </div>

                <div>
                  <label
                    htmlFor="claim-passcode-confirm"
                    className="block text-xs font-medium mb-1.5"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Confirm Passcode
                  </label>
                  <input
                    id="claim-passcode-confirm"
                    type="password"
                    required
                    minLength={6}
                    value={claimConfirm}
                    onChange={(e) => setClaimConfirm(e.target.value)}
                    placeholder="Re-enter passcode..."
                    className="w-full px-3.5 py-2.5 text-sm border"
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                      borderRadius: 'var(--radius-control)',
                    }}
                  />
                </div>

                {error && (
                  <p className="text-xs font-medium" style={{ color: 'var(--status-danger)' }}>
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold cursor-pointer disabled:opacity-60"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--accent-contrast)',
                    borderRadius: 'var(--radius-control)',
                  }}
                >
                  {submitting ? 'Initializing...' : 'Initialize Account & Enter'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            </>
          ) : (
            <>
              {/* Mode Tabs: Sign In / New Account */}
              <div
                className="grid grid-cols-2 p-1 gap-1"
                style={{
                  backgroundColor: 'var(--bg-secondary)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className="py-2 text-xs font-semibold transition-colors"
                  style={{
                    borderRadius: 'calc(var(--radius-control) - 2px)',
                    backgroundColor: mode === 'login' ? 'var(--bg-surface)' : 'transparent',
                    color: mode === 'login' ? 'var(--text-primary)' : 'var(--text-secondary)',
                  }}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError(null);
                  }}
                  className="py-2 text-xs font-semibold transition-colors"
                  style={{
                    borderRadius: 'calc(var(--radius-control) - 2px)',
                    backgroundColor: mode === 'register' ? 'var(--bg-surface)' : 'transparent',
                    color: mode === 'register' ? 'var(--text-primary)' : 'var(--text-secondary)',
                  }}
                >
                  New Account
                </button>
              </div>

              {mode === 'login' ? (
                <form onSubmit={(e) => void handleLoginSubmit(e)} className="space-y-4">
                  <div className="space-y-1">
                    <h1 className="text-lg font-bold font-display">
                      VOICYY Test Account Login
                    </h1>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {envConfigured
                        ? 'Enter your configured administrator passcode to access the VOICYY workspace.'
                        : 'Sign in with your administrator email and passcode.'}
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="login-email"
                      className="block text-xs font-medium mb-1.5"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      Administrator Email
                    </label>
                    <div className="relative">
                      <Mail
                        className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
                        style={{ color: 'var(--text-muted)' }}
                      />
                      <input
                        id="login-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full pl-9 pr-3 py-2.5 text-sm border"
                        style={{
                          backgroundColor: 'var(--bg-secondary)',
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-primary)',
                          borderRadius: 'var(--radius-control)',
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="login-password"
                      className="block text-xs font-medium mb-1.5"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      Passcode
                    </label>
                    <div className="relative">
                      <Lock
                        className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
                        style={{ color: 'var(--text-muted)' }}
                      />
                      <input
                        id="login-password"
                        type="password"
                        required
                        autoFocus
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your existing passcode..."
                        className="w-full pl-9 pr-3 py-2.5 text-sm border"
                        style={{
                          backgroundColor: 'var(--bg-secondary)',
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--text-primary)',
                          borderRadius: 'var(--radius-control)',
                        }}
                      />
                    </div>
                  </div>

                  {error && (
                    <p className="text-xs font-medium" style={{ color: 'var(--status-danger)' }}>
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold cursor-pointer disabled:opacity-60"
                    style={{
                      backgroundColor: 'var(--accent-primary)',
                      color: 'var(--accent-contrast)',
                      borderRadius: 'var(--radius-control)',
                    }}
                  >
                    {submitting ? 'Verifying Passcode...' : 'Sign In to Dashboard'}
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  {authStatus.testAccountEmail && (
                    <p className="text-[11px] text-center" style={{ color: 'var(--text-muted)' }}>
                      Primary account: {authStatus.testAccountDisplayName} (
                      {authStatus.testAccountEmail})
                    </p>
                  )}
                </form>
              ) : (
                <form onSubmit={(e) => void handleRegisterSubmit(e)} className="space-y-3.5">
                  <div>
                    <label
                      htmlFor="reg-name"
                      className="block text-xs font-medium mb-1"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      Display Name
                    </label>
                    <input
                      id="reg-name"
                      type="text"
                      required
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="e.g., Priya Nair"
                      className="w-full px-3 py-2 text-sm border"
                      style={{
                        backgroundColor: 'var(--bg-secondary)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-primary)',
                        borderRadius: 'var(--radius-control)',
                      }}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="reg-org"
                      className="block text-xs font-medium mb-1"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      Organization (optional)
                    </label>
                    <input
                      id="reg-org"
                      type="text"
                      value={regOrg}
                      onChange={(e) => setRegOrg(e.target.value)}
                      placeholder="e.g., Research Team"
                      className="w-full px-3 py-2 text-sm border"
                      style={{
                        backgroundColor: 'var(--bg-secondary)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-primary)',
                        borderRadius: 'var(--radius-control)',
                      }}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="reg-email"
                      className="block text-xs font-medium mb-1"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      Email Address
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="you@organization.com"
                      className="w-full px-3 py-2 text-sm border"
                      style={{
                        backgroundColor: 'var(--bg-secondary)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-primary)',
                        borderRadius: 'var(--radius-control)',
                      }}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="reg-pass"
                      className="block text-xs font-medium mb-1"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      Passcode (min. 6 characters)
                    </label>
                    <input
                      id="reg-pass"
                      type="password"
                      required
                      minLength={6}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Create a passcode..."
                      className="w-full px-3 py-2 text-sm border"
                      style={{
                        backgroundColor: 'var(--bg-secondary)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--text-primary)',
                        borderRadius: 'var(--radius-control)',
                      }}
                    />
                  </div>

                  {error && (
                    <p className="text-xs font-medium" style={{ color: 'var(--status-danger)' }}>
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold cursor-pointer disabled:opacity-60"
                    style={{
                      backgroundColor: 'var(--accent-primary)',
                      color: 'var(--accent-contrast)',
                      borderRadius: 'var(--radius-control)',
                    }}
                  >
                    <UserPlus className="w-4 h-4" />
                    {submitting ? 'Creating Account...' : 'Create Isolated Workspace'}
                  </button>
                </form>
              )}
            </>
          )}
        </div>

        <div
          className="flex items-center justify-center gap-2 text-xs"
          style={{ color: 'var(--text-muted)' }}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Account-isolated storage · Server-side speech & translation processing</span>
        </div>
      </div>
    </div>
  );
};
