import React, {useState} from 'react';
import {Check, Download, ExternalLink, Loader2, Smartphone} from 'lucide-react';
import type {AtlasConfig, WidgetStyle} from '../types';
import {buildGrokUrl, buildXProfileUrl} from '../utils/atlasStorage';
import {PWAInstallButton} from './PWAInstallButton';

interface ApkPanelProps {
  config: AtlasConfig;
  onChangeStyle: (style: WidgetStyle) => void;
  onNotify: (msg: string) => void;
}

export const ApkPanel: React.FC<ApkPanelProps> = ({config, onChangeStyle, onNotify}) => {
  const [downloading, setDownloading] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const handleDownloadZip = async () => {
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
        throw new Error(body.error || 'Could not build the Android project zip.');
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
      anchor.download = `${slug}-grok-widget-android.zip`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setDownloaded(true);
      onNotify('Android APK project downloaded');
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
            Put {config.name} on your Android screen
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#a7a39b]">
            Because browsers can’t compile a signed APK binary directly, you get both: an instant installable home-screen app right now, plus a ready-to-build Android project containing all three native resizable widgets.
          </p>
        </div>

        {/* Option A: Instant PWA Install */}
        <section className="rounded-2xl border border-[#2c2e34] bg-[#16181c] p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h3 className="text-base font-semibold text-[#f3f1ec]">
                Install right now on your phone
              </h3>
              <p className="mt-1 text-sm text-[#a7a39b]">
                Works today on Android Chrome and iPhone Safari. Opens straight to {config.name} with no browser bar.
              </p>
            </div>
            <Smartphone className="h-5 w-5 shrink-0 text-[#a7a39b]" />
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <PWAInstallButton label="Install Atlas App" />
            <a
              href={buildGrokUrl(config.defaultDestination)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#34363c] px-4 py-2 text-sm font-medium text-[#f3f1ec] hover:bg-[#26282d] whitespace-nowrap"
            >
              <span>Test Grok link</span>
              <ExternalLink className="h-3.5 w-3.5 text-[#a7a39b]" />
            </a>
          </div>
        </section>

        {/* Option B: Native Android APK Project Export */}
        <section className="rounded-2xl border border-[#2c2e34] bg-[#16181c] p-5">
          <h3 className="text-base font-semibold text-[#f3f1ec]">
            Download native Android APK project
          </h3>
          <p className="mt-1 text-sm leading-relaxed text-[#a7a39b]">
            Bundles your custom name, X handle ({config.xHandle ? `@${config.xHandle}` : 'x.com/home'}), quick prompt chips, and the red {config.name} mascot PNG as Android launcher icons and home-screen widgets.
          </p>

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
                  className={`flex flex-col items-start rounded-xl border p-3 text-left transition-colors ${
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

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void handleDownloadZip()}
              disabled={downloading}
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#f3f1ec] px-5 py-3 text-sm font-semibold text-[#121314] transition hover:opacity-92 active:scale-[0.98] disabled:opacity-60 whitespace-nowrap"
            >
              {downloading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Building project…</span>
                </>
              ) : downloaded ? (
                <>
                  <Check className="h-4 w-4" />
                  <span>Downloaded .zip</span>
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  <span>Download Android APK Project (.zip)</span>
                </>
              )}
            </button>
          </div>

          {downloadError && (
            <p className="mt-3 text-xs text-[#d7a097]">{downloadError}</p>
          )}

          <div className="mt-5 space-y-3 border-t border-[#2c2e34] pt-4 text-xs leading-relaxed text-[#a7a39b]">
            <div>
              <p className="font-semibold text-[#f3f1ec]">Build without Android Studio (GitHub Actions)</p>
              <p className="mt-0.5">
                Unzip and upload to a GitHub repo, open the <span className="text-[#f3f1ec]">Actions</span> tab, run <span className="text-[#f3f1ec]">Build Atlas Android APK</span>, and download the finished <code className="font-mono text-[#f3f1ec]">app-debug.apk</code>.
              </p>
            </div>
            <div>
              <p className="font-semibold text-[#f3f1ec]">Or build locally in Android Studio</p>
              <p className="mt-0.5">
                Open the folder in Android Studio, let Gradle sync, then choose <span className="text-[#f3f1ec]">Build → Build APK(s)</span>. Once installed, long-press your Android home screen → <span className="text-[#f3f1ec]">Widgets</span> → <span className="text-[#f3f1ec]">{config.name}</span>.
              </p>
            </div>
          </div>
        </section>

        {/* Linked Destinations Summary */}
        <section className="flex flex-wrap items-center justify-between gap-3 border-t border-[#2c2e34] pt-4 text-xs text-[#a7a39b]">
          <span>
            Linked X:{' '}
            <a
              href={buildXProfileUrl(config.xHandle)}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#f3f1ec] underline decoration-[#34363c] underline-offset-4 hover:decoration-[#f3f1ec]"
            >
              {config.xHandle ? `@${config.xHandle}` : 'x.com/home'}
            </a>
          </span>
          <span>
            Default Grok:{' '}
            <a
              href={buildGrokUrl(config.defaultDestination)}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#f3f1ec] underline decoration-[#34363c] underline-offset-4 hover:decoration-[#f3f1ec]"
            >
              {config.defaultDestination === 'grok-web' ? 'grok.com' : 'x.com/i/grok'}
            </a>
          </span>
        </section>
      </div>
    </div>
  );
};
