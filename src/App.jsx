import React, { useState, useEffect, useCallback } from 'react';
import { LayoutDashboard, Flag, Users, Download, LogOut, ShieldCheck, UserRound } from 'lucide-react';

import { AmalLinkMark } from './components/AmalLinkLogo';
import Dialog from './components/Dialog';
import InstallModal from './components/InstallModal';
import LoginView from './features/auth/LoginView';
import DashboardView from './features/dashboard/DashboardView';
import ProjectsView from './features/programs';
import VolunteersView from './features/volunteers/VolunteersView';
import PicsView from './features/pics/PicsView';
import { fetchMe, login, signup, logout, subscribeToAuth } from './data/firebaseRepository';
import { isConfigured } from './lib/firebase';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { id: 'projects', label: 'Projects', Icon: Flag },
  { id: 'volunteers', label: 'Volunteers', Icon: Users }
];

const PARTNERSHIP = 'PIC admin console in collaboration with Muslim Volunteer Malaysia (MVM)';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState(null);
  const [authNotice, setAuthNotice] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isInstallModalOpen, setIsInstallModalOpen] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showPics, setShowPics] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [isStandalone, setIsStandalone] = useState(false);

  const restoreSession = useCallback(async () => {
    setAuthError(null);
    setAuthNotice(null);
    if (!isConfigured()) {
      setAuthError(
        'Firebase is not configured. Set the VITE_FIREBASE_* values in the environment file, then reload.'
      );
      setAuthReady(true);
      return;
    }

    const unsubscribe = subscribeToAuth(async (user) => {
      if (!user) {
        setSession(null);
        setAuthReady(true);
        return;
      }
      try {
        const { pic } = await fetchMe();
        setSession(pic);
      } catch (error) {
        setSession(null);
        if (error && error.isUnauthorized) {
          setAuthNotice('Your session has expired. Sign in again.');
        } else {
          setAuthError(error && error.message ? error.message : 'The server could not be reached.');
        }
      } finally {
        setAuthReady(true);
      }
    });

    return unsubscribe;
  }, []);

  useEffect(() => {
    const unsubscribe = restoreSession();
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [restoreSession]);

  useEffect(() => {
    function handleExpired() {
      setSession(null);
      setShowPics(false);
      setIsAccountOpen(false);
      setAuthNotice('Your session has expired. Sign in again.');
    }
    window.addEventListener('amallink:unauthorized', handleExpired);
    return () => window.removeEventListener('amallink:unauthorized', handleExpired);
  }, []);

  useEffect(() => {
    function handleBeforeInstall(e) {
      e.preventDefault();
      setDeferredPrompt(e);
    }
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
  }, []);

  useEffect(() => {
    const standaloneMedia = window.matchMedia('(display-mode: standalone)');
    const updateStandalone = () =>
      setIsStandalone(
        window.navigator.standalone === true || standaloneMedia.matches
      );
    updateStandalone();
    if (standaloneMedia.addEventListener) {
      standaloneMedia.addEventListener('change', updateStandalone);
      return () => standaloneMedia.removeEventListener('change', updateStandalone);
    }
    standaloneMedia.addListener(updateStandalone);
    return () => standaloneMedia.removeListener(updateStandalone);
  }, []);

  async function handleAuthSubmit({ email, name, password }) {
    setIsSubmitting(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      const data = await login({ email, password });
      setSession(data.pic);
      setActiveTab('dashboard');
    } catch (error) {
      setAuthError(error && error.message ? error.message : 'Sign in failed.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleSignupSubmit({ email, name, password }) {
    setIsSubmitting(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      await signup({ email, name, password });
      setAuthNotice(
        'Account created. Ask a coordinator to activate it, then sign in.'
      );
    } catch (error) {
      setAuthError(error && error.message ? error.message : 'Sign up failed.');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleSignOut() {
    setIsSubmitting(true);
    try {
      await logout();
    } catch {
      // Signing out must work even when the network is down.
    } finally {
      setSession(null);
      setShowPics(false);
      setIsAccountOpen(false);
      setIsSubmitting(false);
      setAuthNotice(null);
      setAuthError(null);
    }
  }

  async function handlePromptInstall() {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    setIsInstallModalOpen(false);
  }

  function openProject(projectId) {
    setSelectedProjectId(projectId || null);
    setActiveTab('projects');
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-amal-sand flex items-center justify-center px-4" aria-busy="true">
        <div className="flex items-center gap-2.5">
          <AmalLinkMark className="w-11 h-11" />
          <p className="font-display text-3xl font-semibold tracking-tight">
            <span className="text-amal-burgundy">Amal</span>
            <span className="text-amal-green">Link</span>
          </p>
          <span className="sr-only">Checking the session</span>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <LoginView
        onSubmit={handleAuthSubmit}
        onSignup={handleSignupSubmit}
        error={authError}
        notice={authNotice}
        isSubmitting={isSubmitting}
      />
    );
  }

  const activeSection =
    showPics ? { label: 'PIC accounts', hint: 'Coordinator access to this console' }
    : activeTab === 'dashboard' ? { label: 'Dashboard', hint: 'Your projects at a glance' }
    : activeTab === 'projects' ? { label: 'Projects', hint: 'Venues, tasks, forms and registrations' }
    : { label: 'Volunteers', hint: 'Everyone who registered across your projects' };
  const activeSectionTitle = activeSection.label;
  const activeSectionSubtitle = activeSection.hint;

  return (
    <div className="min-h-screen bg-amal-sand lg:flex lg:items-stretch">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[264px] lg:shrink-0 lg:h-screen lg:sticky lg:top-0 lg:border-r lg:border-gray-200/90 lg:bg-amal-cream">
        <header className="px-5 pt-7 pb-6 text-left">
          <div className="flex items-center gap-2.5">
            <AmalLinkMark className="w-10 h-10" />
            <p className="font-display text-2xl font-semibold tracking-tight">
              <span className="text-amal-burgundy">Amal</span>
              <span className="text-amal-green">Link</span>
            </p>
          </div>
          <p className="text-[11px] leading-snug text-gray-600 font-medium mt-3 max-w-[220px]">{PARTNERSHIP}</p>
        </header>

        <nav aria-label="Primary navigation" className="px-3 flex flex-col gap-1">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const isActive = activeTab === id && !showPics;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setActiveTab(id);
                  setShowPics(false);
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                  isActive
                    ? 'bg-amal-burgundyLight text-amal-burgundy'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                {isActive ? (
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-6 rounded-full bg-amal-burgundy" aria-hidden="true" />
                ) : null}
                <Icon
                  className={`w-5 h-5 shrink-0 ${isActive ? 'stroke-[2.4]' : 'stroke-[1.8]'}`}
                  aria-hidden="true"
                />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <footer className="mt-auto px-5 py-5 border-t border-gray-200/90 space-y-2">
          <p className="text-xs font-semibold text-gray-900 truncate" title={session.name}>
            {session.name}
          </p>
          <p className="text-[11px] text-gray-600 truncate -mt-1" title={session.email}>
            {session.email}
          </p>
          <button
            type="button"
            onClick={() => setShowPics((prev) => !prev)}
            aria-current={showPics ? 'page' : undefined}
            className={`w-full py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors border ${
              showPics
                ? 'bg-amal-burgundyLight border-amal-burgundy/25 text-amal-burgundy'
                : 'bg-white border-gray-200 text-gray-800 hover:bg-gray-100'
            }`}
          >
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>PIC accounts</span>
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full py-2.5 px-3 min-h-[44px] rounded-lg border border-gray-300 bg-white hover:bg-gray-100 text-gray-800 font-semibold text-xs flex items-center justify-center gap-2 transition-colors"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Sign out</span>
          </button>
          {!isStandalone && (
            <button
              type="button"
              onClick={() => setIsInstallModalOpen(true)}
              className="w-full py-2 px-3 rounded-lg bg-amal-beige hover:bg-[#EAE0D4] active:bg-[#E0D4C5] border border-[#E8DACB] text-gray-900 font-semibold text-xs flex items-center justify-center gap-2 transition-colors"
              aria-label="Install AmalLink as a Progressive Web App"
            >
              <Download className="w-4 h-4 text-gray-700 stroke-[2.2]" aria-hidden="true" />
              <span>Install App (PWA)</span>
            </button>
          )}
        </footer>
      </aside>

      {/* Content column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="lg:hidden sticky top-0 z-30 flex items-center gap-2 px-3 min-h-[60px] pt-[env(safe-area-inset-top)] border-b border-gray-200/90 bg-amal-cream">
          <div className="flex items-center gap-1.5 shrink-0" aria-label="AmalLink">
            <AmalLinkMark className="w-8 h-8" />
            <p className="font-display text-lg font-semibold tracking-tight">
              <span className="text-amal-burgundy">Amal</span>
              <span className="text-amal-green">Link</span>
            </p>
          </div>
          <p className="flex-1 min-w-0 text-center text-xs font-semibold text-gray-700 truncate">
            {activeSectionTitle}
          </p>
          <button
            type="button"
            onClick={() => setIsAccountOpen(true)}
            aria-haspopup="dialog"
            className="inline-flex items-center justify-center gap-1.5 px-2.5 min-h-[44px] rounded-lg border border-gray-300 bg-white text-gray-800 text-xs font-semibold hover:bg-gray-100 active:bg-gray-200 transition-colors"
          >
            <UserRound className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Account</span>
          </button>
        </header>

        {/* Desktop top header */}
        <header className="hidden lg:flex lg:items-center lg:justify-between lg:gap-4 lg:px-8 lg:py-6 lg:border-b lg:border-gray-200/90 lg:bg-white">
          <div className="min-w-0">
            <h1 className="font-display text-xl font-semibold text-gray-900 tracking-tight">{activeSectionTitle}</h1>
            <p className="text-[11px] text-gray-600 mt-1">{activeSectionSubtitle}</p>
          </div>
        </header>

          <main id="main-panel" className="flex-1 pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-0 lg:pt-6">
            <div className="lg:max-w-5xl lg:mx-auto lg:w-full">
              {showPics ? (
                <PicsView session={session} onBack={() => setShowPics(false)} />
              ) : activeTab === 'dashboard' ? (
                <DashboardView onOpenProjects={openProject} />
              ) : activeTab === 'projects' ? (
                <ProjectsView
                  selectedProjectId={selectedProjectId}
                  onSelectProject={setSelectedProjectId}
                />
              ) : (
                <VolunteersView onOpenProject={openProject} />
              )}
            </div>
          </main>

          {/* Bottom navigation, mobile only */}
          <footer className="bg-white border-t border-gray-200/90 py-1.5 px-2 pb-[calc(0.375rem+env(safe-area-inset-bottom))] fixed inset-x-0 bottom-0 z-20 lg:hidden">
            <nav aria-label="Bottom navigation" className="grid grid-cols-3 items-center text-center">
              {NAV_ITEMS.map(({ id, label, Icon }) => {
                const isActive = activeTab === id && !showPics;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setActiveTab(id);
                      setShowPics(false);
                    }}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex flex-col items-center justify-center min-h-[48px] py-1 rounded-lg transition-colors ${
                      isActive ? 'bg-amal-burgundyLight text-amal-burgundy' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900 active:bg-gray-100'
                    }`}
                  >
                    <Icon
                      className={`w-5 h-5 ${isActive ? 'stroke-[2.5]' : 'stroke-[1.8]'}`}
                      aria-hidden="true"
                    />
                    <span className={`text-[10px] mt-0.5 leading-tight ${isActive ? 'font-bold' : 'font-medium'}`}>
                      {label}
                    </span>
                  </button>
                );
              })}
            </nav>
          </footer>
        </div>

      <Dialog
        isOpen={isAccountOpen}
        title="Account"
        description="Signed-in coordinator and console settings"
        onClose={() => setIsAccountOpen(false)}
        labelledBy="account-dialog-title"
        variant="sheet"
      >
        <div className="min-w-0 pb-4 border-b border-gray-200">
          <p className="text-base font-semibold text-gray-900 break-words">{session.name}</p>
          <p className="text-sm text-gray-600 break-all mt-1">{session.email}</p>
        </div>
        <div className="space-y-2 mt-4">
          <button
            type="button"
            onClick={() => {
              setShowPics(true);
              setIsAccountOpen(false);
            }}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-lg border border-gray-300 bg-white text-gray-800 text-sm font-semibold flex items-center justify-center gap-2 hover:bg-gray-100 active:bg-gray-200 transition-colors"
          >
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>PIC accounts</span>
          </button>
          {!isStandalone ? (
            <button
              type="button"
              onClick={() => {
                setIsAccountOpen(false);
                setIsInstallModalOpen(true);
              }}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-lg border border-gray-300 bg-white text-gray-800 text-sm font-semibold flex items-center justify-center gap-2 hover:bg-gray-100 active:bg-gray-200 transition-colors"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Install App (PWA)</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={handleSignOut}
            disabled={isSubmitting}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-amal-burgundy hover:bg-amal-burgundyDark active:bg-amal-burgundyDark text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60 transition-colors"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Sign out</span>
          </button>
          <button
            type="button"
            onClick={() => setIsAccountOpen(false)}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-lg text-gray-700 text-sm font-semibold hover:bg-gray-100 active:bg-gray-200 transition-colors"
          >
            Close
          </button>
        </div>
      </Dialog>

      <InstallModal
        isOpen={isInstallModalOpen}
        onClose={() => setIsInstallModalOpen(false)}
        deferredPrompt={deferredPrompt}
        onPromptInstall={handlePromptInstall}
      />
    </div>
  );
}
