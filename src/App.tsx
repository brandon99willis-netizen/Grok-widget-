/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {useEffect, useState} from 'react';
import {
  Download,
  ExternalLink,
  MessageCircle,
  Settings2,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import {ApkPanel} from './components/ApkPanel';
import {ChatPanel} from './components/ChatPanel';
import {OfflineIndicator} from './components/OfflineIndicator';
import {PWAInstallButton} from './components/PWAInstallButton';
import {SettingsPanel} from './components/SettingsPanel';
import {WidgetPreview} from './components/WidgetPreview';
import type {AtlasConfig, ChatMessage, ServerStatus, WidgetStyle} from './types';
import {
  buildGrokUrl,
  buildXProfileUrl,
  formatClock,
  formatWeekday,
  loadConfig,
  loadThread,
  makeId,
  saveConfig,
  saveThread,
} from './utils/atlasStorage';

type MobileView = 'widget' | 'chat' | 'apk' | 'settings';
type DesktopTab = 'chat' | 'apk' | 'settings';

function getInitialView(): {mobile: MobileView; desktop: DesktopTab} {
  if (typeof window === 'undefined') {
    return {mobile: 'widget', desktop: 'chat'};
  }
  const view = new URLSearchParams(window.location.search).get('view');
  if (view === 'chat') return {mobile: 'chat', desktop: 'chat'};
  if (view === 'apk') return {mobile: 'apk', desktop: 'apk'};
  if (view === 'settings') return {mobile: 'settings', desktop: 'settings'};
  return {mobile: 'widget', desktop: 'chat'};
}

export default function App() {
  const initial = getInitialView();
  const [config, setConfig] = useState<AtlasConfig>(() => loadConfig());
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadThread());
  const [mobileView, setMobileView] = useState<MobileView>(initial.mobile);
  const [desktopTab, setDesktopTab] = useState<DesktopTab>(initial.desktop);
  const [now, setNow] = useState<Date>(() => new Date());
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [status, setStatus] = useState<ServerStatus>({
    grokConfigured: false,
    model: 'grok-3-mini',
    version: '1.0.0',
  });

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ServerStatus | null) => {
        if (active && data && typeof data.grokConfigured === 'boolean') {
          setStatus(data);
        }
      })
      .catch(() => {
        // Stay in quick-launch mode when offline or unreachable
      });
    return () => {
      active = false;
    };
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((current) => (current === msg ? null : current));
    }, 2200);
  };

  const handleSaveConfig = (next: AtlasConfig) => {
    setConfig(next);
    saveConfig(next);
  };

  const handleChangeWidgetStyle = (style: WidgetStyle) => {
    handleSaveConfig({...config, widgetStyle: style});
  };

  const requestGrokReply = async (thread: ChatMessage[]) => {
    setPending(true);
    setError(null);
    try {
      const res = await fetch('/api/grok/chat', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          systemPrompt: config.systemPrompt,
          messages: thread.slice(-14).map(({role, content}) => ({role, content})),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {reply?: string; error?: string};
      if (!res.ok || !data.reply) {
        setError(data.error || `${config.name} couldn’t answer just now. Try again.`);
        return;
      }
      const assistantMessage: ChatMessage = {
        id: makeId(),
        role: 'assistant',
        content: data.reply,
        createdAt: Date.now(),
      };
      const nextThread: ChatMessage[] = [...thread, assistantMessage].slice(-40);
      setMessages(nextThread);
      saveThread(nextThread);
    } catch {
      setError(`Could not reach ${config.name} right now. Check your connection or open in Grok.`);
    } finally {
      setPending(false);
    }
  };

  const handleSendPrompt = (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || pending) return;
    const userMessage: ChatMessage = {
      id: makeId(),
      role: 'user',
      content: trimmed,
      createdAt: Date.now(),
      external: !status.grokConfigured,
    };
    const nextThread: ChatMessage[] = [...messages, userMessage].slice(-40);
    setMessages(nextThread);
    saveThread(nextThread);
    setError(null);
    setMobileView('chat');
    setDesktopTab('chat');

    if (status.grokConfigured) {
      void requestGrokReply(nextThread);
    } else {
      showToast('Ready — tap Ask on X Grok');
    }
  };

  const handleRetry = () => {
    if (pending || messages.length === 0) return;
    if (status.grokConfigured) {
      void requestGrokReply(messages);
    }
  };

  const handleClearThread = () => {
    setMessages([]);
    saveThread([]);
    setError(null);
    showToast('Chat cleared');
  };

  const openChatView = () => {
    setMobileView('chat');
    setDesktopTab('chat');
  };

  const openSettingsView = () => {
    setMobileView('settings');
    setDesktopTab('settings');
  };

  const lastMessage = messages.length > 0 ? messages[messages.length - 1] : undefined;
  const grokUrl = buildGrokUrl(config.defaultDestination);
  const xUrl = buildXProfileUrl(config.xHandle);

  return (
    <div className="atlas-wallpaper-grid min-h-dvh text-[#f3f1ec]">
      {/* Desktop Top Bar (3-zone contract) */}
      <header className="hidden lg:flex h-16 items-center justify-between gap-8 border-b border-[#f3f1ec]/8 bg-[#0e0f11]/80 px-8 backdrop-blur-md">
        <a
          href="/"
          className="font-[Fraunces] text-xl font-medium tracking-[-0.02em] text-[#f3f1ec] whitespace-nowrap shrink-0"
        >
          {config.name}
        </a>

        <nav className="flex items-center gap-7 text-sm font-medium text-[#a7a39b]" aria-label="Workspace navigation">
          <button
            type="button"
            onClick={() => setDesktopTab('chat')}
            className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
              desktopTab === 'chat'
                ? 'border-[#f3f1ec] text-[#f3f1ec]'
                : 'border-transparent hover:text-[#f3f1ec]'
            }`}
          >
            Chat
          </button>
          <button
            type="button"
            onClick={() => setDesktopTab('apk')}
            className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
              desktopTab === 'apk'
                ? 'border-[#f3f1ec] text-[#f3f1ec]'
                : 'border-transparent hover:text-[#f3f1ec]'
            }`}
          >
            Play Store
          </button>
          <button
            type="button"
            onClick={() => setDesktopTab('settings')}
            className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
              desktopTab === 'settings'
                ? 'border-[#f3f1ec] text-[#f3f1ec]'
                : 'border-transparent hover:text-[#f3f1ec]'
            }`}
          >
            Links &amp; Settings
          </button>
        </nav>

        <div className="flex items-center shrink-0">
          <PWAInstallButton compact label="Install App" />
        </div>
      </header>

      {/* Desktop 2-Column Studio */}
      <main className="hidden lg:grid mx-auto max-w-6xl min-h-[calc(100dvh-4rem)] grid-cols-[24.5rem_1fr] items-stretch gap-8 px-8 py-8">
        {/* Left: Live Phone Home-Screen Widget Preview */}
        <section
          aria-label="Phone home-screen widget preview"
          className="flex flex-col justify-between rounded-[2.6rem] border border-[#f3f1ec]/12 bg-[#121314] p-5 shadow-[0_30px_80px_rgba(0,0,0,0.5)]"
        >
          <div>
            <div className="flex items-center justify-between px-2 pb-4 text-xs font-medium tabular-nums text-[#a7a39b]">
              <span>{formatWeekday(now)}</span>
              <span>{formatClock(now)}</span>
            </div>

            <WidgetPreview
              config={config}
              now={now}
              lastMessage={lastMessage}
              grokConfigured={status.grokConfigured}
              onOpenChat={openChatView}
              onSendPrompt={handleSendPrompt}
              onOpenSettings={openSettingsView}
              onChangeStyle={handleChangeWidgetStyle}
            />
          </div>

          {/* Cute phone home-screen dock */}
          <div className="mt-6 flex flex-col gap-3">
            <div className="flex items-center justify-around rounded-3xl border border-[#f3f1ec]/8 bg-[#1c1e22]/85 px-3 py-2.5">
              <button
                type="button"
                onClick={openChatView}
                className="flex min-h-[48px] min-w-[56px] flex-col items-center justify-center gap-1 rounded-2xl text-[#f3f1ec] hover:bg-[#26282d]"
              >
                <MessageCircle className="h-5 w-5" />
                <span className="text-[10px] text-[#a7a39b]">Chat</span>
              </button>
              <a
                href={grokUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[48px] min-w-[56px] flex-col items-center justify-center gap-1 rounded-2xl text-[#f3f1ec] hover:bg-[#26282d]"
              >
                <ExternalLink className="h-5 w-5" />
                <span className="text-[10px] text-[#a7a39b]">Grok</span>
              </a>
              <a
                href={xUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[48px] min-w-[56px] flex-col items-center justify-center gap-1 rounded-2xl text-[#f3f1ec] hover:bg-[#26282d]"
              >
                <span className="text-base font-bold leading-5">𝕏</span>
                <span className="text-[10px] text-[#a7a39b]">X</span>
              </a>
              <button
                type="button"
                onClick={() => setDesktopTab('apk')}
                className="flex min-h-[48px] min-w-[56px] flex-col items-center justify-center gap-1 rounded-2xl text-[#f3f1ec] hover:bg-[#26282d]"
              >
                <Download className="h-5 w-5" />
                <span className="text-[10px] text-[#a7a39b]">Play</span>
              </button>
            </div>
            <p className="text-center text-[11px] text-[#6f6c66]">
              Tap {config.name} to hop · Live Android widget preview
            </p>
          </div>
        </section>

        {/* Right: Active Workspace Panel */}
        <section
          aria-label="Atlas workspace"
          className="flex h-[calc(100dvh-8rem)] min-h-[38rem] flex-col overflow-hidden rounded-[2rem] border border-[#f3f1ec]/10 bg-[#141619] shadow-[0_24px_70px_rgba(0,0,0,0.4)]"
        >
          {desktopTab === 'chat' && (
            <ChatPanel
              config={config}
              messages={messages}
              pending={pending}
              error={error}
              grokConfigured={status.grokConfigured}
              modelName={status.model}
              onSend={handleSendPrompt}
              onRetry={handleRetry}
              onClear={handleClearThread}
              onOpenSettings={openSettingsView}
              onNotify={showToast}
            />
          )}

          {desktopTab === 'apk' && (
            <ApkPanel
              config={config}
              onChangeStyle={handleChangeWidgetStyle}
              onNotify={showToast}
            />
          )}

          {desktopTab === 'settings' && (
            <SettingsPanel
              config={config}
              grokConfigured={status.grokConfigured}
              modelName={status.model}
              onSave={handleSaveConfig}
              onNotify={showToast}
            />
          )}
        </section>
      </main>

      {/* Mobile Touch-First App (< lg) */}
      <div className="flex h-dvh flex-col lg:hidden">
        <div className="min-h-0 flex-1 overflow-hidden">
          {mobileView === 'widget' && (
            <div className="flex h-full flex-col overflow-y-auto px-5 pb-20 pt-safe">
              <div className="flex items-center justify-between py-2.5 text-xs font-medium tabular-nums text-[#a7a39b]">
                <span>{formatWeekday(now)}</span>
                <span>{formatClock(now)}</span>
              </div>

              <div className="my-auto py-3">
                <WidgetPreview
                  config={config}
                  now={now}
                  lastMessage={lastMessage}
                  grokConfigured={status.grokConfigured}
                  onOpenChat={openChatView}
                  onSendPrompt={handleSendPrompt}
                  onOpenSettings={openSettingsView}
                  onChangeStyle={handleChangeWidgetStyle}
                />
              </div>

              <div className="flex justify-center pt-2">
                <PWAInstallButton compact label="Add to Home Screen" />
              </div>
            </div>
          )}

          {mobileView === 'chat' && (
            <div className="h-full pb-16 pt-safe">
              <ChatPanel
                config={config}
                messages={messages}
                pending={pending}
                error={error}
                grokConfigured={status.grokConfigured}
                modelName={status.model}
                onSend={handleSendPrompt}
                onRetry={handleRetry}
                onClear={handleClearThread}
                onBack={() => setMobileView('widget')}
                onOpenSettings={openSettingsView}
                onNotify={showToast}
              />
            </div>
          )}

          {mobileView === 'apk' && (
            <div className="h-full pb-16 pt-safe">
              <ApkPanel
                config={config}
                onChangeStyle={handleChangeWidgetStyle}
                onNotify={showToast}
              />
            </div>
          )}

          {mobileView === 'settings' && (
            <div className="h-full pb-16 pt-safe">
              <SettingsPanel
                config={config}
                grokConfigured={status.grokConfigured}
                modelName={status.model}
                onSave={handleSaveConfig}
                onNotify={showToast}
              />
            </div>
          )}
        </div>

        {/* Fixed Thumb-Zone Bottom Tab Bar (< 10% viewport height) */}
        <nav
          aria-label="Primary navigation"
          className="fixed bottom-0 left-0 right-0 z-40 grid h-16 grid-cols-4 border-t border-[#f3f1ec]/10 bg-[#121314]/92 pb-safe backdrop-blur-md"
        >
          {(
            [
              {id: 'widget', label: 'Widget', Icon: Sparkles},
              {id: 'chat', label: 'Chat', Icon: MessageCircle},
              {id: 'apk', label: 'Play Store', Icon: Smartphone},
              {id: 'settings', label: 'Settings', Icon: Settings2},
            ] as const
          ).map(({id, label, Icon}) => {
            const active = mobileView === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setMobileView(id)}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 text-[10px] font-medium tracking-tight transition-colors ${
                  active ? 'text-[#f3f1ec]' : 'text-[#6f6c66]'
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={active ? 2.2 : 1.8} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Transient toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="atlas-rise fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#f3f1ec] px-4 py-2 text-xs font-semibold text-[#121314] shadow-xl lg:bottom-8"
        >
          {toast}
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}
