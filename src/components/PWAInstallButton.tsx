import React, {useState} from 'react';
import {Download, Share, X} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  label?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  label = 'Add to Home Screen',
}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const buttonClasses = compact
    ? 'inline-flex items-center gap-1.5 rounded-full border border-[#34363c] bg-[#1c1e22] px-3 py-1.5 text-xs font-medium text-[#f3f1ec] hover:bg-[#26282d] transition-colors whitespace-nowrap shrink-0 min-h-[36px]'
    : 'inline-flex items-center justify-center gap-2 rounded-xl bg-[#f3f1ec] px-4 py-2.5 text-sm font-semibold text-[#121314] hover:opacity-90 active:scale-[0.98] transition whitespace-nowrap shrink-0 min-h-[44px]';

  if (isInstallable) {
    return (
      <button type="button" onClick={install} className={buttonClasses}>
        <Download className="h-4 w-4 shrink-0" />
        <span>{label}</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className={buttonClasses}
      >
        {isIOS ? <Share className="h-4 w-4 shrink-0" /> : <Download className="h-4 w-4 shrink-0" />}
        <span>{isIOS ? 'Install on iPhone' : label}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Add Atlas to Home Screen"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl border border-[#34363c] bg-[#1c1e22] p-6 text-[#f3f1ec] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4">
              <h3 className="font-[Fraunces] text-xl font-medium tracking-tight">
                Pin Atlas to your screen
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close guide"
                className="flex h-10 w-10 items-center justify-center rounded-full text-[#a7a39b] hover:bg-[#26282d] hover:text-[#f3f1ec]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {isIOS ? (
              <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#a7a39b]">
                <li>1. Tap the <span className="text-[#f3f1ec] font-medium">Share</span> icon in Safari.</li>
                <li>2. Scroll down and pick <span className="text-[#f3f1ec] font-medium">Add to Home Screen</span>.</li>
                <li>3. Tap <span className="text-[#f3f1ec] font-medium">Add</span> — Atlas opens right on your cute widget.</li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#a7a39b]">
                <li>1. Open your browser menu (<span className="text-[#f3f1ec] font-medium">⋮</span> in Chrome on Android).</li>
                <li>2. Tap <span className="text-[#f3f1ec] font-medium">Install app</span> or <span className="text-[#f3f1ec] font-medium">Add to Home screen</span>.</li>
                <li>3. For native resizable Android home-screen widgets, download the APK project from the <span className="text-[#f3f1ec] font-medium">Android APK</span> tab.</li>
              </ol>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full rounded-xl bg-[#f3f1ec] py-3 text-sm font-semibold text-[#121314] hover:opacity-90 min-h-[44px]"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
