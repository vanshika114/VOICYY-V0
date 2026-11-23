import React, { useEffect, useState } from 'react';
import { Check, Download, LogOut, Palette, Save } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiClient } from '../../services/apiClient';
import { OutputLanguage } from '../../types/voicyy';
import { DASHBOARD_THEMES, EXTENSIBLE_LANGUAGE_ROADMAP } from '../../utils/formHelpers';

export const SettingsView: React.FC = () => {
  const {
    user,
    updateUser,
    logout,
    dashboardTheme,
    setDashboardTheme,
    setRoute,
    pushToast,
  } = useApp();

  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [role, setRole] = useState(user?.role ?? '');
  const [organization, setOrganization] = useState(user?.organization ?? '');
  const [preferredUiLanguage, setPreferredUiLanguage] = useState<OutputLanguage>(
    user?.preferredUiLanguage ?? 'en'
  );
  const [defaultOutputLanguage, setDefaultOutputLanguage] = useState<OutputLanguage>(
    user?.defaultOutputLanguage ?? 'en'
  );
  const [notifPrefs, setNotifPrefs] = useState(
    user?.notificationPrefs ?? {
      newResponseAlert: true,
      voiceSubmissionAlert: true,
      weeklyDigest: false,
      timerExpirySummary: true,
    }
  );
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!user) return;
    setDisplayName(user.displayName);
    setRole(user.role);
    setOrganization(user.organization);
    setPreferredUiLanguage(user.preferredUiLanguage);
    setDefaultOutputLanguage(user.defaultOutputLanguage);
    setNotifPrefs(user.notificationPrefs);
  }, [user]);

  if (!user) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateUser({
        displayName: displayName.trim() || user.displayName,
        role: role.trim() || user.role,
        organization: organization.trim() || user.organization,
        preferredUiLanguage,
        defaultOutputLanguage,
        notificationPrefs: notifPrefs,
      });
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Failed to save preferences', 'warning');
    } finally {
      setSaving(false);
    }
  };

  const handleExportWorkspace = async () => {
    setExporting(true);
    try {
      const payload = await apiClient.exportWorkspace();
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `voicyy-workspace-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      pushToast('Workspace data exported as JSON', 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Export failed', 'warning');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h1
          className="text-2xl font-bold font-display tracking-tight"
          style={{ color: 'var(--text-primary)' }}
        >
          Settings
        </h1>
        <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
          Manage your profile, multilingual defaults, dashboard theme, and notification rules.
        </p>
      </div>

      <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-6">
        {/* Profile Settings */}
        <section
          className="border p-5 sm:p-6 space-y-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            borderRadius: 'var(--radius-card)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <h2 className="text-base font-semibold font-display" style={{ color: 'var(--text-primary)' }}>
            Account Profile
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Display Name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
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
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Account Email
              </label>
              <input
                type="email"
                readOnly
                value={user.email}
                className="w-full px-3 py-2 text-sm border opacity-75"
                style={{
                  backgroundColor: 'var(--bg-secondary)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                  borderRadius: 'var(--radius-control)',
                }}
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Role / Title
              </label>
              <input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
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
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Organization
              </label>
              <input
                type="text"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                className="w-full px-3 py-2 text-sm border"
                style={{
                  backgroundColor: 'var(--bg-secondary)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                  borderRadius: 'var(--radius-control)',
                }}
              />
            </div>
          </div>
        </section>

        {/* Language & Voice Defaults */}
        <section
          className="border p-5 sm:p-6 space-y-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            borderRadius: 'var(--radius-card)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div>
            <h2 className="text-base font-semibold font-display" style={{ color: 'var(--text-primary)' }}>
              Language & Default Output Preferences
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              Configure default translated caption language for newly created forms and voice questions.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="pref-ui-lang"
                className="block text-xs font-medium mb-1.5"
                style={{ color: 'var(--text-secondary)' }}
              >
                Workspace Interface Language
              </label>
              <select
                id="pref-ui-lang"
                value={preferredUiLanguage}
                onChange={(e) => setPreferredUiLanguage(e.target.value as OutputLanguage)}
                className="w-full px-3 py-2 text-sm border"
                style={{
                  backgroundColor: 'var(--bg-secondary)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                <option value="en">English (EN)</option>
                <option value="hi">Hindi (हिन्दी)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="pref-output-lang"
                className="block text-xs font-medium mb-1.5"
                style={{ color: 'var(--text-secondary)' }}
              >
                Default Form Output Language
              </label>
              <select
                id="pref-output-lang"
                value={defaultOutputLanguage}
                onChange={(e) => setDefaultOutputLanguage(e.target.value as OutputLanguage)}
                className="w-full px-3 py-2 text-sm border"
                style={{
                  backgroundColor: 'var(--bg-secondary)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                <option value="en">English (EN)</option>
                <option value="hi">Hindi (हिन्दी)</option>
              </select>
            </div>
          </div>

          <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            Respondents never have to pick their spoken language manually. VOICYY automatically
            detects English, Hindi, and mixed EN-HI code-switching while preserving the original
            transcript separately from translated captions. Architecture ready for expansion:{' '}
            {EXTENSIBLE_LANGUAGE_ROADMAP.slice(0, 6).join(', ')} &amp; 40+ more.
          </p>
        </section>

        {/* Theme Preferences */}
        <section
          className="border p-5 sm:p-6 space-y-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            borderRadius: 'var(--radius-card)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold font-display" style={{ color: 'var(--text-primary)' }}>
              Theme Preferences
            </h2>
            <button
              type="button"
              onClick={() => setRoute('themes')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border hover:bg-[var(--bg-hover)]"
              style={{
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
                borderRadius: 'var(--radius-control)',
              }}
            >
              <Palette className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
              Open Form Appearance Studio
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {DASHBOARD_THEMES.map((t) => {
              const active = t.id === dashboardTheme;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDashboardTheme(t.id)}
                  className="p-3 border text-left transition-colors"
                  style={{
                    borderColor: active ? 'var(--accent-primary)' : 'var(--border-hairline)',
                    backgroundColor: active ? 'var(--accent-primary-soft)' : 'var(--bg-secondary)',
                    borderRadius: 'var(--radius-control)',
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {t.name}
                    </span>
                    {active && <Check className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Notification Preferences */}
        <section
          className="border p-5 sm:p-6 space-y-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            borderRadius: 'var(--radius-card)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <h2 className="text-base font-semibold font-display" style={{ color: 'var(--text-primary)' }}>
            Notification Preferences
          </h2>

          <div className="space-y-3">
            {(
              [
                {
                  key: 'newResponseAlert',
                  label: 'New Response Alerts',
                  desc: 'Notify in workspace when any form receives a submission',
                },
                {
                  key: 'voiceSubmissionAlert',
                  label: 'Voice Recording Alerts',
                  desc: 'Prioritize notifications when spoken audio is captured',
                },
                {
                  key: 'timerExpirySummary',
                  label: 'Auto-Submitted Timer Alerts',
                  desc: 'Flag submissions that were finalized automatically by a timer',
                },
                {
                  key: 'weeklyDigest',
                  label: 'Weekly Activity Digest',
                  desc: 'Receive a summary of response volume and completion rates',
                },
              ] as const
            ).map((item) => (
              <label
                key={item.key}
                className="flex items-center justify-between gap-4 cursor-pointer"
              >
                <div>
                  <span className="text-sm font-medium block" style={{ color: 'var(--text-primary)' }}>
                    {item.label}
                  </span>
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    {item.desc}
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={notifPrefs[item.key]}
                  onChange={(e) =>
                    setNotifPrefs((prev) => ({ ...prev, [item.key]: e.target.checked }))
                  }
                  className="w-4 h-4 accent-[var(--accent-primary)]"
                />
              </label>
            ))}
          </div>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--accent-contrast)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      </form>

      {/* Account & Export Controls */}
      <section
        className="border p-5 sm:p-6 space-y-4"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
          borderRadius: 'var(--radius-card)',
        }}
      >
        <h2 className="text-base font-semibold font-display" style={{ color: 'var(--text-primary)' }}>
          Account & Workspace Export
        </h2>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          All forms, voice recordings, transcripts, translations, and settings belong exclusively to{' '}
          <strong style={{ color: 'var(--text-primary)' }}>{user.displayName}</strong> ({user.email}).
          Export your workspace records as JSON or sign out below.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExportWorkspace()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border hover:bg-[var(--bg-hover)] disabled:opacity-50"
            style={{
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            <Download className="w-3.5 h-3.5" />
            {exporting ? 'Exporting...' : 'Export Workspace JSON'}
          </button>

          <button
            type="button"
            onClick={() => void logout()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border hover:bg-[var(--bg-hover)]"
            style={{
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-secondary)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </section>
    </div>
  );
};
