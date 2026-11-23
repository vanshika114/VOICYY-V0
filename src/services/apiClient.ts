import type {
  ActivityItem,
  Analytics,
  Form,
  FormResponse,
  NotificationItem,
  OutputLanguage,
  User,
} from '../types/voicyy';

/**
 * In-memory Bearer token holder (never written to localStorage or sessionStorage).
 */
let authTokenInMemory: string | null = null;

export function setAuthToken(token: string | null): void {
  authTokenInMemory = token;
}

export function getAuthToken(): string | null {
  return authTokenInMemory;
}

async function apiFetch<T>(
  url: string,
  options: RequestInit = {},
  requireAuth = true
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body && typeof options.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }
  if (requireAuth && authTokenInMemory) {
    headers.set('Authorization', `Bearer ${authTokenInMemory}`);
  }

  const res = await fetch(url, { ...options, headers });
  if (!res.ok) {
    let errorMessage = `Request failed (${res.status})`;
    try {
      const errBody = (await res.json()) as { error?: string };
      if (errBody?.error) errorMessage = errBody.error;
    } catch {
      // ignore non-JSON body
    }
    throw new Error(errorMessage);
  }
  return (await res.json()) as T;
}

export interface AuthStatusResponse {
  needsAdminClaim: boolean;
  envPasscodeActive: boolean;
  testAccountEmail: string;
  testAccountDisplayName: string;
}

export interface PublicFormPayload {
  id: string;
  title: string;
  description: string;
  status: 'published';
  outputLanguage: Form['outputLanguage'];
  anonymousMode: boolean;
  maxResponses?: number | null;
  opensAt?: string | null;
  closesAt?: string | null;
  submissionSettings?: Form['submissionSettings'];
  publishedSlug: string;
  questions: Form['questions'];
  timerSettings: Form['timerSettings'];
  theme: Form['theme'];
}

export interface PublicSubmitAnswer {
  questionId: string;
  textValue?: string;
  selectedChoices?: string[];
  numericValue?: number;
  dateValue?: string;
  timeSpentSeconds?: number;
  audioDataUrl?: string;
  durationSeconds?: number;
  phase3ConsentGiven?: boolean;
}

export const apiClient = {
  getAuthStatus(): Promise<AuthStatusResponse> {
    return apiFetch('/api/auth/status', { cache: 'no-store' }, false);
  },

  claimAdminPasscode(passcode: string): Promise<{ user: User; token: string }> {
    return apiFetch(
      '/api/auth/claim-admin',
      {
        method: 'POST',
        body: JSON.stringify({ passcode }),
      },
      false
    );
  },

  login(email: string, password: string): Promise<{ user: User; token: string }> {
    return apiFetch(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      },
      false
    );
  },

  register(params: {
    email: string;
    password: string;
    displayName: string;
    organization?: string;
  }): Promise<{ user: User; token: string }> {
    return apiFetch(
      '/api/auth/register',
      {
        method: 'POST',
        body: JSON.stringify(params),
      },
      false
    );
  },

  logout(): Promise<{ ok: boolean }> {
    return apiFetch('/api/auth/logout', { method: 'POST' });
  },

  getMe(): Promise<{ user: User }> {
    return apiFetch('/api/auth/me');
  },

  updateUser(updates: Partial<User>): Promise<{ user: User }> {
    return apiFetch('/api/user', {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  },

  listForms(): Promise<{ forms: Form[] }> {
    return apiFetch('/api/forms');
  },

  createForm(form: Partial<Form>): Promise<{ form: Form }> {
    return apiFetch('/api/forms', {
      method: 'POST',
      body: JSON.stringify(form),
    });
  },

  updateForm(formId: string, form: Partial<Form>): Promise<{ form: Form }> {
    return apiFetch(`/api/forms/${encodeURIComponent(formId)}`, {
      method: 'PUT',
      body: JSON.stringify(form),
    });
  },

  publishForm(formId: string): Promise<{ form: Form }> {
    return apiFetch(`/api/forms/${encodeURIComponent(formId)}/publish`, {
      method: 'POST',
    });
  },

  updateFormStatus(formId: string, status: Form['status']): Promise<{ form: Form }> {
    return apiFetch(`/api/forms/${encodeURIComponent(formId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  duplicateForm(formId: string): Promise<{ form: Form }> {
    return apiFetch(`/api/forms/${encodeURIComponent(formId)}/duplicate`, {
      method: 'POST',
    });
  },

  deleteForm(formId: string): Promise<{ ok: boolean }> {
    return apiFetch(`/api/forms/${encodeURIComponent(formId)}`, {
      method: 'DELETE',
    });
  },

  listResponses(formId?: string): Promise<{ responses: FormResponse[] }> {
    const query = formId ? `?formId=${encodeURIComponent(formId)}` : '';
    return apiFetch(`/api/responses${query}`);
  },

  async downloadResponsesExport(format: 'csv' | 'json', formId?: string | null): Promise<Blob> {
    const params = new URLSearchParams({ format });
    if (formId) params.set('formId', formId);
    const headers = new Headers();
    if (authTokenInMemory) {
      headers.set('Authorization', `Bearer ${authTokenInMemory}`);
    }
    const res = await fetch(`/api/responses/export?${params.toString()}`, { headers });
    if (!res.ok) {
      throw new Error(`Export failed (${res.status})`);
    }
    return res.blob();
  },

  getResponse(responseId: string): Promise<{ response: FormResponse }> {
    return apiFetch(`/api/responses/${encodeURIComponent(responseId)}`);
  },

  deleteResponse(responseId: string): Promise<{ ok: boolean }> {
    return apiFetch(`/api/responses/${encodeURIComponent(responseId)}`, {
      method: 'DELETE',
    });
  },

  retryVoiceProcessing(
    voiceResponseId: string,
    options?: { mode?: 'translation_only' | 'full'; outputLanguage?: OutputLanguage }
  ): Promise<{ ok: boolean; status: string; mode?: string }> {
    return apiFetch(`/api/voice-responses/${encodeURIComponent(voiceResponseId)}/retry`, {
      method: 'POST',
      body: JSON.stringify(options || { mode: 'translation_only' }),
    });
  },

  async fetchAudioBlobUrl(audioStoragePath: string): Promise<string> {
    const headers = new Headers();
    if (authTokenInMemory) {
      headers.set('Authorization', `Bearer ${authTokenInMemory}`);
    }
    const res = await fetch(audioStoragePath, { headers });
    if (!res.ok) {
      throw new Error(`Unable to load audio (${res.status})`);
    }
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },

  getAnalytics(): Promise<{ analytics: Analytics }> {
    return apiFetch('/api/analytics');
  },

  listActivities(): Promise<{ activities: ActivityItem[] }> {
    return apiFetch('/api/activities');
  },

  listNotifications(): Promise<{ notifications: NotificationItem[] }> {
    return apiFetch('/api/notifications');
  },

  markNotificationRead(id: string): Promise<{ ok: boolean }> {
    return apiFetch(`/api/notifications/${encodeURIComponent(id)}/read`, {
      method: 'POST',
    });
  },

  markAllNotificationsRead(): Promise<{ ok: boolean }> {
    return apiFetch('/api/notifications/read-all', { method: 'POST' });
  },

  exportWorkspace(): Promise<Record<string, unknown>> {
    return apiFetch('/api/workspace/export');
  },

  // Public Respondent APIs
  getPublicForm(slug: string): Promise<{ form: PublicFormPayload }> {
    return apiFetch(`/api/public/forms/${encodeURIComponent(slug)}`, {}, false);
  },

  submitPublicForm(
    slug: string,
    payload: {
      respondentIdentifier: string;
      respondentEmail?: string;
      completionTimeSeconds: number;
      autoSubmittedByTimer?: boolean;
      answers: PublicSubmitAnswer[];
    }
  ): Promise<{ ok: boolean; responseId: string; isAnonymous?: boolean; voiceResponsesQueued: number }> {
    return apiFetch(
      `/api/public/forms/${encodeURIComponent(slug)}/submit`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      false
    );
  },
};
