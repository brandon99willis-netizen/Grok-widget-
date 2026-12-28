import React, {useEffect, useRef, useState} from 'react';
import {ArrowLeft, ArrowUp, Check, Copy, ExternalLink, Settings2, Trash2} from 'lucide-react';
import type {AtlasConfig, ChatMessage} from '../types';
import {buildGrokUrl, buildXProfileUrl} from '../utils/atlasStorage';
import {AtlasMascot} from './AtlasMascot';

interface ChatPanelProps {
  config: AtlasConfig;
  messages: ChatMessage[];
  pending: boolean;
  error: string | null;
  grokConfigured: boolean;
  modelName: string;
  onSend: (text: string) => void;
  onRetry: () => void;
  onClear: () => void;
  onBack?: () => void;
  onOpenSettings?: () => void;
  onNotify: (msg: string) => void;
}

export const ChatPanel: React.FC<ChatPanelProps> = ({
  config,
  messages,
  pending,
  error,
  grokConfigured,
  modelName,
  onSend,
  onRetry,
  onClear,
  onBack,
  onOpenSettings,
  onNotify,
}) => {
  const [draft, setDraft] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [messages, pending, error]);

  useEffect(() => {
    if (messages.length === 0) {
      setConfirmClear(false);
    }
  }, [messages.length]);

  const resizeTextarea = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || pending) return;
    onSend(trimmed);
    setDraft('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      onNotify('Prompt copied');
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      onNotify('Could not copy');
    }
  };

  const handleClearClick = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    onClear();
    setConfirmClear(false);
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Header */}
      <header className="flex shrink-0 items-center gap-2.5 border-b border-[#f3f1ec]/8 px-3 py-2.5">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to widget"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#f3f1ec] hover:bg-[#1c1e22]"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
        )}
        <AtlasMascot alt={config.name} size="xs" interactive={false} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[15px] font-semibold tracking-[-0.01em] text-[#f3f1ec]">
            {config.name}
          </h2>
          <p className="truncate text-xs text-[#a7a39b]">
            {grokConfigured ? `Live via ${modelName}` : 'Quick-launch to X & Grok'}
          </p>
        </div>

        <a
          href={buildXProfileUrl(config.xHandle)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Open X"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-[#a7a39b] hover:bg-[#1c1e22] hover:text-[#f3f1ec]"
        >
          𝕏
        </a>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={handleClearClick}
            aria-label={confirmClear ? 'Confirm clear chat' : 'Clear chat'}
            className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
              confirmClear
                ? 'bg-[#35201e] text-[#d7a097]'
                : 'text-[#a7a39b] hover:bg-[#1c1e22] hover:text-[#f3f1ec]'
            }`}
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{confirmClear ? 'Confirm' : 'Clear'}</span>
          </button>
        )}

        {onOpenSettings && (
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Settings"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#a7a39b] hover:bg-[#1c1e22] hover:text-[#f3f1ec]"
          >
            <Settings2 className="h-[18px] w-[18px]" />
          </button>
        )}
      </header>

      {/* Message log */}
      <div
        ref={logRef}
        role="log"
        aria-live="polite"
        aria-busy={pending}
        className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-4"
      >
        {messages.length === 0 && !pending ? (
          <div className="m-auto flex max-w-xs flex-col items-center gap-3 pb-6 text-center">
            <AtlasMascot alt={config.name} size="md" interactive />
            <h3 className="font-[Fraunces] text-2xl font-medium tracking-[-0.03em] text-[#f3f1ec]">
              Ask me anything.
            </h3>
            <p className="text-sm leading-relaxed text-[#a7a39b] [text-wrap:pretty]">
              {grokConfigured
                ? `Replies come straight from Grok right inside ${config.name}.`
                : 'Draft a prompt below and open it directly in Grok on X or grok.com in one tap.'}
            </p>
            <div className="mt-2 flex flex-wrap justify-center gap-2">
              {config.quickPrompts.slice(0, 3).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSend(item.text)}
                  className="min-h-[40px] rounded-full border border-[#34363c] px-3.5 py-2 text-xs font-medium text-[#f3f1ec] hover:bg-[#26282d] whitespace-nowrap"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) =>
            msg.role === 'user' ? (
              <div key={msg.id} className="atlas-rise flex flex-col items-end gap-1.5">
                <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-[1.15rem] rounded-br-[0.35rem] bg-[#f3f1ec] px-3.5 py-2.5 text-[15px] leading-relaxed text-[#121314]">
                  {msg.content}
                </p>
                {!grokConfigured && (
                  <div className="flex flex-wrap items-center justify-end gap-2 pr-0.5 text-xs">
                    <a
                      href={buildGrokUrl('x-grok', msg.content)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-[#34363c] bg-[#1c1e22] px-3 text-[#f3f1ec] hover:bg-[#26282d] whitespace-nowrap"
                    >
                      <span>Ask on X Grok</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <a
                      href={buildGrokUrl('grok-web', msg.content)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-[#34363c] px-3 text-[#a7a39b] hover:bg-[#1c1e22] hover:text-[#f3f1ec] whitespace-nowrap"
                    >
                      <span>grok.com</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <button
                      type="button"
                      onClick={() => void handleCopy(msg.id, msg.content)}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-full px-2 text-[#a7a39b] hover:text-[#f3f1ec]"
                    >
                      {copiedId === msg.id ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <p
                key={msg.id}
                className="atlas-rise max-w-[85%] self-start whitespace-pre-wrap break-words rounded-[1.15rem] rounded-bl-[0.35rem] bg-[#26282d] px-3.5 py-2.5 text-[15px] leading-relaxed text-[#f3f1ec]"
              >
                {msg.content}
              </p>
            )
          )
        )}

        {pending && (
          <p className="self-start px-1 py-1 text-sm">
            <span className="atlas-pending-label">{config.name} is thinking</span>
          </p>
        )}

        {error && (
          <div className="flex flex-col gap-2 rounded-xl border border-[#5f3d39] bg-[#241817] p-3 text-sm text-[#d7a097]">
            <p>{error}</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onRetry}
                disabled={pending}
                className="min-h-[36px] rounded-full border border-[#5f3d39] px-3 text-xs font-medium text-[#f3f1ec] hover:bg-[#35201e] whitespace-nowrap"
              >
                Try again
              </button>
              {messages.length > 0 && messages[messages.length - 1].role === 'user' && (
                <a
                  href={buildGrokUrl(config.defaultDestination, messages[messages.length - 1].content)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-full bg-[#f3f1ec] px-3 text-xs font-semibold text-[#121314] whitespace-nowrap"
                >
                  <span>Open in Grok</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Mode note when XAI_API_KEY is unset */}
      {!grokConfigured && (
        <div className="shrink-0 border-t border-[#f3f1ec]/6 bg-[#15171a] px-4 py-2 text-xs text-[#a7a39b]">
          Prompts open straight into your linked Grok on X or grok.com. Set <code className="font-mono text-[#f3f1ec]">XAI_API_KEY</code> on the server for direct replies inside {config.name}.
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="flex shrink-0 items-end gap-2 border-t border-[#f3f1ec]/8 bg-[#121314] px-3 py-2.5"
      >
        <label htmlFor="atlas-composer" className="sr-only">
          Message {config.name}
        </label>
        <textarea
          ref={textareaRef}
          id="atlas-composer"
          rows={1}
          maxLength={1500}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            resizeTextarea();
          }}
          onKeyDown={handleKeyDown}
          placeholder={`Message ${config.name}`}
          className="max-h-32 min-h-[44px] flex-1 resize-none rounded-2xl border border-[#34363c] bg-[#1c1e22] px-3.5 py-2.5 text-[15px] leading-snug text-[#f3f1ec] placeholder:text-[#6f6c66] focus:border-[#a7a39b] focus:outline-none"
        />
        <button
          type="submit"
          disabled={pending || draft.trim().length === 0}
          aria-label={grokConfigured ? 'Send' : 'Prepare Grok prompt'}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#f3f1ec] text-[#121314] transition hover:opacity-92 active:scale-[0.96] disabled:opacity-35"
        >
          <ArrowUp className="h-[18px] w-[18px]" strokeWidth={2.2} />
        </button>
      </form>
    </div>
  );
};
