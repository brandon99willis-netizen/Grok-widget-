export type WidgetStyle = 'companion' | 'pill' | 'mini';

export type GrokDestination = 'x-grok' | 'grok-web';

export interface QuickPrompt {
  id: string;
  label: string;
  text: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  external?: boolean;
}

export interface AtlasConfig {
  name: string;
  role: string;
  xHandle: string;
  widgetStyle: WidgetStyle;
  defaultDestination: GrokDestination;
  preferNativeApp: boolean;
  systemPrompt: string;
  quickPrompts: QuickPrompt[];
  greetingStyle: 'time' | 'custom';
  customGreeting: string;
}

export interface ServerStatus {
  grokConfigured: boolean;
  model: string;
  version: string;
}
