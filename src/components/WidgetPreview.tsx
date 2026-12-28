import React, {useState} from 'react';
import {ArrowUp, ExternalLink, Settings2} from 'lucide-react';
import type {AtlasConfig, ChatMessage, WidgetStyle} from '../types';
import {buildGrokUrl, buildXProfileUrl, greetingForTime} from '../utils/atlasStorage';
import {AtlasMascot} from './AtlasMascot';

interface WidgetPreviewProps {
  config: AtlasConfig;
  now: Date;
  lastMessage?: ChatMessage;
  grokConfigured: boolean;
  onOpenChat: () => void;
  onSendPrompt: (text: string) => void;
  onOpenSettings: () => void;
  onChangeStyle?: (style: WidgetStyle) => void;
  showStyleSwitcher?: boolean;
}

const STYLE_OPTIONS: Array<{id: WidgetStyle; label: string; size: string}> = [
  {id: 'companion', label: 'Card', size: '4×2'},
  {id: 'pill', label: 'Pill', size: '4×1'},
  {id: 'mini', label: 'Mini', size: '2×2'},
];

export const WidgetPreview: React.FC<WidgetPreviewProps> = ({
  config,
  now,
  lastMessage,
  grokConfigured,
  onOpenChat,
  onSendPrompt,
  onOpenSettings,
  onChangeStyle,
  showStyleSwitcher = true,
}) => {
  const [pillDraft, setPillDraft] = useState('');
  const greeting =
    config.greetingStyle === 'custom' && config.customGreeting.trim()
      ? config.customGreeting.trim()
      : greetingForTime(now);
  const xUrl = buildXProfileUrl(config.xHandle);
  const grokUrl = buildGrokUrl(config.defaultDestination);

  const handlePillSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = pillDraft.trim();
    if (!trimmed) {
      onOpenChat();
      return;
    }
    onSendPrompt(trimmed);
    setPillDraft('');
  };

  return (
    <div className="flex flex-col gap-4">
      {showStyleSwitcher && onChangeStyle && (
        <div
          className="grid grid-cols-3 gap-1 rounded-xl border border-[#2c2e34] bg-[#121314] p-1"
          role="tablist"
          aria-label="Widget style"
        >
          {STYLE_OPTIONS.map((opt) => {
            const active = config.widgetStyle === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeStyle(opt.id)}
                className={`min-h-[40px] rounded-lg px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#26282d] text-[#f3f1ec]'
                    : 'text-[#a7a39b] hover:text-[#f3f1ec]'
                }`}
              >
                {opt.label} <span className="tabular-nums text-[#6f6c66]">{opt.size}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Companion Card (Muse-style 4x2) */}
      {config.widgetStyle === 'companion' && (
        <article className="atlas-rise flex flex-col gap-3.5 rounded-[2rem] border border-[#f3f1ec]/10 bg-[#1c1e22] p-4 shadow-[0_18px_50px_rgba(0,0,0,0.34)]">
          <div className="flex items-center justify-between gap-3 px-1">
            <div className="flex min-w-0 items-baseline gap-2">
              <h2 className="truncate text-[13px] font-semibold uppercase tracking-[0.14em] text-[#f3f1ec]">
                {config.name}
              </h2>
              <span className="truncate text-[13px] text-[#a7a39b]">{config.role}</span>
            </div>
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Widget settings"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#a7a39b] transition-colors hover:bg-[#26282d] hover:text-[#f3f1ec] focus-visible:outline-2 focus-visible:outline-[#f3f1ec]"
            >
              <Settings2 className="h-[18px] w-[18px]" />
            </button>
          </div>

          <div className="flex h-44 items-center justify-center">
            <AtlasMascot alt={config.name} size="lg" onTap={onOpenChat} />
          </div>

          <p className="px-1 font-[Fraunces] text-[1.6rem] font-medium leading-[1.18] tracking-[-0.03em] text-[#f3f1ec] [text-wrap:balance]">
            {greeting}
          </p>

          {lastMessage && (
            <button
              type="button"
              onClick={onOpenChat}
              className="mx-1 rounded-xl border border-[#f3f1ec]/8 bg-[#f3f1ec]/[0.04] px-3 py-2.5 text-left text-[13px] leading-snug text-[#a7a39b] transition-colors hover:bg-[#f3f1ec]/[0.07]"
            >
              <span className="line-clamp-2">
                {lastMessage.role === 'user' ? 'You: ' : `${config.name}: `}
                {lastMessage.content}
              </span>
            </button>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenChat}
              className="min-h-[48px] flex-1 rounded-[0.95rem] bg-[#f3f1ec] px-4 py-3 text-[15px] font-semibold text-[#121314] transition hover:opacity-92 active:scale-[0.98]"
            >
              {lastMessage ? 'Continue' : `Talk to ${config.name}`}
            </button>
            <a
              href={xUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={config.xHandle ? `Open @${config.xHandle} on X` : 'Open X'}
              title={config.xHandle ? `Open @${config.xHandle} on X` : 'Open X'}
              className="flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-[0.95rem] border border-[#34363c] bg-[#121314] text-sm font-semibold text-[#f3f1ec] transition-colors hover:bg-[#26282d]"
            >
              𝕏
            </a>
          </div>

          <div className="flex flex-wrap gap-2">
            {config.quickPrompts.slice(0, 3).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSendPrompt(item.text)}
                className="min-h-[40px] rounded-full border border-[#34363c] px-3.5 py-2 text-[13px] font-medium text-[#f3f1ec] transition hover:bg-[#26282d] active:scale-[0.98] whitespace-nowrap"
              >
                {item.label}
              </button>
            ))}
          </div>

          <p className="px-1 text-xs leading-relaxed text-[#a7a39b]">
            {grokConfigured ? 'Live Grok replies ready' : 'Linked to X & Grok'}
            <span aria-hidden="true"> · </span>
            <a
              href={grokUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#f3f1ec] underline decoration-[#34363c] underline-offset-4 hover:decoration-[#f3f1ec]"
            >
              <span>{config.defaultDestination === 'grok-web' ? 'grok.com' : 'x.com/i/grok'}</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </p>
        </article>
      )}

      {/* Compact Pill Bar (Google Gemini-style 4x1) */}
      {config.widgetStyle === 'pill' && (
        <div className="atlas-rise flex flex-col gap-5 py-6">
          <div className="px-1">
            <p className="font-[Fraunces] text-2xl font-medium tracking-[-0.03em] text-[#f3f1ec] [text-wrap:balance]">
              {greeting}
            </p>
            <p className="mt-1 text-xs text-[#a7a39b]">
              Compact 4×1 home-screen bar — tap to ask Grok.
            </p>
          </div>

          <form
            onSubmit={handlePillSubmit}
            className="flex min-h-[60px] items-center gap-2 rounded-full border border-[#34363c] bg-[#1c1e22] py-1.5 pl-2 pr-2 shadow-[0_14px_40px_rgba(0,0,0,0.38)]"
          >
            <AtlasMascot alt={config.name} size="xs" onTap={onOpenChat} />
            <label htmlFor="pill-quick-input" className="sr-only">
              Ask {config.name}
            </label>
            <input
              id="pill-quick-input"
              type="text"
              value={pillDraft}
              onChange={(e) => setPillDraft(e.target.value)}
              placeholder={`Ask ${config.name} on Grok…`}
              className="min-w-0 flex-1 bg-transparent px-1 text-[15px] text-[#f3f1ec] placeholder:text-[#6f6c66] focus:outline-none"
            />
            <a
              href={xUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open X"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#34363c] bg-[#121314] text-xs font-semibold text-[#f3f1ec] hover:bg-[#26282d]"
            >
              𝕏
            </a>
            <button
              type="submit"
              aria-label="Ask Grok"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#f3f1ec] text-[#121314] transition hover:opacity-90 active:scale-[0.96]"
            >
              <ArrowUp className="h-[18px] w-[18px]" strokeWidth={2.2} />
            </button>
          </form>

          <div className="flex flex-wrap gap-2">
            {config.quickPrompts.slice(0, 3).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSendPrompt(item.text)}
                className="min-h-[40px] rounded-full border border-[#34363c] bg-[#1c1e22]/60 px-3.5 py-2 text-[13px] font-medium text-[#f3f1ec] hover:bg-[#26282d] whitespace-nowrap"
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between px-1 pt-2 text-xs text-[#a7a39b]">
            <span>{config.name} · {config.role}</span>
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex min-h-[36px] items-center gap-1.5 text-[#f3f1ec] underline decoration-[#34363c] underline-offset-4 hover:decoration-[#f3f1ec]"
            >
              <Settings2 className="h-3.5 w-3.5" />
              Customize
            </button>
          </div>
        </div>
      )}

      {/* Mini Mascot (2x2 Square Shortcut) */}
      {config.widgetStyle === 'mini' && (
        <div className="atlas-rise flex flex-col items-center gap-5 py-8">
          <div className="grid grid-cols-2 gap-3 w-full">
            <button
              type="button"
              onClick={onOpenChat}
              className="flex aspect-square flex-col items-center justify-center gap-2 rounded-[2rem] border border-[#f3f1ec]/10 bg-[#1c1e22] p-4 shadow-[0_16px_44px_rgba(0,0,0,0.34)] transition hover:bg-[#22242a] active:scale-[0.98]"
            >
              <AtlasMascot alt={config.name} size="md" interactive={false} />
              <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#f3f1ec]">
                {config.name}
              </span>
            </button>

            <div className="grid grid-rows-2 gap-3">
              <a
                href={grokUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between rounded-[1.5rem] border border-[#f3f1ec]/10 bg-[#1c1e22] px-4 text-sm font-medium text-[#f3f1ec] transition hover:bg-[#26282d]"
              >
                <span>Grok</span>
                <ExternalLink className="h-4 w-4 text-[#a7a39b]" />
              </a>
              <a
                href={xUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between rounded-[1.5rem] border border-[#f3f1ec]/10 bg-[#1c1e22] px-4 text-sm font-medium text-[#f3f1ec] transition hover:bg-[#26282d]"
              >
                <span className="truncate">{config.xHandle ? `@${config.xHandle}` : 'Open X'}</span>
                <span className="text-sm font-semibold">𝕏</span>
              </a>
            </div>
          </div>

          <p className="text-center font-[Fraunces] text-xl font-medium tracking-[-0.02em] text-[#f3f1ec] [text-wrap:balance]">
            {greeting}
          </p>

          <button
            type="button"
            onClick={onOpenChat}
            className="min-h-[48px] w-full rounded-[0.95rem] bg-[#f3f1ec] px-4 py-3 text-[15px] font-semibold text-[#121314] hover:opacity-92 active:scale-[0.98]"
          >
            Talk to {config.name}
          </button>
        </div>
      )}
    </div>
  );
};
