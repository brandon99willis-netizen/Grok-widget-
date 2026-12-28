import type {AtlasConfig, ChatMessage, GrokDestination, QuickPrompt} from '../types';

export const CONFIG_STORAGE_KEY = 'atlas.widget.config.v2';
export const THREAD_STORAGE_KEY = 'atlas.widget.thread.v2';

export const DEFAULT_SYSTEM_PROMPT =
  'You are Atlas, the user’s personal Grok living on their phone as a cute companion they open in one tap. Be warm, quick, and a little wry. Never corporate and never baby-talk. Replies are short — usually one to four sentences. Skip preambles like "Great question".';

export const DEFAULT_QUICK_PROMPTS: QuickPrompt[] = [
  {
    id: 'q-evening',
    label: 'Plan my evening',
    text: 'Plan a calm evening for me. Keep it short.',
  },
  {
    id: 'q-good',
    label: 'Something good',
    text: 'Tell me one good, specific thing worth knowing today.',
  },
  {
    id: 'q-decide',
    label: 'Help me decide',
    text: 'Help me decide something small. Ask one question first.',
  },
];

export const DEFAULT_CONFIG: AtlasConfig = {
  name: 'Atlas',
  role: 'Your Grok',
  xHandle: '',
  widgetStyle: 'companion',
  defaultDestination: 'x-grok',
  preferNativeApp: true,
  systemPrompt: DEFAULT_SYSTEM_PROMPT,
  quickPrompts: DEFAULT_QUICK_PROMPTS,
  greetingStyle: 'time',
  customGreeting: 'One tap and I’m listening.',
};

export function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `m-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function sanitizeXHandle(raw: string): string {
  return raw.trim().replace(/^@+/, '').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 15);
}

export function loadConfig(): AtlasConfig {
  try {
    const raw = window.localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<AtlasConfig>;
    const quickPrompts = Array.isArray(parsed.quickPrompts)
      ? parsed.quickPrompts
          .filter(
            (item): item is QuickPrompt =>
              Boolean(item) &&
              typeof item.id === 'string' &&
              typeof item.label === 'string' &&
              typeof item.text === 'string' &&
              item.label.trim().length > 0 &&
              item.text.trim().length > 0
          )
          .slice(0, 6)
      : DEFAULT_QUICK_PROMPTS;

    return {
      name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.trim().slice(0, 24) : DEFAULT_CONFIG.name,
      role: typeof parsed.role === 'string' && parsed.role.trim() ? parsed.role.trim().slice(0, 32) : DEFAULT_CONFIG.role,
      xHandle: typeof parsed.xHandle === 'string' ? sanitizeXHandle(parsed.xHandle) : '',
      widgetStyle:
        parsed.widgetStyle === 'pill' || parsed.widgetStyle === 'mini'
          ? parsed.widgetStyle
          : 'companion',
      defaultDestination: parsed.defaultDestination === 'grok-web' ? 'grok-web' : 'x-grok',
      preferNativeApp: typeof parsed.preferNativeApp === 'boolean' ? parsed.preferNativeApp : true,
      systemPrompt:
        typeof parsed.systemPrompt === 'string' && parsed.systemPrompt.trim()
          ? parsed.systemPrompt.trim().slice(0, 1200)
          : DEFAULT_SYSTEM_PROMPT,
      quickPrompts: quickPrompts.length > 0 ? quickPrompts : DEFAULT_QUICK_PROMPTS,
      greetingStyle: parsed.greetingStyle === 'custom' ? 'custom' : 'time',
      customGreeting:
        typeof parsed.customGreeting === 'string' && parsed.customGreeting.trim()
          ? parsed.customGreeting.trim().slice(0, 80)
          : DEFAULT_CONFIG.customGreeting,
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

export function saveConfig(config: AtlasConfig): void {
  try {
    window.localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota or sandbox errors
  }
}

export function loadThread(): ChatMessage[] {
  try {
    const raw = window.localStorage.getItem(THREAD_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (row): row is ChatMessage =>
          Boolean(row) &&
          typeof row.id === 'string' &&
          (row.role === 'user' || row.role === 'assistant') &&
          typeof row.content === 'string'
      )
      .slice(-40);
  } catch {
    return [];
  }
}

export function saveThread(messages: ChatMessage[]): void {
  try {
    window.localStorage.setItem(THREAD_STORAGE_KEY, JSON.stringify(messages.slice(-40)));
  } catch {
    // Ignore storage errors
  }
}

export function greetingForTime(date: Date): string {
  const hour = date.getHours();
  if (hour < 5) return 'Still up. I’m right here.';
  if (hour < 12) return 'Morning. One tap and I’m listening.';
  if (hour < 17) return 'Right here when you need me.';
  if (hour < 21) return 'Evening. What’s on your mind?';
  return 'Quiet hours. I’m still awake.';
}

export function buildGrokUrl(destination: GrokDestination, prompt?: string): string {
  const trimmed = (prompt || '').trim();
  if (destination === 'grok-web') {
    return trimmed ? `https://grok.com/?q=${encodeURIComponent(trimmed)}` : 'https://grok.com';
  }
  return trimmed
    ? `https://x.com/i/grok?text=${encodeURIComponent(trimmed)}`
    : 'https://x.com/i/grok';
}

export function buildXProfileUrl(xHandle: string): string {
  const clean = sanitizeXHandle(xHandle);
  return clean ? `https://x.com/${clean}` : 'https://x.com/home';
}

export function formatClock(date: Date): string {
  return date.toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'});
}

export function formatWeekday(date: Date): string {
  return date.toLocaleDateString([], {weekday: 'long'});
}
