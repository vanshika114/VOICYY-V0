import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Check,
  ChevronDown,
  LogOut,
  Menu,
  Palette,
  Plus,
  Search,
  Settings,
  User as UserIcon,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DASHBOARD_THEMES, formatRelativeTime } from '../../utils/formHelpers';

interface TopBarProps {
  onOpenMobileMenu: () => void;
}

const ROUTE_TITLES: Record<string, string> = {
  dashboard: 'Dashboard',
  forms: 'My Forms',
  builder: 'Create Form',
  responses: 'Responses',
  analytics: 'Analytics',
  themes: 'Form Appearance Studio',
  settings: 'Settings',
};

export const TopBar: React.FC<TopBarProps> = ({ onOpenMobileMenu }) => {
  const {
    route,
    setRoute,
    globalSearch,
    setGlobalSearch,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    dashboardTheme,
    setDashboardTheme,
    user,
    createNewFormAndEdit,
    logout,
  } = useApp();

  const [notifOpen, setNotifOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [avatarErr, setAvatarErr] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const themeRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (themeRef.current && !themeRef.current.contains(e.target as Node)) setThemeOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target as Node))
        setProfileOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  if (!user) return null;

  const handleSearchChange = (val: string) => {
    setGlobalSearch(val);
    if (val.trim() && route === 'dashboard') {
      setRoute('forms');
    }
  };

  const activeThemeObj =
    DASHBOARD_THEMES.find((t) => t.id === dashboardTheme) ?? DASHBOARD_THEMES[0];

  return (
    <header
      className="h-16 px-4 sm:px-6 border-b flex items-center justify-between gap-4 sticky top-0 z-30 shrink-0"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 -ml-2 rounded-lg hover:bg-[var(--bg-hover)]"
          style={{ color: 'var(--text-primary)' }}
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <span
            className="text-sm sm:text-base font-semibold font-display truncate"
            style={{ color: 'var(--text-primary)' }}
          >
            {ROUTE_TITLES[route] ?? 'Workspace'}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Global Search */}
        <div className="relative hidden md:block w-56 lg:w-72">
          <Search
            className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--text-muted)' }}
          />
          <input
            type="search"
            value={globalSearch}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Search forms or responses..."
            aria-label="Search forms or responses"
            className="w-full pl-9 pr-3 py-1.5 text-sm border transition-colors"
            style={{
              backgroundColor: 'var(--bg-secondary)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
              borderRadius: 'var(--radius-control)',
            }}
          />
        </div>

        {/* Theme Switcher */}
        <div className="relative" ref={themeRef}>
          <button
            type="button"
            onClick={() => {
              setThemeOpen((v) => !v);
              setNotifOpen(false);
              setProfileOpen(false);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border transition-colors hover:bg-[var(--bg-hover)] whitespace-nowrap shrink-0"
            style={{
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
              borderRadius: 'var(--radius-control)',
            }}
            aria-label="Switch dashboard theme"
            aria-expanded={themeOpen}
          >
            <Palette className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
            <span className="hidden sm:inline">{activeThemeObj.name}</span>
            <ChevronDown className="w-3.5 h-3.5" style={{ color: 'var(--text-muted)' }} />
          </button>

          {themeOpen && (
            <div
              className="absolute right-0 mt-2 w-64 border p-2 shadow-lg z-40"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                borderRadius: 'var(--radius-card)',
              }}
            >
              <div
                className="px-2.5 py-1.5 text-xs font-medium border-b mb-1"
                style={{ color: 'var(--text-muted)', borderColor: 'var(--border-hairline)' }}
              >
                Dashboard Theme
              </div>
              {DASHBOARD_THEMES.map((theme) => {
                const selected = theme.id === dashboardTheme;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => {
                      setDashboardTheme(theme.id);
                      setThemeOpen(false);
                    }}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-2 text-left transition-colors hover:bg-[var(--bg-hover)]"
                    style={{ borderRadius: 'var(--radius-control)' }}
                  >
                    <div className="min-w-0">
                      <span
                        className="text-sm font-medium block"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {theme.name}
                      </span>
                      <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                        {theme.subtitle}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {theme.swatches.slice(0, 3).map((hex, i) => (
                        <span
                          key={i}
                          className="w-3 h-3 rounded-full border"
                          style={{
                            backgroundColor: hex,
                            borderColor: 'var(--border-strong)',
                          }}
                        />
                      ))}
                      {selected && (
                        <Check
                          className="w-3.5 h-3.5 ml-1"
                          style={{ color: 'var(--accent-primary)' }}
                        />
                      )}
                    </div>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  setThemeOpen(false);
                  setRoute('themes');
                }}
                className="w-full mt-1 pt-2 px-2.5 pb-1.5 text-xs font-medium text-left border-t hover:underline"
                style={{
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--accent-primary)',
                }}
              >
                Open Form Appearance Studio →
              </button>
            </div>
          )}
        </div>

        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => {
              setNotifOpen((v) => !v);
              setThemeOpen(false);
              setProfileOpen(false);
            }}
            className="relative p-2 border transition-colors hover:bg-[var(--bg-hover)]"
            style={{
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
              borderRadius: 'var(--radius-control)',
            }}
            aria-label={`Notifications (${unreadCount} unread)`}
            aria-expanded={notifOpen}
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span
                className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 text-[10px] font-mono-tabular font-semibold rounded-full flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-contrast)',
                }}
              >
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div
              className="absolute right-0 mt-2 w-80 max-w-[90vw] border shadow-lg z-40 overflow-hidden"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                borderRadius: 'var(--radius-card)',
              }}
            >
              <div
                className="flex items-center justify-between px-4 py-3 border-b"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Notifications
                </span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void markAllNotificationsRead()}
                    className="text-xs font-medium hover:underline"
                    style={{ color: 'var(--accent-primary)' }}
                  >
                    Mark all read
                  </button>
                )}
              </div>
              <div className="max-h-72 overflow-y-auto divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                    No notifications yet.
                  </div>
                ) : (
                  notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        void markNotificationRead(n.id);
                        if (n.targetRoute) setRoute(n.targetRoute);
                        setNotifOpen(false);
                      }}
                      className="w-full text-left px-4 py-3 transition-colors hover:bg-[var(--bg-hover)]"
                      style={{
                        backgroundColor: n.read ? 'transparent' : 'var(--accent-primary-soft)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="text-xs font-semibold truncate"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {n.title}
                        </span>
                        <span
                          className="text-[11px] font-mono-tabular shrink-0"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {formatRelativeTime(n.timestamp)}
                        </span>
                      </div>
                      <p className="text-xs mt-1 line-clamp-2" style={{ color: 'var(--text-secondary)' }}>
                        {n.message}
                      </p>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile Menu */}
        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => {
              setProfileOpen((v) => !v);
              setNotifOpen(false);
              setThemeOpen(false);
            }}
            className="flex items-center gap-2 p-1 pr-2 border transition-colors hover:bg-[var(--bg-hover)]"
            style={{
              borderColor: 'var(--border-hairline)',
              borderRadius: 'var(--radius-control)',
            }}
            aria-label="Open user menu"
            aria-expanded={profileOpen}
          >
            {!avatarErr && user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.displayName}
                referrerPolicy="no-referrer"
                onError={() => setAvatarErr(true)}
                className="w-7 h-7 rounded-md object-cover shrink-0"
              />
            ) : (
              <div
                className="w-7 h-7 rounded-md flex items-center justify-center text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--accent-primary-soft)',
                  color: 'var(--accent-primary)',
                }}
              >
                {user.displayName.slice(0, 2).toUpperCase()}
              </div>
            )}
            <ChevronDown className="w-3.5 h-3.5 hidden sm:block" style={{ color: 'var(--text-muted)' }} />
          </button>

          {profileOpen && (
            <div
              className="absolute right-0 mt-2 w-60 border p-1.5 shadow-lg z-40"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                borderRadius: 'var(--radius-card)',
              }}
            >
              <div
                className="px-3 py-2.5 border-b mb-1"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <p className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                  {user.displayName}
                </p>
                <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                  {user.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  void createNewFormAndEdit();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-left hover:bg-[var(--bg-hover)]"
                style={{ color: 'var(--text-primary)', borderRadius: 'var(--radius-control)' }}
              >
                <Plus className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                <span>Create New Form</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  setRoute('settings');
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-left hover:bg-[var(--bg-hover)]"
                style={{ color: 'var(--text-primary)', borderRadius: 'var(--radius-control)' }}
              >
                <UserIcon className="w-4 h-4" style={{ color: 'var(--text-secondary)' }} />
                <span>Profile & Preferences</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  setRoute('themes');
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-left hover:bg-[var(--bg-hover)]"
                style={{ color: 'var(--text-primary)', borderRadius: 'var(--radius-control)' }}
              >
                <Settings className="w-4 h-4" style={{ color: 'var(--text-secondary)' }} />
                <span>Appearance Studio</span>
              </button>
              <div className="my-1 border-t" style={{ borderColor: 'var(--border-hairline)' }} />
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  void logout();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-left hover:bg-[var(--bg-hover)]"
                style={{ color: 'var(--status-danger)', borderRadius: 'var(--radius-control)' }}
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
