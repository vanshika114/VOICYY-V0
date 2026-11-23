import React, { useState } from 'react';
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  FileText,
  Inbox,
  LayoutDashboard,
  PlusSquare,
  Settings,
  X,
} from 'lucide-react';
import { AppRoute } from '../../types/voicyy';
import { useApp } from '../../context/AppContext';
import { VoicyyLogo } from '../Common/VoicyyLogo';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: AppRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'forms', label: 'My Forms', icon: FileText },
  { id: 'builder', label: 'Create Form', icon: PlusSquare },
  { id: 'responses', label: 'Responses', icon: Inbox },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) => {
  const { route, setRoute, user, createNewFormAndEdit, editingFormId, forms } = useApp();
  const [imgFailed, setImgFailed] = useState(false);

  if (!user) return null;

  const handleNavClick = (itemId: AppRoute) => {
    if (itemId === 'builder' && !editingFormId && forms.length === 0) {
      void createNewFormAndEdit();
    } else {
      setRoute(itemId);
    }
    onCloseMobile();
  };

  const initials = user.displayName
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const renderSidebarContent = (isMobileDrawer: boolean) => {
    const isCompact = !isMobileDrawer && collapsed;

    return (
      <div className="flex flex-col h-full">
        {/* Header / Brand */}
        <div
          className={`flex items-center h-16 px-4 border-b shrink-0 ${
            isCompact ? 'justify-center' : 'justify-between'
          }`}
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <button
            type="button"
            onClick={() => handleNavClick('dashboard')}
            className="focus-visible:outline-none rounded-md"
            aria-label="Go to VOICYY Dashboard"
          >
            <VoicyyLogo collapsed={isCompact} />
          </button>

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={onCloseMobile}
              className="p-2 rounded-lg hover:bg-[var(--bg-hover)]"
              style={{ color: 'var(--text-secondary)' }}
              aria-label="Close navigation menu"
            >
              <X className="w-5 h-5" />
            </button>
          ) : (
            !isCompact && (
              <button
                type="button"
                onClick={onToggleCollapse}
                className="p-1.5 rounded-lg transition-colors hover:bg-[var(--bg-hover)]"
                style={{ color: 'var(--text-secondary)' }}
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            )
          )}
        </div>

        {/* Expand button when collapsed on desktop */}
        {isCompact && (
          <div className="flex justify-center pt-3">
            <button
              type="button"
              onClick={onToggleCollapse}
              className="p-1.5 rounded-lg transition-colors hover:bg-[var(--bg-hover)]"
              style={{ color: 'var(--text-secondary)' }}
              aria-label="Expand sidebar"
              title="Expand sidebar"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Primary Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = route === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                title={isCompact ? item.label : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isCompact ? 'justify-center' : ''
                }`}
                style={{
                  borderRadius: 'var(--radius-control)',
                  backgroundColor: isActive ? 'var(--accent-primary-soft)' : 'transparent',
                  color: isActive ? 'var(--accent-primary)' : 'var(--text-secondary)',
                }}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                {!isCompact && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {/* Bottom Profile Section */}
        <div
          className="p-3 border-t shrink-0"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <button
            type="button"
            onClick={() => handleNavClick('settings')}
            className={`w-full flex items-center gap-3 p-2 transition-colors hover:bg-[var(--bg-hover)] text-left ${
              isCompact ? 'justify-center' : ''
            }`}
            style={{ borderRadius: 'var(--radius-control)' }}
            title={isCompact ? `${user.displayName} — Settings` : undefined}
          >
            {!imgFailed && user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.displayName}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-9 h-9 rounded-full object-cover shrink-0 border"
                style={{ borderColor: 'var(--border-hairline)' }}
              />
            ) : (
              <div
                className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-semibold shrink-0"
                style={{
                  backgroundColor: 'var(--accent-primary-soft)',
                  color: 'var(--accent-primary)',
                }}
              >
                {initials}
              </div>
            )}

            {!isCompact && (
              <div className="min-w-0 flex-1">
                <p
                  className="text-sm font-medium truncate"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {user.displayName}
                </p>
                <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                  {user.email}
                </p>
              </div>
            )}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      <aside
        className={`hidden lg:flex flex-col shrink-0 border-r h-screen sticky top-0 transition-[width] duration-200 ${
          collapsed ? 'w-[74px]' : 'w-[252px]'
        }`}
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        {renderSidebarContent(false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/45"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside
            className="relative w-72 max-w-[85vw] h-full border-r shadow-xl z-10"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}
    </>
  );
};
