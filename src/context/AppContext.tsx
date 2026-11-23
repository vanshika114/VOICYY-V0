import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  ActivityItem,
  AppRoute,
  DashboardThemeId,
  Form,
  FormResponse,
  NotificationItem,
  OutputLanguage,
  User,
} from '../types/voicyy';
import { apiClient, AuthStatusResponse, setAuthToken } from '../services/apiClient';
import { createBlankForm, FORM_TEMPLATES, generateId } from '../utils/formHelpers';

export interface ToastMessage {
  id: string;
  message: string;
  tone: 'info' | 'success' | 'warning';
}

interface AppContextValue {
  authLoading: boolean;
  authStatus: AuthStatusResponse | null;
  refreshAuthStatus: () => Promise<AuthStatusResponse | null>;
  user: User | null;
  claimAdminPasscode: (passcode: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (params: {
    email: string;
    password: string;
    displayName: string;
    organization?: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  route: AppRoute;
  setRoute: (route: AppRoute) => void;
  dashboardTheme: DashboardThemeId;
  setDashboardTheme: (theme: DashboardThemeId) => void;
  updateUser: (updates: Partial<User>) => Promise<void>;
  forms: Form[];
  responses: FormResponse[];
  activities: ActivityItem[];
  notifications: NotificationItem[];
  refreshWorkspace: () => Promise<void>;
  refreshSingleResponse: (responseId: string) => Promise<void>;
  retryVoiceProcessing: (
    voiceResponseId: string,
    responseId: string,
    options?: { mode?: 'translation_only' | 'full'; outputLanguage?: OutputLanguage }
  ) => Promise<void>;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  editingFormId: string | null;
  setEditingFormId: (id: string | null) => void;
  selectedResponseId: string | null;
  setSelectedResponseId: (id: string | null) => void;
  filterResponsesFormId: string | null;
  setFilterResponsesFormId: (id: string | null) => void;
  previewFormId: string | null;
  openFormPreview: (formId: string) => void;
  closeFormPreview: () => void;
  publishedFormSlug: string | null;
  openPublishedForm: (slug: string) => void;
  exitPublishedForm: () => void;
  createNewFormAndEdit: (templateId?: string) => Promise<Form | null>;
  openFormInBuilder: (formId: string) => void;
  saveForm: (updatedForm: Form, silent?: boolean) => Promise<void>;
  publishForm: (formId: string) => Promise<Form | null>;
  toggleFormStatus: (formId: string, nextStatus: Form['status']) => Promise<void>;
  duplicateForm: (formId: string) => Promise<void>;
  deleteForm: (formId: string) => Promise<void>;
  deleteResponse: (responseId: string) => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  toasts: ToastMessage[];
  pushToast: (message: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function parseHashSlug(): string | null {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash;
  const match = hash.match(/^#\/f\/([^/?#]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authLoading, setAuthLoading] = useState(true);
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [user, setUser] = useState<User | null>(null);

  const [route, setRoute] = useState<AppRoute>('dashboard');
  const [dashboardTheme, setDashboardThemeState] = useState<DashboardThemeId>('classic');
  const [forms, setForms] = useState<Form[]>([]);
  const [responses, setResponses] = useState<FormResponse[]>([]);
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const [globalSearch, setGlobalSearch] = useState('');
  const [editingFormId, setEditingFormId] = useState<string | null>(null);
  const [selectedResponseId, setSelectedResponseId] = useState<string | null>(null);
  const [filterResponsesFormId, setFilterResponsesFormId] = useState<string | null>(null);
  const [previewFormId, setPreviewFormId] = useState<string | null>(null);
  const [publishedFormSlug, setPublishedFormSlug] = useState<string | null>(() =>
    parseHashSlug()
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((message: string, tone: ToastMessage['tone'] = 'info') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev, { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Apply global theme CSS attributes
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', dashboardTheme);
    if (dashboardTheme === 'midnight') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [dashboardTheme]);

  // Listen for hash route changes (#/f/:slug)
  useEffect(() => {
    const onHashChange = () => {
      setPublishedFormSlug(parseHashSlug());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const refreshWorkspace = useCallback(async () => {
    const [formsRes, responsesRes, activitiesRes, notificationsRes] = await Promise.all([
      apiClient.listForms(),
      apiClient.listResponses(),
      apiClient.listActivities(),
      apiClient.listNotifications(),
    ]);
    setForms(formsRes.forms);
    setResponses(responsesRes.responses);
    setActivities(activitiesRes.activities);
    setNotifications(notificationsRes.notifications);
    setEditingFormId((prev) => prev || formsRes.forms[0]?.id || null);
  }, []);

  const refreshSingleResponse = useCallback(async (responseId: string) => {
    try {
      const { response } = await apiClient.getResponse(responseId);
      setResponses((prev) =>
        prev.some((r) => r.id === response.id)
          ? prev.map((r) => (r.id === response.id ? response : r))
          : [response, ...prev]
      );
    } catch {
      // ignore transient poll errors
    }
  }, []);

  const retryVoiceProcessing = useCallback(
    async (
      voiceResponseId: string,
      responseId: string,
      options?: { mode?: 'translation_only' | 'full'; outputLanguage?: OutputLanguage }
    ) => {
      try {
        const res = await apiClient.retryVoiceProcessing(voiceResponseId, options);
        pushToast(
          res.mode === 'translation_only'
            ? 'Retrying translation using preserved transcript...'
            : 'Re-running transcription and translation...',
          'info'
        );
        await refreshSingleResponse(responseId);
      } catch (err) {
        pushToast(err instanceof Error ? err.message : 'Retry failed', 'warning');
      }
    },
    [pushToast, refreshSingleResponse]
  );

  const refreshAuthStatus = useCallback(async (): Promise<AuthStatusResponse | null> => {
    try {
      const status = await apiClient.getAuthStatus();
      setAuthStatus(status);
      return status;
    } catch {
      return null;
    }
  }, []);

  // Initial auth status check (with brief retry if server is still warming up)
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        let status = await apiClient.getAuthStatus().catch(() => null);
        if (!status && active) {
          await new Promise((r) => setTimeout(r, 500));
          status = await apiClient.getAuthStatus().catch(() => null);
        }
        if (active && status) setAuthStatus(status);
      } finally {
        if (active) setAuthLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleSessionSuccess = useCallback(
    async (sessionUser: User, token: string) => {
      setAuthToken(token);
      setUser(sessionUser);
      setDashboardThemeState(sessionUser.dashboardTheme || 'classic');
      await refreshWorkspace();
      await refreshAuthStatus();
    },
    [refreshAuthStatus, refreshWorkspace]
  );

  const claimAdminPasscode = useCallback(
    async (passcode: string) => {
      try {
        const { user: u, token } = await apiClient.claimAdminPasscode(passcode);
        await handleSessionSuccess(u, token);
        pushToast(`Signed in as ${u.displayName}`, 'success');
      } catch (err) {
        const latest = await refreshAuthStatus();
        if (latest && !latest.needsAdminClaim) {
          pushToast('Account already configured — please sign in with your existing passcode.', 'info');
          return;
        }
        throw err;
      }
    },
    [handleSessionSuccess, pushToast, refreshAuthStatus]
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const { user: u, token } = await apiClient.login(email, password);
      await handleSessionSuccess(u, token);
      pushToast(`Signed in as ${u.displayName}`, 'success');
    },
    [handleSessionSuccess, pushToast]
  );

  const register = useCallback(
    async (params: {
      email: string;
      password: string;
      displayName: string;
      organization?: string;
    }) => {
      const { user: u, token } = await apiClient.register(params);
      await handleSessionSuccess(u, token);
      pushToast(`Workspace created for ${u.displayName}`, 'success');
    },
    [handleSessionSuccess, pushToast]
  );

  const logout = useCallback(async () => {
    try {
      await apiClient.logout();
    } catch {
      // ignore if token already expired
    }
    setAuthToken(null);
    setUser(null);
    setForms([]);
    setResponses([]);
    setActivities([]);
    setNotifications([]);
    setEditingFormId(null);
    setSelectedResponseId(null);
    setRoute('dashboard');
    await refreshAuthStatus();
    pushToast('Signed out', 'info');
  }, [pushToast, refreshAuthStatus]);

  const setDashboardTheme = useCallback(
    (theme: DashboardThemeId) => {
      setDashboardThemeState(theme);
      if (user) {
        apiClient.updateUser({ dashboardTheme: theme }).catch(() => {});
      }
    },
    [user]
  );

  const updateUser = useCallback(
    async (updates: Partial<User>) => {
      const { user: updated } = await apiClient.updateUser(updates);
      setUser(updated);
      pushToast('Settings saved', 'success');
    },
    [pushToast]
  );

  const createNewFormAndEdit = useCallback(
    async (templateId?: string) => {
      if (!user) return null;
      const tpl = templateId ? FORM_TEMPLATES.find((t) => t.id === templateId) : undefined;
      const draft = tpl
        ? tpl.buildForm(user.userId, user.defaultOutputLanguage)
        : createBlankForm(user.userId, user.defaultOutputLanguage);
      const { form: created } = await apiClient.createForm(draft);
      setForms((prev) => [created, ...prev]);
      setEditingFormId(created.id);
      setRoute('builder');
      apiClient
        .listActivities()
        .then((res) => setActivities(res.activities))
        .catch(() => {});
      pushToast(tpl ? `Created "${created.title}" from template` : 'New form created', 'success');
      return created;
    },
    [pushToast, user]
  );

  const openFormInBuilder = useCallback((formId: string) => {
    setEditingFormId(formId);
    setRoute('builder');
  }, []);

  const saveForm = useCallback(
    async (updatedForm: Form, silent = false) => {
      const { form: saved } = await apiClient.updateForm(updatedForm.id, updatedForm);
      setForms((prev) => prev.map((f) => (f.id === saved.id ? saved : f)));
      if (!silent) {
        pushToast('Form saved', 'success');
      }
    },
    [pushToast]
  );

  const publishForm = useCallback(
    async (formId: string): Promise<Form | null> => {
      const { form: published } = await apiClient.publishForm(formId);
      setForms((prev) => prev.map((f) => (f.id === published.id ? published : f)));
      apiClient
        .listActivities()
        .then((res) => setActivities(res.activities))
        .catch(() => {});
      pushToast('Form published & share URL ready', 'success');
      return published;
    },
    [pushToast]
  );

  const toggleFormStatus = useCallback(
    async (formId: string, nextStatus: Form['status']) => {
      const { form: updated } = await apiClient.updateFormStatus(formId, nextStatus);
      setForms((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
      pushToast(`Form status updated to ${nextStatus}`, 'info');
    },
    [pushToast]
  );

  const duplicateForm = useCallback(
    async (formId: string) => {
      const { form: copy } = await apiClient.duplicateForm(formId);
      setForms((prev) => [copy, ...prev]);
      pushToast('Form duplicated as draft', 'success');
    },
    [pushToast]
  );

  const deleteForm = useCallback(
    async (formId: string) => {
      await apiClient.deleteForm(formId);
      setForms((prev) => {
        const next = prev.filter((f) => f.id !== formId);
        if (editingFormId === formId) {
          setEditingFormId(next[0]?.id ?? null);
        }
        return next;
      });
      setResponses((prev) => prev.filter((r) => r.formId !== formId));
      pushToast('Form deleted', 'info');
    },
    [editingFormId, pushToast]
  );

  const deleteResponse = useCallback(
    async (responseId: string) => {
      await apiClient.deleteResponse(responseId);
      setResponses((prev) => prev.filter((r) => r.id !== responseId));
      if (selectedResponseId === responseId) {
        setSelectedResponseId(null);
      }
      pushToast('Response removed', 'info');
    },
    [pushToast, selectedResponseId]
  );

  const markNotificationRead = useCallback(async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    await apiClient.markNotificationRead(id).catch(() => {});
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    await apiClient.markAllNotificationsRead().catch(() => {});
  }, []);

  const openFormPreview = useCallback((formId: string) => {
    setPreviewFormId(formId);
  }, []);

  const closeFormPreview = useCallback(() => {
    setPreviewFormId(null);
  }, []);

  const openPublishedForm = useCallback((slug: string) => {
    window.location.hash = `#/f/${encodeURIComponent(slug)}`;
    setPublishedFormSlug(slug);
  }, []);

  const exitPublishedForm = useCallback(() => {
    window.location.hash = '';
    setPublishedFormSlug(null);
    if (user) {
      void refreshWorkspace();
    }
  }, [refreshWorkspace, user]);

  return (
    <AppContext.Provider
      value={{
        authLoading,
        authStatus,
        refreshAuthStatus,
        user,
        claimAdminPasscode,
        login,
        register,
        logout,
        route,
        setRoute,
        dashboardTheme,
        setDashboardTheme,
        updateUser,
        forms,
        responses,
        activities,
        notifications,
        refreshWorkspace,
        refreshSingleResponse,
        retryVoiceProcessing,
        globalSearch,
        setGlobalSearch,
        editingFormId,
        setEditingFormId,
        selectedResponseId,
        setSelectedResponseId,
        filterResponsesFormId,
        setFilterResponsesFormId,
        previewFormId,
        openFormPreview,
        closeFormPreview,
        publishedFormSlug,
        openPublishedForm,
        exitPublishedForm,
        createNewFormAndEdit,
        openFormInBuilder,
        saveForm,
        publishForm,
        toggleFormStatus,
        duplicateForm,
        deleteForm,
        deleteResponse,
        markNotificationRead,
        markAllNotificationsRead,
        toasts,
        pushToast,
        dismissToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
