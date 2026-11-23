import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { Sidebar } from './components/Layout/Sidebar';
import { TopBar } from './components/Layout/TopBar';
import { DashboardView } from './components/Dashboard/DashboardView';
import { MyFormsView } from './components/Forms/MyFormsView';
import { FormBuilderView } from './components/Builder/FormBuilderView';
import { ResponsesView } from './components/Responses/ResponsesView';
import { AnalyticsView } from './components/Analytics/AnalyticsView';
import { ThemeStudioView } from './components/Themes/ThemeStudioView';
import { SettingsView } from './components/Settings/SettingsView';
import { RespondentFormView } from './components/Respondent/RespondentFormView';
import { ToastStack } from './components/Common/ToastStack';
import { AuthView } from './components/Auth/AuthView';
import { apiClient, PublicFormPayload } from './services/apiClient';

const PublicFormLoader: React.FC<{ slug: string; onExit: () => void }> = ({ slug, onExit }) => {
  const [loading, setLoading] = useState(true);
  const [publicForm, setPublicForm] = useState<PublicFormPayload | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMsg(null);
    apiClient
      .getPublicForm(slug)
      .then((res) => {
        if (active) setPublicForm(res.form);
      })
      .catch((err) => {
        if (active) {
          setPublicForm(null);
          setErrorMsg(
            err instanceof Error ? err.message : 'Form not found or no longer accepting responses.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div
        className="min-h-screen flex items-center justify-center p-6"
        style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
      >
        <div className="flex items-center gap-2.5 text-sm">
          <Loader2 className="w-5 h-5 animate-spin" style={{ color: 'var(--accent-primary)' }} />
          <span>Loading VOICYY form...</span>
        </div>
      </div>
    );
  }

  if (!publicForm || errorMsg) {
    return (
      <div
        className="min-h-screen flex items-center justify-center p-6"
        style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
      >
        <div
          className="max-w-md w-full border p-8 text-center space-y-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            borderRadius: 'var(--radius-card)',
          }}
        >
          <h1 className="text-xl font-bold font-display">Form Unavailable</h1>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            {errorMsg || 'This form link may be outdated, unpublished, or removed.'}
          </p>
          <button
            type="button"
            onClick={onExit}
            className="px-5 py-2.5 text-sm font-medium"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--accent-contrast)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            Go to VOICYY Workspace
          </button>
        </div>
        <ToastStack />
      </div>
    );
  }

  return (
    <>
      <RespondentFormView
        key={`live_${publicForm.id}`}
        form={publicForm}
        isPreview={false}
        onExit={onExit}
      />
      <ToastStack />
    </>
  );
};

const WorkspaceRouter: React.FC = () => {
  const {
    authLoading,
    authStatus,
    refreshAuthStatus,
    user,
    claimAdminPasscode,
    login,
    register,
    route,
    forms,
    previewFormId,
    closeFormPreview,
    publishedFormSlug,
    exitPublishedForm,
  } = useApp();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // 1. Live Published Respondent View (#/f/:slug) — works publicly without admin login
  if (publishedFormSlug) {
    return <PublicFormLoader slug={publishedFormSlug} onExit={exitPublishedForm} />;
  }

  // 2. Auth Loading State
  if (authLoading) {
    return (
      <div
        className="min-h-screen flex items-center justify-center p-6"
        style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
      >
        <div className="flex items-center gap-2.5 text-sm">
          <Loader2 className="w-5 h-5 animate-spin" style={{ color: 'var(--accent-primary)' }} />
          <span>Connecting to VOICYY...</span>
        </div>
      </div>
    );
  }

  // 3. Unauthenticated Admin Sign-In / First-Run Passcode Claim
  if (!user) {
    return (
      <>
        <AuthView
          authStatus={authStatus}
          onRefreshAuthStatus={refreshAuthStatus}
          onClaimAdmin={claimAdminPasscode}
          onLogin={login}
          onRegister={register}
        />
        <ToastStack />
      </>
    );
  }

  // 4. Preview Mode (Authenticated Admin)
  if (previewFormId) {
    const previewForm = forms.find((f) => f.id === previewFormId);
    if (previewForm) {
      return (
        <>
          <RespondentFormView
            key={`preview_${previewForm.id}`}
            form={previewForm}
            isPreview={true}
            onExit={closeFormPreview}
          />
          <ToastStack />
        </>
      );
    }
  }

  // 5. Main Admin Workspace Layout
  const renderRouteView = () => {
    switch (route) {
      case 'dashboard':
        return <DashboardView />;
      case 'forms':
        return <MyFormsView />;
      case 'builder':
        return <FormBuilderView />;
      case 'responses':
        return <ResponsesView />;
      case 'analytics':
        return <AnalyticsView />;
      case 'themes':
        return <ThemeStudioView />;
      case 'settings':
        return <SettingsView />;
    }
  };

  return (
    <div
      className="min-h-screen flex"
      style={{
        backgroundColor: 'var(--bg-canvas)',
        color: 'var(--text-primary)',
      }}
    >
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar onOpenMobileMenu={() => setMobileMenuOpen(true)} />
        <main className="flex-1 p-4 sm:p-6 lg:p-8">{renderRouteView()}</main>
      </div>

      <ToastStack />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <WorkspaceRouter />
    </AppProvider>
  );
}
