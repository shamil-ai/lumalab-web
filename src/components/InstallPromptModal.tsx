import { Download, ExternalLink, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { ANDROID_RELEASE_URL, APP_VERSION } from '../types/editor';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface InstallPromptModalProps {
  open: boolean;
  onClose: () => void;
  deferredPrompt: BeforeInstallPromptEvent | null;
  onTriggerNativeInstall: () => Promise<void>;
}

export function isIosSafariDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

export function isAndroidDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android/i.test(navigator.userAgent || '');
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    nav.standalone === true
  );
}

export function InstallPromptModal({
  open,
  onClose,
  deferredPrompt,
  onTriggerNativeInstall
}: InstallPromptModalProps) {
  if (!open) return null;

  const isIOS = isIosSafariDevice();
  const isAndroid = isAndroidDevice();

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Smartphone size={18} />
            <strong style={{ fontSize: 15 }}>Install LumaLab Studio v{APP_VERSION}</strong>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close install modal">
            <X size={16} />
          </button>
        </div>

        <p style={{ margin: 0, fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
          Install LumaLab on your Home Screen so it launches full-screen and works 100% offline — even without internet access.
        </p>

        {deferredPrompt ? (
          <button
            className="chip-btn active"
            style={{ width: '100%', padding: '11px 14px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
            onClick={async () => {
              await onTriggerNativeInstall();
              onClose();
            }}
          >
            <Download size={16} />
            <span>Install App (Offline Ready)</span>
          </button>
        ) : isIOS ? (
          <div
            style={{
              background: '#1a1a1a',
              border: '1px solid var(--border-subtle)',
              borderRadius: 10,
              padding: 12,
              display: 'flex',
              flexDirection: 'column',
              gap: 9,
              fontSize: 12
            }}
          >
            <div style={{ fontWeight: 700, color: '#ffffff' }}>iPhone / iPad Safari Steps:</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Share size={15} />
              <span>1. Tap the Safari <strong>Share</strong> button (⬆️) at the bottom or top bar.</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <PlusSquare size={15} />
              <span>2. Scroll down &amp; tap <strong>&quot;Add to Home Screen&quot;</strong>.</span>
            </div>
            <div style={{ paddingLeft: 23 }}>
              <span>3. Tap <strong>&quot;Add&quot;</strong> — opens full-screen offline anytime.</span>
            </div>
          </div>
        ) : (
          <div
            style={{
              background: '#1a1a1a',
              border: '1px solid var(--border-subtle)',
              borderRadius: 10,
              padding: 12,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              fontSize: 12
            }}
          >
            <div style={{ fontWeight: 700, color: '#ffffff' }}>Manual Browser Install (Offline):</div>
            <div>1. Tap your browser menu (<strong>⋮</strong> or <strong>☰</strong>).</div>
            <div>2. Tap <strong>&quot;Install app&quot;</strong> or <strong>&quot;Add to Home screen&quot;</strong>.</div>
          </div>
        )}

        {isAndroid && (
          <a
            href={ANDROID_RELEASE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="chip-btn"
            style={{
              textDecoration: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              padding: '10px 12px',
              textAlign: 'center'
            }}
          >
            <ExternalLink size={14} />
            <span>Download Android APK (Latest Release)</span>
          </a>
        )}
      </div>
    </div>
  );
}
