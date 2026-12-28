import React, {useState} from 'react';
import {Plus, RotateCcw, Trash2} from 'lucide-react';
import type {AtlasConfig, GrokDestination, QuickPrompt, WidgetStyle} from '../types';
import {DEFAULT_CONFIG, makeId, sanitizeXHandle} from '../utils/atlasStorage';

interface SettingsPanelProps {
  config: AtlasConfig;
  grokConfigured: boolean;
  modelName: string;
  onSave: (next: AtlasConfig) => void;
  onNotify: (msg: string) => void;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  config,
  grokConfigured,
  modelName,
  onSave,
  onNotify,
}) => {
  const [name, setName] = useState(config.name);
  const [role, setRole] = useState(config.role);
  const [xHandle, setXHandle] = useState(config.xHandle);
  const [widgetStyle, setWidgetStyle] = useState<WidgetStyle>(config.widgetStyle);
  const [defaultDestination, setDefaultDestination] = useState<GrokDestination>(
    config.defaultDestination
  );
  const [greetingStyle, setGreetingStyle] = useState<'time' | 'custom'>(config.greetingStyle);
  const [customGreeting, setCustomGreeting] = useState(config.customGreeting);
  const [systemPrompt, setSystemPrompt] = useState(config.systemPrompt);
  const [quickPrompts, setQuickPrompts] = useState<QuickPrompt[]>(config.quickPrompts);
  const [newLabel, setNewLabel] = useState('');
  const [newText, setNewText] = useState('');

  const handleAddChip = () => {
    const label = newLabel.trim().slice(0, 28);
    const text = newText.trim().slice(0, 240);
    if (!label || !text) return;
    if (quickPrompts.length >= 6) {
      onNotify('Up to 6 quick prompts');
      return;
    }
    setQuickPrompts((prev) => [...prev, {id: makeId(), label, text}]);
    setNewLabel('');
    setNewText('');
  };

  const handleRemoveChip = (id: string) => {
    setQuickPrompts((prev) => (prev.length > 1 ? prev.filter((item) => item.id !== id) : prev));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanHandle = sanitizeXHandle(xHandle);
    const next: AtlasConfig = {
      ...config,
      name: name.trim().slice(0, 24) || DEFAULT_CONFIG.name,
      role: role.trim().slice(0, 32) || DEFAULT_CONFIG.role,
      xHandle: cleanHandle,
      widgetStyle,
      defaultDestination,
      greetingStyle,
      customGreeting: customGreeting.trim().slice(0, 80) || DEFAULT_CONFIG.customGreeting,
      systemPrompt: systemPrompt.trim().slice(0, 1200) || DEFAULT_CONFIG.systemPrompt,
      quickPrompts: quickPrompts.length > 0 ? quickPrompts : DEFAULT_CONFIG.quickPrompts,
    };
    setXHandle(cleanHandle);
    onSave(next);
    onNotify('Widget settings saved');
  };

  const handleReset = () => {
    setName(DEFAULT_CONFIG.name);
    setRole(DEFAULT_CONFIG.role);
    setXHandle('');
    setWidgetStyle(DEFAULT_CONFIG.widgetStyle);
    setDefaultDestination(DEFAULT_CONFIG.defaultDestination);
    setGreetingStyle(DEFAULT_CONFIG.greetingStyle);
    setCustomGreeting(DEFAULT_CONFIG.customGreeting);
    setSystemPrompt(DEFAULT_CONFIG.systemPrompt);
    setQuickPrompts(DEFAULT_CONFIG.quickPrompts);
    onSave(DEFAULT_CONFIG);
    onNotify('Defaults restored');
  };

  return (
    <form
      onSubmit={handleSave}
      className="flex h-full min-h-0 flex-col overflow-y-auto px-5 py-6"
    >
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5">
        <div>
          <h2 className="font-[Fraunces] text-2xl font-medium tracking-[-0.03em] text-[#f3f1ec]">
            X &amp; Grok links
          </h2>
          <p className="mt-1 text-sm text-[#a7a39b]">
            {grokConfigured
              ? `Connected to ${modelName} via the server for live in-widget replies.`
              : 'Quick-launch mode — links open directly in X and Grok with your prompt pre-filled.'}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-[#a7a39b]">Companion name</span>
            <input
              type="text"
              maxLength={24}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="min-h-[44px] rounded-xl border border-[#34363c] bg-[#121314] px-3.5 text-sm text-[#f3f1ec] focus:border-[#a7a39b] focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-[#a7a39b]">Subtitle</span>
            <input
              type="text"
              maxLength={32}
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="min-h-[44px] rounded-xl border border-[#34363c] bg-[#121314] px-3.5 text-sm text-[#f3f1ec] focus:border-[#a7a39b] focus:outline-none"
            />
          </label>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-[#a7a39b]">Your X handle (optional)</span>
          <div className="flex items-center rounded-xl border border-[#34363c] bg-[#121314] px-3.5 focus-within:border-[#a7a39b]">
            <span className="text-sm text-[#6f6c66]">@</span>
            <input
              type="text"
              maxLength={16}
              value={xHandle}
              onChange={(e) => setXHandle(e.target.value)}
              placeholder="username"
              className="min-h-[44px] flex-1 bg-transparent pl-1 text-sm text-[#f3f1ec] placeholder:text-[#6f6c66] focus:outline-none"
            />
          </div>
        </label>

        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-[#a7a39b]">Default Grok destination</span>
          <div className="grid grid-cols-2 gap-1 rounded-xl border border-[#34363c] bg-[#121314] p-1">
            {(
              [
                {id: 'x-grok', label: 'Grok on X (x.com/i/grok)'},
                {id: 'grok-web', label: 'Standalone (grok.com)'},
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDefaultDestination(opt.id)}
                className={`min-h-[40px] rounded-lg px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  defaultDestination === opt.id
                    ? 'bg-[#26282d] text-[#f3f1ec]'
                    : 'text-[#a7a39b] hover:text-[#f3f1ec]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-[#a7a39b]">Widget greeting</span>
          <div className="grid grid-cols-2 gap-1 rounded-xl border border-[#34363c] bg-[#121314] p-1">
            <button
              type="button"
              onClick={() => setGreetingStyle('time')}
              className={`min-h-[40px] rounded-lg px-2 text-xs font-medium ${
                greetingStyle === 'time' ? 'bg-[#26282d] text-[#f3f1ec]' : 'text-[#a7a39b]'
              }`}
            >
              Time of day
            </button>
            <button
              type="button"
              onClick={() => setGreetingStyle('custom')}
              className={`min-h-[40px] rounded-lg px-2 text-xs font-medium ${
                greetingStyle === 'custom' ? 'bg-[#26282d] text-[#f3f1ec]' : 'text-[#a7a39b]'
              }`}
            >
              Custom line
            </button>
          </div>
          {greetingStyle === 'custom' && (
            <input
              type="text"
              maxLength={80}
              value={customGreeting}
              onChange={(e) => setCustomGreeting(e.target.value)}
              placeholder="One tap and I’m listening."
              className="mt-1 min-h-[44px] rounded-xl border border-[#34363c] bg-[#121314] px-3.5 text-sm text-[#f3f1ec] focus:border-[#a7a39b] focus:outline-none"
            />
          )}
        </div>

        <div className="border-t border-[#2c2e34] pt-4">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-[#a7a39b]">Quick prompt chips</span>
            <span className="text-[11px] text-[#6f6c66]">First 3 show on widget &amp; APK</span>
          </div>
          <div className="mt-2.5 flex flex-col gap-2">
            {quickPrompts.map((chip) => (
              <div
                key={chip.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#2c2e34] bg-[#16181c] px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[#f3f1ec]">{chip.label}</p>
                  <p className="truncate text-xs text-[#a7a39b]">{chip.text}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveChip(chip.id)}
                  disabled={quickPrompts.length <= 1}
                  aria-label={`Remove ${chip.label}`}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#a7a39b] hover:bg-[#26282d] hover:text-[#d7a097] disabled:opacity-30"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          {quickPrompts.length < 6 && (
            <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1.4fr_auto]">
              <input
                type="text"
                maxLength={28}
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="Chip label"
                className="min-h-[40px] rounded-xl border border-[#34363c] bg-[#121314] px-3 text-xs text-[#f3f1ec] placeholder:text-[#6f6c66] focus:outline-none"
              />
              <input
                type="text"
                maxLength={240}
                value={newText}
                onChange={(e) => setNewText(e.target.value)}
                placeholder="Prompt sent to Grok"
                className="min-h-[40px] rounded-xl border border-[#34363c] bg-[#121314] px-3 text-xs text-[#f3f1ec] placeholder:text-[#6f6c66] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddChip}
                disabled={!newLabel.trim() || !newText.trim()}
                className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-[#34363c] px-3 text-xs font-medium text-[#f3f1ec] hover:bg-[#26282d] disabled:opacity-35"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </div>
          )}
        </div>

        <label className="flex flex-col gap-1.5 border-t border-[#2c2e34] pt-4">
          <span className="text-xs font-medium text-[#a7a39b]">
            Persona prompt (used when server <code className="font-mono text-[#f3f1ec]">XAI_API_KEY</code> is set)
          </span>
          <textarea
            rows={3}
            maxLength={1200}
            value={systemPrompt}
            onChange={(e) => setSystemPrompt(e.target.value)}
            className="rounded-xl border border-[#34363c] bg-[#121314] p-3 text-sm leading-relaxed text-[#f3f1ec] focus:border-[#a7a39b] focus:outline-none"
          />
        </label>

        <div className="flex items-center gap-3 pt-1">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#34363c] px-4 text-sm font-medium text-[#a7a39b] hover:bg-[#1c1e22] hover:text-[#f3f1ec]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
          <button
            type="submit"
            className="min-h-[44px] flex-1 rounded-xl bg-[#f3f1ec] px-5 text-sm font-semibold text-[#121314] hover:opacity-92 active:scale-[0.98]"
          >
            Save changes
          </button>
        </div>
      </div>
    </form>
  );
};
