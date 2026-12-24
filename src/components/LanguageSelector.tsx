import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown, Languages } from 'lucide-react';
import {
  LANGUAGE_METADATA,
  UNIVERSAL_LANGUAGE_LABEL,
  UNIVERSAL_LANGUAGE_TOOLTIP,
  useAppPreferences,
  type AppLanguage,
} from '../i18n';

export interface LanguageSelectorProps {
  variant?: 'home' | 'hud';
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = React.memo(
  ({ variant = 'home' }) => {
    const { lang, setLang } = useAppPreferences();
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
          aria-label={UNIVERSAL_LANGUAGE_TOOLTIP}
          title={UNIVERSAL_LANGUAGE_TOOLTIP}
          data-testid="language-selector-trigger"
        >
          <Languages size={variant === 'hud' ? 15 : 14} aria-hidden="true" />
          {variant === 'home' && (
            <span className="lang-selector-label">{UNIVERSAL_LANGUAGE_LABEL}</span>
          )}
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
            aria-label={UNIVERSAL_LANGUAGE_TOOLTIP}
            data-testid="language-selector-menu"
            onKeyDown={handleMenuKeyDown}
          >
            <div className="lang-selector-header" aria-hidden="true">
              <Languages size={11} />
              <span>{UNIVERSAL_LANGUAGE_LABEL}</span>
            </div>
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
                  title={`${meta.nativeName} · ${meta.internationalName} (${meta.code})`}
                  className={`lang-selector-item${active ? ' is-active' : ''}`}
                  onClick={() => handleSelect(meta.code)}
                >
                  <span className="lang-selector-native" lang={meta.htmlLang}>
                    {meta.nativeName}
                  </span>
                  <span className="lang-selector-check-slot" aria-hidden="true">
                    {active && (
                      <Check size={13} className="lang-selector-check" />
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
