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

const CHECKLIST_STORAGE_KEY = 'atlas_play_store_checklist_v1';

const PLAY_STORE_STEPS = [
  {
    id: 'zip',
    title: 'Download your Play Store project (.zip)',
    detail: 'Includes the Android App Bundle (.aab) setup, 3 home-screen widgets, and required Play Store artwork.',
  },
  {
    id: 'aab',
    title: 'Build your signed release .aab bundle',
    detail: 'Open in Android Studio → Build → Generate Signed Bundle / APK → Android App Bundle (or add upload keystore secrets to GitHub Actions).',
  },
  {
    id: 'console',
    title: 'Create your Google Play Console account',
    detail: 'Register at play.google.com/console ($25 one-time fee) and verify your developer identity.',
  },
  {
    id: 'listing',
    title: 'Upload listing graphics and Privacy Policy',
    detail: 'Use the bundled 512×512 icon, 1024×500 feature graphic, 2+ widget screenshots, and your live /privacy URL.',
  },
  {
    id: 'review',
    title: 'Pass testing & submit for Play Store review',
    detail: 'New personal accounts require 12 testers in a 14-day closed test before Production rollout. Answer “No” for ads and data collection.',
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
  const [versionName, setVersionName] = useState('1.0.0');
  const [versionCode, setVersionCode] = useState(1);
  const [downloading, setDownloading] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [checked, setChecked] = useState<Record<string, boolean>>(() => loadChecklist());

  const packageValid = useMemo(
    () => /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*){2,5}$/.test(applicationId.trim().toLowerCase()),
    [applicationId]
  );

  const privacyUrl = useMemo(() => {
    if (typeof window === 'undefined') return '/privacy';
    return `${window.location.origin}/privacy`;
  }, []);

  const completedCount = PLAY_STORE_STEPS.filter((step) => checked[step.id]).length;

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

  const handleDownloadZip = async () => {
    if (!packageValid) {
      setDownloadError('Use a unique lowercase package ID like com.yourname.atlaswidget.');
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
          versionName: versionName.trim() || '1.0.0',
          versionCode: Math.max(1, Math.floor(versionCode) || 1),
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
        throw new Error(body.error || 'Could not build the Play Store project zip.');
      }
      const blob = await res.blob();
      const slug =
        config.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || 'atlas';
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${slug}-play-store-android.zip`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setDownloaded(true);
      setChecked((prev) => {
        const next = {...prev, zip: true};
        try {
          window.localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage quota errors
        }
        return next;
      });
      onNotify('Play Store Android project downloaded');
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
            Publish {config.name} on the Google Play Store
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#a7a39b]">
            Publishing directly requires your own Google Play Console account and upload signing key. Everything else is packaged here—target SDK 35, signed-ready Android App Bundle (<code className="font-mono text-[#f3f1ec]">.aab</code>), store artwork, Privacy Policy, and all three native home-screen widgets.
          </p>
        </div>

        {/* Store Package Builder */}
        <section className="rounded-2xl border border-[#2c2e34] bg-[#16181c] p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-[#f3f1ec]">
                Play Store bundle project
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#a7a39b]">
                Pick a unique Package ID before downloading—Google Play rejects duplicate IDs.
              </p>
            </div>
            <Smartphone className="h-5 w-5 shrink-0 text-[#a7a39b]" />
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_5.5rem_5rem]">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-[#a7a39b]">Application ID</span>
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
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-[#a7a39b]">Version</span>
              <input
                type="text"
                value={versionName}
                onChange={(e) => setVersionName(e.target.value)}
                placeholder="1.0.0"
                className="min-h-[42px] rounded-xl border border-[#34363c] bg-[#121314] px-3 text-sm tabular-nums text-[#f3f1ec] outline-none focus:border-[#f3f1ec]/50"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-medium text-[#a7a39b]">Code</span>
              <input
                type="number"
                min={1}
                step={1}
                value={versionCode}
                onChange={(e) => setVersionCode(Math.max(1, Number(e.target.value) || 1))}
                className="min-h-[42px] rounded-xl border border-[#34363c] bg-[#121314] px-3 text-sm tabular-nums text-[#f3f1ec] outline-none focus:border-[#f3f1ec]/50"
              />
            </label>
          </div>

          {/* Widget preview selector */}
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

          {/* Included Play Store Graphics preview */}
          <div className="mt-4 grid grid-cols-[1fr_4.5rem] items-center gap-3 rounded-xl border border-[#2c2e34] bg-[#121314] p-2.5">
            <img
              src="/play-store-feature-1024x500.png"
              alt="Play Store feature graphic preview (1024 by 500)"
              className="aspect-[1024/500] w-full rounded-lg border border-[#2c2e34] object-cover"
            />
            <img
              src="/play-store-icon-512x512.png"
              alt="Play Store icon preview (512 by 512)"
              className="aspect-square w-full rounded-xl border border-[#2c2e34] object-cover"
            />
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
                <span>Packaging Play Store bundle…</span>
              </>
            ) : downloaded ? (
              <>
                <Check className="h-4 w-4" />
                <span>Downloaded .zip</span>
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                <span>Download Play Store Project (.zip)</span>
              </>
            )}
          </button>

          {downloadError && (
            <p className="mt-2.5 text-xs text-[#ff8a8a]">{downloadError}</p>
          )}
        </section>

        {/* Live Privacy Policy URL required by Google Play */}
        <section className="rounded-2xl border border-[#2c2e34] bg-[#16181c] p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-[#f3f1ec]">
                <ShieldCheck className="h-4 w-4 text-[#a7a39b]" />
                <span>Live Privacy Policy URL</span>
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#a7a39b]">
                Google Play requires a public HTTPS link before publishing. Use this page directly—or host the included <code className="font-mono text-[#f3f1ec]">PRIVACY_POLICY.md</code>.
              </p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <a
              href="/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#34363c] bg-[#121314] px-3.5 text-xs font-medium text-[#f3f1ec] hover:bg-[#26282d] whitespace-nowrap"
            >
              <span>Preview /privacy</span>
              <ExternalLink className="h-3.5 w-3.5 text-[#a7a39b]" />
            </a>
            <button
              type="button"
              onClick={() => void handleCopyPrivacyUrl()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#34363c] px-3.5 text-xs font-medium text-[#f3f1ec] hover:bg-[#26282d] whitespace-nowrap"
            >
              <Copy className="h-3.5 w-3.5 text-[#a7a39b]" />
              <span>Copy URL</span>
            </button>
          </div>
        </section>

        {/* Interactive Play Store Submission Checklist */}
        <section className="rounded-2xl border border-[#2c2e34] bg-[#16181c] p-5">
          <div className="flex items-baseline justify-between gap-4">
            <h3 className="text-base font-semibold text-[#f3f1ec]">
              Launch checklist
            </h3>
            <span className="text-xs font-medium tabular-nums text-[#a7a39b]">
              {completedCount}/{PLAY_STORE_STEPS.length} done
            </span>
          </div>

          <ul className="mt-4 divide-y divide-[#2c2e34]/80">
            {PLAY_STORE_STEPS.map((step) => {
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
        </section>

        {/* Instant Install Fallback + Linked Destinations */}
        <section className="flex flex-wrap items-center justify-between gap-3 border-t border-[#2c2e34] pt-4 text-xs text-[#a7a39b]">
          <PWAInstallButton compact label="Install PWA while testing" />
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
