import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  Smartphone,
  X,
} from 'lucide-react';
import { getUiText, useAppPreferences } from '../i18n';
import {
  IOS_APP_STORE_URL,
  PIANO_DB_PATH,
  PIANO_DB_PUBLIC_URL,
} from '../utils/iosAppPromo';

export interface IosAppBannerProps {
  songCount: number;
  onDismiss?: () => void;
  variant?: 'banner' | 'modal';
}

export interface IosAppModalProps {
  open: boolean;
  songCount: number;
  onClose: () => void;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below for restricted webview/Safari contexts.
    }
  }
  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export const IosAppBanner: React.FC<IosAppBannerProps> = ({
  songCount,
  onDismiss,
  variant = 'banner',
}) => {
  const { lang } = useAppPreferences();
  const t = getUiText(lang);
  const ios = t.home.iosApp;
  const isModal = variant === 'modal';
  const [guideOpen, setGuideOpen] = useState(isModal);
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopyUrl = useCallback(async () => {
    const ok = await copyTextToClipboard(PIANO_DB_PUBLIC_URL);
    if (!ok) return;
    setCopied(true);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setCopied(false);
      timerRef.current = null;
    }, 2000);
  }, []);

  const steps = [
    { num: 1, title: ios.step1Title, desc: ios.step1Desc },
    { num: 2, title: ios.step2Title, desc: ios.step2Desc },
    { num: 3, title: ios.step3Title, desc: ios.step3Desc },
  ];

  const content = (
    <>
      <div className="ios-app-banner-top">
        <div className="ios-app-banner-title-group">
          <span className="ios-app-badge">
            <Smartphone size={12} aria-hidden="true" />
            <span>{ios.badge}</span>
          </span>
          <strong className="ios-app-title">{ios.title}</strong>
          <span className="ios-app-count">{t.home.songCountSuffix(songCount)}</span>
        </div>
        {onDismiss && (
          <button
            type="button"
            className="ios-app-dismiss-btn"
            onClick={onDismiss}
            aria-label={isModal ? t.common.dismiss : ios.dismissAria}
            title={isModal ? t.common.dismiss : ios.dismissAria}
            data-testid={isModal ? 'ios-app-modal-close' : 'ios-app-dismiss'}
          >
            <X size={14} aria-hidden="true" />
          </button>
        )}
      </div>

      <p className="ios-app-subtitle">{ios.subtitle}</p>

      <div className="ios-app-actions">
        <a
          className="ios-app-cta-primary"
          href={IOS_APP_STORE_URL}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="ios-app-store-link"
        >
          <ExternalLink size={13} aria-hidden="true" />
          <span>{ios.downloadAppCta}</span>
        </a>
        <a
          className="ios-app-cta-db"
          href={PIANO_DB_PATH}
          download="data.pianodb"
          data-testid="ios-app-db-link"
        >
          <Download size={13} aria-hidden="true" />
          <span>{ios.downloadDbCta}</span>
        </a>
        {!isModal && (
          <button
            type="button"
            className="ios-app-cta-guide"
            aria-expanded={guideOpen}
            aria-controls="ios-app-import-guide"
            onClick={() => setGuideOpen((prev) => !prev)}
            data-testid="ios-app-guide-toggle"
          >
            <span>{guideOpen ? ios.guideToggleClose : ios.guideToggleOpen}</span>
            {guideOpen ? (
              <ChevronUp size={13} aria-hidden="true" />
            ) : (
              <ChevronDown size={13} aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      <div className="ios-app-url-row">
        <span className="ios-app-url-label">{ios.dbUrlLabel}</span>
        <code className="ios-app-url-code" data-testid="ios-app-db-url">
          {PIANO_DB_PUBLIC_URL}
        </code>
        <button
          type="button"
          className={`ios-app-copy-btn ${copied ? 'is-copied' : ''}`}
          onClick={handleCopyUrl}
          data-testid="ios-app-copy-btn"
        >
          {copied ? (
            <Check size={12} aria-hidden="true" />
          ) : (
            <Copy size={12} aria-hidden="true" />
          )}
          <span>{copied ? ios.copiedUrl : ios.copyUrl}</span>
        </button>
      </div>

      {(isModal || guideOpen) && (
        <div
          id={isModal ? 'ios-app-modal-import-guide' : 'ios-app-import-guide'}
          className="ios-app-guide"
          data-testid="ios-app-guide"
        >
          <p className="ios-app-guide-title">{ios.guideTitle}</p>
          <ol className="ios-app-steps">
            {steps.map((step) => (
              <li key={step.num} className="ios-app-step">
                <span className="ios-app-step-num" aria-hidden="true">
                  {step.num}
                </span>
                <div className="ios-app-step-body">
                  <strong>{step.title}</strong>
                  <p>{step.desc}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="ios-app-alt-tip">{ios.altTip}</p>
        </div>
      )}
    </>
  );

  if (isModal) {
    return (
      <div
        className="ios-app-banner ios-app-banner-modal"
        data-testid="ios-app-modal-card"
      >
        {content}
      </div>
    );
  }

  return (
    <aside
      className="ios-app-banner"
      aria-label={ios.regionAria}
      data-testid="ios-app-banner"
    >
      {content}
    </aside>
  );
};

export const IosAppModal: React.FC<IosAppModalProps> = ({
  open,
  songCount,
  onClose,
}) => {
  const { lang } = useAppPreferences();
  const ios = getUiText(lang).home.iosApp;

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="ios-app-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={ios.regionAria}
      data-testid="ios-app-modal"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="ios-app-modal-shell">
        <IosAppBanner songCount={songCount} onDismiss={onClose} variant="modal" />
      </div>
    </div>
  );
};
