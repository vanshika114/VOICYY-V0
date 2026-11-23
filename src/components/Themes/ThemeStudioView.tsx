import React, { useEffect, useState } from 'react';
import { Check, Eye, Mic, Palette, Plus, RotateCcw } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  FormBorderRadius,
  FormButtonStyle,
  FormCardAppearance,
  FormFontFamily,
  FormTheme,
} from '../../types/voicyy';
import {
  DASHBOARD_THEMES,
  FORM_THEME_PRESETS,
  getFormFontCss,
  getFormRadiusPx,
} from '../../utils/formHelpers';

export const ThemeStudioView: React.FC = () => {
  const {
    dashboardTheme,
    setDashboardTheme,
    forms,
    saveForm,
    editingFormId,
    openFormPreview,
    createNewFormAndEdit,
    pushToast,
  } = useApp();

  const [selectedFormId, setSelectedFormId] = useState<string>(
    editingFormId || forms[0]?.id || ''
  );
  const [previewScreen, setPreviewScreen] = useState<'welcome' | 'question' | 'thankyou'>(
    'question'
  );

  useEffect(() => {
    if (!selectedFormId && forms.length > 0) {
      setSelectedFormId(editingFormId || forms[0].id);
    }
  }, [editingFormId, forms, selectedFormId]);

  const targetForm = forms.find((f) => f.id === selectedFormId) ?? forms[0] ?? null;

  const updateFormTheme = (patch: Partial<FormTheme>) => {
    if (!targetForm) return;
    const updated = {
      ...targetForm,
      theme: {
        ...targetForm.theme,
        ...patch,
      },
    };
    void saveForm(updated, true);
  };

  const applyPresetToForm = (presetKey: string) => {
    const preset = FORM_THEME_PRESETS[presetKey];
    if (!preset || !targetForm) return;
    void saveForm(
      {
        ...targetForm,
        theme: {
          ...preset,
          welcomeTitle: targetForm.theme.welcomeTitle,
          welcomeSubtitle: targetForm.theme.welcomeSubtitle,
          thankYouTitle: targetForm.theme.thankYouTitle,
          thankYouMessage: targetForm.theme.thankYouMessage,
        },
      },
      false
    );
  };

  const activeTheme = targetForm?.theme ?? FORM_THEME_PRESETS.classic;
  const previewRadius = getFormRadiusPx(activeTheme.borderRadius);
  const previewFont = getFormFontCss(activeTheme.fontFamily);

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      <div>
        <h1
          className="text-2xl font-bold font-display tracking-tight"
          style={{ color: 'var(--text-primary)' }}
        >
          Themes & Form Appearance Studio
        </h1>
        <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
          Switch your admin workspace palette globally or customize the look and feel of individual
          respondent forms.
        </p>
      </div>

      {/* SECTION 1: Global Dashboard Theme Selector */}
      <section
        className="border p-5 sm:p-6 space-y-4"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
          borderRadius: 'var(--radius-card)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2
              className="text-base font-semibold font-display"
              style={{ color: 'var(--text-primary)' }}
            >
              Global Dashboard Theme
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              Applies immediately across all VOICYY admin screens and saves to your account.
            </p>
          </div>
          <span className="text-xs font-medium" style={{ color: 'var(--accent-primary)' }}>
            Active: {DASHBOARD_THEMES.find((t) => t.id === dashboardTheme)?.name}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {DASHBOARD_THEMES.map((t) => {
            const active = t.id === dashboardTheme;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setDashboardTheme(t.id);
                  pushToast(`Dashboard theme switched to ${t.name}`, 'info');
                }}
                className="text-left p-4 border transition-colors cursor-pointer"
                style={{
                  borderColor: active ? 'var(--accent-primary)' : 'var(--border-hairline)',
                  backgroundColor: active ? 'var(--accent-primary-soft)' : 'var(--bg-secondary)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-sm font-semibold font-display"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {t.name}
                  </span>
                  {active && (
                    <Check className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-primary)' }} />
                  )}
                </div>
                <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                  {t.subtitle}
                </p>
                <div className="flex items-center gap-1.5 mt-3">
                  {t.swatches.map((hex, i) => (
                    <span
                      key={i}
                      className="w-5 h-5 rounded-md border"
                      style={{
                        backgroundColor: hex,
                        borderColor: 'var(--border-strong)',
                      }}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* SECTION 2: Form Appearance Customizer + Live Preview */}
      {!targetForm ? (
        <section
          className="border p-10 text-center"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            borderRadius: 'var(--radius-card)',
          }}
        >
          <p className="text-base font-medium" style={{ color: 'var(--text-primary)' }}>
            No forms created yet. Create a form to customize its respondent appearance.
          </p>
          <button
            type="button"
            onClick={() => void createNewFormAndEdit()}
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-medium cursor-pointer"
            style={{
              backgroundColor: 'var(--accent-primary)',
              color: 'var(--accent-contrast)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            Create First Form
          </button>
        </section>
      ) : (
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left Controls */}
          <div
            className="xl:col-span-5 border p-5 space-y-5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              borderRadius: 'var(--radius-card)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <div
              className="flex items-center justify-between gap-2 pb-3 border-b"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                <h2
                  className="text-base font-semibold font-display"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Form Appearance Customizer
                </h2>
              </div>
              <button
                type="button"
                onClick={() => applyPresetToForm('classic')}
                className="inline-flex items-center gap-1 text-xs hover:underline"
                style={{ color: 'var(--text-muted)' }}
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            </div>

            <div>
              <label
                htmlFor="theme-target-form"
                className="block text-xs font-medium mb-1.5"
                style={{ color: 'var(--text-secondary)' }}
              >
                Customizing Form
              </label>
              <select
                id="theme-target-form"
                value={targetForm.id}
                onChange={(e) => setSelectedFormId(e.target.value)}
                className="w-full px-3 py-2 text-sm font-medium border"
                style={{
                  backgroundColor: 'var(--bg-secondary)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                {forms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span
                className="block text-xs font-medium mb-2"
                style={{ color: 'var(--text-secondary)' }}
              >
                Start from a Preset
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-2 gap-2">
                {Object.entries(FORM_THEME_PRESETS).map(([key, preset]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => applyPresetToForm(key)}
                    className="flex items-center gap-2 px-3 py-2 text-xs font-medium border hover:bg-[var(--bg-hover)] text-left"
                    style={{
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                      borderRadius: 'var(--radius-control)',
                    }}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0 border"
                      style={{
                        backgroundColor: preset.primaryColor,
                        borderColor: 'var(--border-strong)',
                      }}
                    />
                    <span className="truncate capitalize">{key}</span>
                  </button>
                ))}
              </div>
            </div>

            <div
              className="grid grid-cols-2 gap-3 pt-2 border-t"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              {(
                [
                  { key: 'backgroundColor', label: 'Form Background' },
                  { key: 'cardBackgroundColor', label: 'Card Surface' },
                  { key: 'primaryColor', label: 'Primary Color' },
                  { key: 'accentColor', label: 'Accent Color' },
                  { key: 'textColor', label: 'Text Color' },
                ] as const
              ).map((field) => (
                <div key={field.key}>
                  <label
                    className="block text-[11px] font-medium mb-1"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {field.label}
                  </label>
                  <div
                    className="flex items-center gap-2 px-2.5 py-1.5 border"
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      borderColor: 'var(--border-hairline)',
                      borderRadius: 'var(--radius-control)',
                    }}
                  >
                    <input
                      type="color"
                      value={activeTheme[field.key]}
                      onChange={(e) => updateFormTheme({ [field.key]: e.target.value })}
                      className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent p-0"
                    />
                    <span
                      className="text-xs font-mono-tabular uppercase"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {activeTheme[field.key]}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div
              className="grid grid-cols-2 gap-3 pt-2 border-t"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <div>
                <label
                  className="block text-[11px] font-medium mb-1"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Font Family
                </label>
                <select
                  value={activeTheme.fontFamily}
                  onChange={(e) =>
                    updateFormTheme({ fontFamily: e.target.value as FormFontFamily })
                  }
                  className="w-full px-2.5 py-2 text-xs border"
                  style={{
                    backgroundColor: 'var(--bg-secondary)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                    borderRadius: 'var(--radius-control)',
                  }}
                >
                  <option value="plus_jakarta">Plus Jakarta Sans</option>
                  <option value="dm_sans">DM Sans</option>
                  <option value="fraunces">Fraunces (Editorial)</option>
                  <option value="bricolage">Bricolage Grotesque</option>
                </select>
              </div>

              <div>
                <label
                  className="block text-[11px] font-medium mb-1"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Button Style
                </label>
                <select
                  value={activeTheme.buttonStyle}
                  onChange={(e) =>
                    updateFormTheme({ buttonStyle: e.target.value as FormButtonStyle })
                  }
                  className="w-full px-2.5 py-2 text-xs border"
                  style={{
                    backgroundColor: 'var(--bg-secondary)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                    borderRadius: 'var(--radius-control)',
                  }}
                >
                  <option value="solid">Solid Fill</option>
                  <option value="outline">Outline</option>
                  <option value="soft">Soft Tint</option>
                </select>
              </div>

              <div>
                <label
                  className="block text-[11px] font-medium mb-1"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Border Radius
                </label>
                <select
                  value={activeTheme.borderRadius}
                  onChange={(e) =>
                    updateFormTheme({ borderRadius: e.target.value as FormBorderRadius })
                  }
                  className="w-full px-2.5 py-2 text-xs border"
                  style={{
                    backgroundColor: 'var(--bg-secondary)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                    borderRadius: 'var(--radius-control)',
                  }}
                >
                  <option value="none">Sharp (2px)</option>
                  <option value="sm">Subtle (8px)</option>
                  <option value="md">Balanced (14px)</option>
                  <option value="lg">Rounded (22px)</option>
                  <option value="full">Pill / Soft (28px)</option>
                </select>
              </div>

              <div>
                <label
                  className="block text-[11px] font-medium mb-1"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Question Card
                </label>
                <select
                  value={activeTheme.cardAppearance}
                  onChange={(e) =>
                    updateFormTheme({ cardAppearance: e.target.value as FormCardAppearance })
                  }
                  className="w-full px-2.5 py-2 text-xs border"
                  style={{
                    backgroundColor: 'var(--bg-secondary)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                    borderRadius: 'var(--radius-control)',
                  }}
                >
                  <option value="bordered">Hairline Border</option>
                  <option value="elevated">Soft Shadow</option>
                  <option value="minimal">Minimal / Flat</option>
                </select>
              </div>
            </div>

            <div
              className="space-y-3 pt-3 border-t"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Show Welcome Screen
                </span>
                <input
                  type="checkbox"
                  checked={activeTheme.showWelcomeScreen}
                  onChange={(e) => updateFormTheme({ showWelcomeScreen: e.target.checked })}
                  className="w-4 h-4 accent-[var(--accent-primary)]"
                />
              </label>

              {activeTheme.showWelcomeScreen && (
                <div className="space-y-2">
                  <input
                    type="text"
                    value={activeTheme.welcomeTitle}
                    onChange={(e) => updateFormTheme({ welcomeTitle: e.target.value })}
                    placeholder="Welcome title"
                    className="w-full px-3 py-1.5 text-xs border"
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                      borderRadius: 'var(--radius-control)',
                    }}
                  />
                  <textarea
                    rows={2}
                    value={activeTheme.welcomeSubtitle}
                    onChange={(e) => updateFormTheme({ welcomeSubtitle: e.target.value })}
                    placeholder="Welcome subtitle"
                    className="w-full px-3 py-1.5 text-xs border"
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                      borderRadius: 'var(--radius-control)',
                    }}
                  />
                </div>
              )}

              <div className="space-y-2 pt-2">
                <span
                  className="block text-xs font-semibold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Thank-You Screen
                </span>
                <input
                  type="text"
                  value={activeTheme.thankYouTitle}
                  onChange={(e) => updateFormTheme({ thankYouTitle: e.target.value })}
                  placeholder="Thank-you heading"
                  className="w-full px-3 py-1.5 text-xs border"
                  style={{
                    backgroundColor: 'var(--bg-secondary)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                    borderRadius: 'var(--radius-control)',
                  }}
                />
                <textarea
                  rows={2}
                  value={activeTheme.thankYouMessage}
                  onChange={(e) => updateFormTheme({ thankYouMessage: e.target.value })}
                  placeholder="Thank-you confirmation message"
                  className="w-full px-3 py-1.5 text-xs border"
                  style={{
                    backgroundColor: 'var(--bg-secondary)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                    borderRadius: 'var(--radius-control)',
                  }}
                />
              </div>
            </div>
          </div>

          {/* Right: Live Form Theme Preview */}
          <div
            className="xl:col-span-7 border overflow-hidden"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              borderRadius: 'var(--radius-card)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <div
              className="px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-3"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <span
                className="text-sm font-semibold font-display"
                style={{ color: 'var(--text-primary)' }}
              >
                Live Form Preview
              </span>

              <div className="flex items-center gap-2">
                <div
                  className="inline-flex p-1 gap-1"
                  style={{
                    backgroundColor: 'var(--bg-secondary)',
                    borderRadius: 'var(--radius-control)',
                  }}
                >
                  {(
                    [
                      { id: 'welcome', label: 'Welcome' },
                      { id: 'question', label: 'Question' },
                      { id: 'thankyou', label: 'Thank You' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setPreviewScreen(tab.id)}
                      className="px-2.5 py-1 text-xs font-medium transition-colors"
                      style={{
                        borderRadius: 'calc(var(--radius-control) - 2px)',
                        backgroundColor:
                          previewScreen === tab.id ? 'var(--bg-surface)' : 'transparent',
                        color:
                          previewScreen === tab.id
                            ? 'var(--text-primary)'
                            : 'var(--text-secondary)',
                      }}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => openFormPreview(targetForm.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border hover:bg-[var(--bg-hover)]"
                  style={{
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                    borderRadius: 'var(--radius-control)',
                  }}
                >
                  <Eye className="w-3.5 h-3.5" />
                  Full Preview
                </button>
              </div>
            </div>

            <div
              className="p-6 sm:p-10 min-h-[460px] flex items-center justify-center transition-colors"
              style={{
                backgroundColor: activeTheme.backgroundColor,
                color: activeTheme.textColor,
                fontFamily: previewFont,
              }}
            >
              <div
                className="w-full max-w-lg p-6 sm:p-8 space-y-5 transition-all"
                style={{
                  backgroundColor: activeTheme.cardBackgroundColor,
                  borderRadius: previewRadius,
                  border:
                    activeTheme.cardAppearance === 'minimal'
                      ? 'none'
                      : '1px solid rgba(128,128,128,0.22)',
                  boxShadow:
                    activeTheme.cardAppearance === 'elevated'
                      ? '0 12px 30px rgba(0,0,0,0.08)'
                      : 'none',
                }}
              >
                {previewScreen === 'welcome' && (
                  <>
                    <p
                      className="text-xs font-semibold"
                      style={{ color: activeTheme.primaryColor }}
                    >
                      VOICYY · {targetForm.questions.length} Questions
                    </p>
                    <h3 className="text-2xl font-bold leading-tight">
                      {activeTheme.welcomeTitle || targetForm.title}
                    </h3>
                    <p className="text-sm opacity-80 leading-relaxed">
                      {activeTheme.welcomeSubtitle}
                    </p>
                    <button
                      type="button"
                      className="px-5 py-2.5 text-sm font-semibold"
                      style={{
                        borderRadius: previewRadius,
                        backgroundColor:
                          activeTheme.buttonStyle === 'solid'
                            ? activeTheme.primaryColor
                            : activeTheme.buttonStyle === 'soft'
                            ? `${activeTheme.primaryColor}22`
                            : 'transparent',
                        color:
                          activeTheme.buttonStyle === 'solid'
                            ? '#FFFFFF'
                            : activeTheme.primaryColor,
                        border:
                          activeTheme.buttonStyle === 'outline'
                            ? `1.5px solid ${activeTheme.primaryColor}`
                            : 'none',
                      }}
                    >
                      {activeTheme.welcomeCtaText || 'Begin Feedback'}
                    </button>
                  </>
                )}

                {previewScreen === 'question' && (
                  <>
                    <div className="space-y-1">
                      <div
                        className="h-1 w-full rounded-full overflow-hidden mb-3"
                        style={{ backgroundColor: 'rgba(128,128,128,0.18)' }}
                      >
                        <div
                          className="h-full w-2/3"
                          style={{ backgroundColor: activeTheme.primaryColor }}
                        />
                      </div>
                      <span className="text-xs opacity-65">Question 2 of 4 · Required</span>
                      <h3 className="text-xl font-bold leading-snug">
                        Share your feedback in your own voice
                      </h3>
                      <p className="text-xs opacity-75">
                        Speak naturally in English, Hindi, or switch between both.
                      </p>
                    </div>

                    <div
                      className="p-4 border text-center space-y-3"
                      style={{
                        borderColor: 'rgba(128,128,128,0.22)',
                        borderRadius: previewRadius,
                      }}
                    >
                      <div className="flex items-center justify-center gap-1 h-8">
                        {[0.25, 0.55, 0.85, 0.45, 0.9, 0.65, 0.35, 0.75, 0.5, 0.3].map((h, idx) => (
                          <span
                            key={idx}
                            className="w-1.5 rounded-full"
                            style={{
                              height: `${h * 100}%`,
                              backgroundColor: activeTheme.accentColor,
                            }}
                          />
                        ))}
                      </div>
                      <span
                        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold"
                        style={{
                          backgroundColor: activeTheme.primaryColor,
                          color: '#FFFFFF',
                          borderRadius: '999px',
                        }}
                      >
                        <Mic className="w-3.5 h-3.5" />
                        Tap to Record Voice
                      </span>
                    </div>

                    <div className="flex justify-end">
                      <span
                        className="px-4 py-2 text-xs font-semibold"
                        style={{
                          borderRadius: previewRadius,
                          backgroundColor:
                            activeTheme.buttonStyle === 'solid'
                              ? activeTheme.primaryColor
                              : activeTheme.buttonStyle === 'soft'
                              ? `${activeTheme.primaryColor}22`
                              : 'transparent',
                          color:
                            activeTheme.buttonStyle === 'solid'
                              ? '#FFFFFF'
                              : activeTheme.primaryColor,
                          border:
                            activeTheme.buttonStyle === 'outline'
                              ? `1.5px solid ${activeTheme.primaryColor}`
                              : 'none',
                        }}
                      >
                        Next Question →
                      </span>
                    </div>
                  </>
                )}

                {previewScreen === 'thankyou' && (
                  <div className="text-center space-y-3 py-4">
                    <div
                      className="w-10 h-10 rounded-full mx-auto flex items-center justify-center"
                      style={{
                        backgroundColor: `${activeTheme.primaryColor}20`,
                        color: activeTheme.primaryColor,
                      }}
                    >
                      <Check className="w-5 h-5" />
                    </div>
                    <h3 className="text-xl font-bold">{activeTheme.thankYouTitle}</h3>
                    <p className="text-sm opacity-75">{activeTheme.thankYouMessage}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
