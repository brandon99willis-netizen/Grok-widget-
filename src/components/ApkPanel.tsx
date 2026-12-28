import React, {useMemo, useState} from 'react';
import {Check, Copy, Download, ExternalLink, Loader2, ShieldCheck, Smartphone} from 'lucide-react';
import type {AtlasConfig, WidgetStyle} from '../types';
import {buildGrokUrl, buildXProfileUrl} from '../utils/atlasStorage';
import {PWAInstallButton} from './PWAInstallButton';

interface ApkPanelProps {
  config: AtlasConfig;
  onChangeStyle: (style: WidgetStyle) => void;
  onNotify: (msg: string) => void;
}

const CHECKLIST_STORAGE_KEY = 'atlas_apk_sideload_checklist_v1';

const INSTALL_STEPS = [
  {
    id: 'download',
    title: 'Download the project zip below',
    detail: 'Contains your customized mascot, X/Grok links, 3 native Android widgets, and the automated GitHub APK builder.',
  },
  {
    id: 'github',
    title: 'Push to a new GitHub repo (keep the hidden .github folder)',
    detail: 'GitHub Desktop or git push keeps .github/workflows/build-apk.yml intact. Web drag-and-drop sometimes skips hidden folders.',
  },
  {
    id: 'release',
    title: 'Download the finished .apk from GitHub Releases',
    detail: 'Wait ~2 minutes under the Actions tab, then open your repo’s Releases page on your phone and tap the .apk file directly.',
  },
  {
    id: 'install',
    title: 'Tap to install (allow Unknown Sources)',
    detail: 'When Android asks, allow “Install unknown apps” for your browser once. Then long-press your home screen → Widgets → add it.',
  },
] as const;

function loadChecklist(): Record<string, boolean> {
  try {
    const raw = window.localStorage.getItem(CHECKLIST_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

function defaultPackageId(xHandle: string): string {
  const cleanHandle = xHandle
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9_]/g, '')
    .replace(/^\d+/, '');
  const owner = cleanHandle.length >= 2 ? cleanHandle.slice(0, 20) : 'yourname';
  return `com.${owner}.atlaswidget`;
}

export const ApkPanel: React.FC<ApkPanelProps> = ({config, onChangeStyle, onNotify}) => {
  const [applicationId, setApplicationId] = useState<string>(() =>
    defaultPackageId(config.xHandle)
  );
  const [downloading, setDownloading] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [checked, setChecked] = useState<Record<string, boolean>>(() => loadChecklist());

  const packageValid = useMemo(
    () => /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*){2,5}$/.test(applicationId.trim().toLowerCase()),
    [applicationId]
  );

  const apkSlug = useMemo(
    () =>
      config.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'atlas',
    [config.name]
  );

  const privacyUrl = useMemo(() => {
    if (typeof window === 'undefined') return '/privacy';
    return `${window.location.origin}/privacy`;
  }, []);

  const completedCount = INSTALL_STEPS.filter((step) => checked[step.id]).length;

  const toggleStep = (id: string) => {
    setChecked((prev) => {
      const next = {...prev, [id]: !prev[id]};
      try {
        window.localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  const handleCopyPrivacyUrl = async () => {
    try {
      await navigator.clipboard.writeText(privacyUrl);
      onNotify('Privacy Policy URL copied');
    } catch {
      onNotify('Open /privacy to copy the URL');
    }
  };

  const handleCopyGitCommands = async () => {
    const cmds = `git init && git add . && git commit -m "Initial ${config.name} widget" && git branch -M main`;
    try {
      await navigator.clipboard.writeText(cmds);
      onNotify('Git commands copied');
    } catch {
      onNotify('Could not copy commands');
    }
  };

  const handleDownloadZip = async () => {
    if (!packageValid) {
      setDownloadError('Use a lowercase package ID like com.yourname.atlaswidget.');
      return;
    }
    setDownloading(true);
    setDownloadError(null);
    try {
      const res = await fetch('/api/apk-project', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          name: config.name,
          role: config.role,
          xHandle: config.xHandle,
          applicationId: applicationId.trim().toLowerCase(),
          versionName: '1.0.0',
          versionCode: 1,
          privacyPolicyUrl: privacyUrl,
          widgetStyle: config.widgetStyle,
          defaultDestination: config.defaultDestination,
          quickPrompts: config.quickPrompts.slice(0, 3).map((q) => ({
            label: q.label,
            text: q.text,
          })),
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as {error?: string};
        throw new Error(body.error || 'Could not build the APK project zip.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${apkSlug}-github-apk.zip`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setDownloaded(true);
      setChecked((prev) => {
        const next = {...prev, download: true};
        try {
          window.localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage quota errors
        }
        return next;
      });
      onNotify('GitHub APK project downloaded');
      window.setTimeout(() => setDownloaded(false), 3500);
    } catch (err) {
      setDownloadError(
        err instanceof Error ? err.message : 'Download failed. Please try again.'
      );
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto px-5 py-6">
      <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
        <div>
          <h2 className="font-[Fraunces] text-2xl font-medium tracking-[-0.03em] text-[#f3f1ec] [text-wrap:balance]">
            Install {config.name} as a real Android APK
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#a7a39b]">
            Because this web workspace has no Android SDK to compile the binary directly, the project auto-builds <code className="font-mono text-[#f3f1ec]">{apkSlug}-widget.apk</code> on GitHub and publishes it straight to your repo’s <strong>Releases</strong> page—no Play Store listing or 14-day wait needed.
          </p>
        </div>

        {/* Download GitHub APK Project */}
        <section className="rounded-2xl border border-[#2c2e34] bg-[#16181c] p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-[#f3f1ec]">
                GitHub APK builder project
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#a7a39b]">
                Bundles your mascot icon, X/Grok deep links, all 3 home-screen widgets, and the automated GitHub Release workflow.
              </p>
            </div>
            <Smartphone className="h-5 w-5 shrink-0 text-[#a7a39b]" />
          </div>

          <label className="mt-4 flex flex-col gap-1">
            <span className="text-[11px] font-medium text-[#a7a39b]">Android Package ID</span>
            <input
              type="text"
              value={applicationId}
              onChange={(e) => {
                setApplicationId(e.target.value);
                setDownloadError(null);
              }}
              placeholder="com.yourname.atlaswidget"
              spellCheck={false}
              className={`min-h-[42px] rounded-xl border bg-[#121314] px-3 text-sm font-mono text-[#f3f1ec] outline-none transition ${
                packageValid
                  ? 'border-[#34363c] focus:border-[#f3f1ec]/50'
                  : 'border-[#ff6b6b]/70 focus:border-[#ff6b6b]'
              }`}
            />
          </label>

          <div className="mt-4 grid grid-cols-3 gap-2">
            {(
              [
                {id: 'companion', title: 'Companion Card', meta: '4×2 · Muse style'},
                {id: 'pill', title: 'Compact Pill', meta: '4×1 · Gemini style'},
                {id: 'mini', title: 'Mini Mascot', meta: '2×2 · Shortcut'},
              ] as const
            ).map((item) => {
              const selected = config.widgetStyle === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeStyle(item.id)}
                  className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition-colors ${
                    selected
                      ? 'border-[#f3f1ec]/40 bg-[#26282d]'
                      : 'border-[#2c2e34] bg-[#121314] hover:border-[#3c3f46]'
                  }`}
                >
                  <span className="text-xs font-semibold text-[#f3f1ec]">{item.title}</span>
                  <span className="mt-0.5 text-[11px] tabular-nums text-[#a7a39b]">
                    {item.meta}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => void handleDownloadZip()}
            disabled={downloading}
            className="mt-4 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#f3f1ec] px-5 py-3 text-sm font-semibold text-[#121314] transition hover:opacity-92 active:scale-[0.98] disabled:opacity-60 whitespace-nowrap"
          >
            {downloading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Building APK project…</span>
              </>
            ) : downloaded ? (
              <>
                <Check className="h-4 w-4" />
                <span>Downloaded .zip</span>
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                <span>Download GitHub APK Project (.zip)</span>
              </>
            )}
          </button>

          {downloadError && (
            <p className="mt-2.5 text-xs text-[#ff8a8a]">{downloadError}</p>
          )}
        </section>

        {/* Step-by-step GitHub APK + Unknown Sources Guide */}
        <section className="rounded-2xl border border-[#2c2e34] bg-[#16181c] p-5">
          <div className="flex items-baseline justify-between gap-4">
            <h3 className="text-base font-semibold text-[#f3f1ec]">
              Install via GitHub APK (4 steps)
            </h3>
            <span className="text-xs font-medium tabular-nums text-[#a7a39b]">
              {completedCount}/{INSTALL_STEPS.length} done
            </span>
          </div>

          <ul className="mt-4 divide-y divide-[#2c2e34]/80">
            {INSTALL_STEPS.map((step) => {
              const isDone = Boolean(checked[step.id]);
              return (
                <li key={step.id} className="py-3 first:pt-0 last:pb-0">
                  <button
                    type="button"
                    onClick={() => toggleStep(step.id)}
                    className="flex w-full items-start gap-3 text-left"
                  >
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                        isDone
                          ? 'border-[#f3f1ec] bg-[#f3f1ec] text-[#121314]'
                          : 'border-[#4a4d55] bg-transparent'
                      }`}
                    >
                      {isDone && <Check className="h-3.5 w-3.5" strokeWidth={2.5} />}
                    </span>
                    <span className="min-w-0">
                      <span
                        className={`block text-sm font-medium ${
                          isDone ? 'text-[#a7a39b] line-through' : 'text-[#f3f1ec]'
                        }`}
                      >
                        {step.title}
                      </span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-[#a7a39b]">
                        {step.detail}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#2c2e34] pt-4">
            <button
              type="button"
              onClick={() => void handleCopyGitCommands()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#34363c] px-3.5 text-xs font-medium text-[#f3f1ec] hover:bg-[#26282d] whitespace-nowrap"
            >
              <Copy className="h-3.5 w-3.5 text-[#a7a39b]" />
              <span>Copy git init command</span>
            </button>
            <a
              href="https://github.com/new"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#34363c] px-3.5 text-xs font-medium text-[#f3f1ec] hover:bg-[#26282d] whitespace-nowrap"
            >
              <span>Create GitHub repo</span>
              <ExternalLink className="h-3.5 w-3.5 text-[#a7a39b]" />
            </a>
          </div>
        </section>

        {/* Play Store Private Library (Internal App Sharing) option */}
        <section className="rounded-2xl border border-[#2c2e34] bg-[#16181c] p-5">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-[#f3f1ec]">
            <ShieldCheck className="h-4 w-4 text-[#a7a39b]" />
            <span>Or install privately via Google Play (no public listing)</span>
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-[#a7a39b]">
            If you have Google Play Console, open <strong className="text-[#f3f1ec]">Testing → Internal app sharing</strong> and upload the generated <code className="font-mono text-[#f3f1ec]">.aab</code> or <code className="font-mono text-[#f3f1ec]">.apk</code>. You get a private link that installs straight through the Play Store app with zero 14-day testing wait.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <a
              href="https://play.google.com/console"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#34363c] px-3.5 text-xs font-medium text-[#f3f1ec] hover:bg-[#26282d] whitespace-nowrap"
            >
              <span>Open Play Console</span>
              <ExternalLink className="h-3.5 w-3.5 text-[#a7a39b]" />
            </a>
            <button
              type="button"
              onClick={() => void handleCopyPrivacyUrl()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#34363c] px-3.5 text-xs font-medium text-[#f3f1ec] hover:bg-[#26282d] whitespace-nowrap"
            >
              <Copy className="h-3.5 w-3.5 text-[#a7a39b]" />
              <span>Copy /privacy URL</span>
            </button>
          </div>
        </section>

        {/* Instant Install Fallback + Linked Destinations */}
        <section className="flex flex-wrap items-center justify-between gap-3 border-t border-[#2c2e34] pt-4 text-xs text-[#a7a39b]">
          <PWAInstallButton compact label="Add web shortcut now" />
          <div className="flex flex-wrap items-center gap-4">
            <a
              href={buildXProfileUrl(config.xHandle)}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#f3f1ec] underline decoration-[#34363c] underline-offset-4 hover:decoration-[#f3f1ec]"
            >
              {config.xHandle ? `@${config.xHandle}` : 'x.com/home'}
            </a>
            <a
              href={buildGrokUrl(config.defaultDestination)}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#f3f1ec] underline decoration-[#34363c] underline-offset-4 hover:decoration-[#f3f1ec]"
            >
              {config.defaultDestination === 'grok-web' ? 'grok.com' : 'x.com/i/grok'}
            </a>
          </div>
        </section>
      </div>
    </div>
  );
};
