import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown, Globe } from 'lucide-react';
import {
  LANGUAGE_META_BY_CODE,
  LANGUAGE_METADATA,
  getUiText,
  useAppPreferences,
  type AppLanguage,
} from '../i18n';

export interface LanguageSelectorProps {
  variant?: 'home' | 'hud';
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = React.memo(
  ({ variant = 'home' }) => {
    const { lang, setLang } = useAppPreferences();
    const t = getUiText(lang);
    const currentMeta = LANGUAGE_META_BY_CODE[lang];
    const [open, setOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const triggerRef = useRef<HTMLButtonElement | null>(null);
    const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
    const menuId = useId();

    const closeMenu = useCallback((restoreFocus = false) => {
      setOpen(false);
      if (restoreFocus) {
        triggerRef.current?.focus();
      }
    }, []);

    useEffect(() => {
      if (!open) return;

      const handlePointerDown = (event: PointerEvent) => {
        const target = event.target as Node | null;
        if (target && containerRef.current?.contains(target)) return;
        setOpen(false);
      };

      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          closeMenu(true);
        }
      };

      document.addEventListener('pointerdown', handlePointerDown);
      document.addEventListener('keydown', handleKeyDown, true);
      return () => {
        document.removeEventListener('pointerdown', handlePointerDown);
        document.removeEventListener('keydown', handleKeyDown, true);
      };
    }, [open, closeMenu]);

    useEffect(() => {
      if (!open) return;
      const activeIdx = Math.max(
        0,
        LANGUAGE_METADATA.findIndex((item) => item.code === lang),
      );
      const raf = window.requestAnimationFrame(() => {
        itemRefs.current[activeIdx]?.focus();
      });
      return () => window.cancelAnimationFrame(raf);
    }, [open, lang]);

    const handleSelect = useCallback(
      (code: AppLanguage) => {
        setLang(code);
        closeMenu(true);
      },
      [setLang, closeMenu],
    );

    const handleMenuKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
      const count = LANGUAGE_METADATA.length;
      if (count === 0) return;
      const currentIdx = itemRefs.current.findIndex(
        (el) => el === document.activeElement,
      );

      if (event.key === 'ArrowDown') {
        event.preventDefault();
        const nextIdx = currentIdx >= 0 ? (currentIdx + 1) % count : 0;
        itemRefs.current[nextIdx]?.focus();
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        const prevIdx =
          currentIdx >= 0 ? (currentIdx - 1 + count) % count : count - 1;
        itemRefs.current[prevIdx]?.focus();
      } else if (event.key === 'Home') {
        event.preventDefault();
        itemRefs.current[0]?.focus();
      } else if (event.key === 'End') {
        event.preventDefault();
        itemRefs.current[count - 1]?.focus();
      }
    };

    const triggerClass =
      variant === 'hud'
        ? `btn-icon hud-pref-btn lang-selector-trigger${open ? ' active' : ''}`
        : `pref-btn lang-selector-trigger${open ? ' active' : ''}`;

    return (
      <div ref={containerRef} className={`lang-selector lang-selector-${variant}`}>
        <button
          ref={triggerRef}
          type="button"
          className={triggerClass}
          onClick={() => setOpen((prev) => !prev)}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={menuId}
          aria-label={t.common.langToggleTitle}
          title={t.common.langToggleTitle}
          data-testid="language-selector-trigger"
        >
          <Globe size={variant === 'hud' ? 14 : 13} aria-hidden="true" />
          <span className="lang-selector-code">{currentMeta.shortLabel}</span>
          <ChevronDown
            size={11}
            className={`lang-selector-caret${open ? ' is-open' : ''}`}
            aria-hidden="true"
          />
        </button>

        {open && (
          <div
            id={menuId}
            className="lang-selector-menu"
            role="menu"
            aria-label={t.common.languageMenuAria}
            data-testid="language-selector-menu"
            onKeyDown={handleMenuKeyDown}
          >
            {LANGUAGE_METADATA.map((meta, idx) => {
              const active = meta.code === lang;
              return (
                <button
                  key={meta.code}
                  ref={(el) => {
                    itemRefs.current[idx] = el;
                  }}
                  type="button"
                  role="menuitemradio"
                  aria-checked={active}
                  data-lang={meta.code}
                  className={`lang-selector-item${active ? ' is-active' : ''}`}
                  onClick={() => handleSelect(meta.code)}
                >
                  <span className="lang-selector-native" lang={meta.htmlLang}>
                    {meta.nativeName}
                  </span>
                  <span className="lang-selector-meta">
                    <span className="lang-selector-tag">{meta.code}</span>
                    {active && (
                      <Check
                        size={13}
                        className="lang-selector-check"
                        aria-hidden="true"
                      />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  },
);

LanguageSelector.displayName = 'LanguageSelector';

export default LanguageSelector;
