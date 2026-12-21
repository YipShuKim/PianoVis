import React, { useCallback, useEffect, useRef } from 'react';
import { getUiText, useAppPreferences } from '../i18n';

export interface PedalLyreWidgetProps {
  active: boolean;
  pedalUpdaterRef?: React.MutableRefObject<((active: boolean) => void) | null>;
  onManualPedalChange?: (pressed: boolean) => void;
  variant?: 'floating' | 'dock';
}

/**
 * Frameless Steinway-style 3-pedal solid-brass lyre anchored at the bottom
 * center of the 3D stage directly beneath Middle C between both wrists.
 * Only the right sustain pedal (延音) responds interactively to pointer press.
 */
const PedalLyreWidgetInner: React.FC<PedalLyreWidgetProps> = ({
  active,
  pedalUpdaterRef,
  onManualPedalChange,
  variant = 'floating',
}) => {
  const { lang } = useAppPreferences();
  const t = getUiText(lang);
  const pressedRef = useRef(false);
  const dockRootRef = useRef<HTMLDivElement | null>(null);
  const dockBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!pedalUpdaterRef || variant !== 'dock') return;
    let lastActive: boolean | null = null;
    const applyPedal = (nextActive: boolean) => {
      if (nextActive === lastActive) return;
      lastActive = nextActive;
      dockRootRef.current?.classList.toggle('is-active', nextActive);
      const btn = dockBtnRef.current;
      if (btn) {
        btn.classList.toggle('depressed', nextActive);
        btn.setAttribute('aria-pressed', nextActive ? 'true' : 'false');
      }
    };
    pedalUpdaterRef.current = applyPedal;
    return () => {
      if (pedalUpdaterRef.current === applyPedal) {
        pedalUpdaterRef.current = null;
      }
    };
  }, [pedalUpdaterRef, variant]);

  const releaseManual = useCallback(() => {
    if (pressedRef.current) {
      pressedRef.current = false;
      onManualPedalChange?.(false);
    }
  }, [onManualPedalChange]);

  useEffect(() => {
    return () => {
      if (pressedRef.current) {
        pressedRef.current = false;
        onManualPedalChange?.(false);
      }
    };
  }, [onManualPedalChange]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without pointer capture support
    }
    pressedRef.current = true;
    onManualPedalChange?.(true);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    releaseManual();
  };

  if (variant === 'dock') {
    const dockActive = !pedalUpdaterRef && active;
    return (
      <div
        ref={dockRootRef}
        className={`pedal-lyre-dock ${dockActive ? 'is-active' : ''}`}
        aria-label={t.pedalWidget.ariaLabel}
      >
        <div
          className="pedal-dock-slot is-passive"
          title={t.common.unaCordaPedal}
          aria-hidden="true"
        >
          <span className="pedal-dock-lever" />
          <span className="pedal-dock-label">{t.pedalWidget.unaCordaTop}</span>
        </div>
        <div
          className="pedal-dock-slot is-passive"
          title={t.common.sostenutoPedal}
          aria-hidden="true"
        >
          <span className="pedal-dock-lever" />
          <span className="pedal-dock-label">{t.pedalWidget.sostenutoTop}</span>
        </div>
        <button
          ref={dockBtnRef}
          type="button"
          className={`pedal-dock-slot pedal-dock-btn ${dockActive ? 'depressed' : ''}`}
          onPointerDown={(e) => {
            e.stopPropagation();
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // Ignore synthetic events without pointer capture support
            }
            pressedRef.current = true;
            onManualPedalChange?.(true);
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            try {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
            } catch {
              // Ignore
            }
            releaseManual();
          }}
          onPointerCancel={releaseManual}
          onPointerLeave={releaseManual}
          aria-pressed={dockActive}
          aria-label={t.pedalWidget.sustainTitle}
          title={t.pedalWidget.sustainTitle}
        >
          <span className="pedal-dock-lever is-sustain" />
          <span className="pedal-dock-label">{t.pedalWidget.sustainTop}</span>
        </button>
      </div>
    );
  }

  return (
    <div
      className={`pedal-lyre-widget ${active ? 'is-active' : ''}`}
      aria-label={t.pedalWidget.ariaLabel}
    >
      <div className="pedal-lyre-3d-stage">
        {/* Layer 1: Brushed-brass linkage rods, glossy ebony lyre box, felt wells, floor shadows */}
        <svg
          className="pedal-lyre-base-svg"
          viewBox="0 0 180 88"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <defs>
            {/* Fade vertical rods seamlessly upward into the piano keybed */}
            <linearGradient id="pl-rod-fade" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#d9b95c" stopOpacity="0" />
              <stop offset="32%" stopColor="#c89e3c" stopOpacity="0.45" />
              <stop offset="72%" stopColor="#f3da84" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#9c7524" stopOpacity="0.98" />
            </linearGradient>
            <linearGradient id="pl-rod-shine" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#5a4012" />
              <stop offset="38%" stopColor="#fff0b8" />
              <stop offset="68%" stopColor="#c79a34" />
              <stop offset="100%" stopColor="#4c350e" />
            </linearGradient>

            {/* Glossy black piano-lacquer ebony pedal box */}
            <linearGradient id="pl-ebony-top" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2e3139" />
              <stop offset="35%" stopColor="#16181d" />
              <stop offset="100%" stopColor="#090a0d" />
            </linearGradient>
            <linearGradient id="pl-ebony-front" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1a1c21" />
              <stop offset="28%" stopColor="#0d0e12" />
              <stop offset="75%" stopColor="#07080a" />
              <stop offset="100%" stopColor="#171412" />
            </linearGradient>
            <linearGradient id="pl-ebony-gloss" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
              <stop offset="28%" stopColor="#f7e6bf" stopOpacity="0.14" />
              <stop offset="52%" stopColor="#ffffff" stopOpacity="0.22" />
              <stop offset="74%" stopColor="#e8d3a0" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="pl-brass-strip" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#694e18" stopOpacity="0.25" />
              <stop offset="22%" stopColor="#c89e3c" stopOpacity="0.8" />
              <stop offset="50%" stopColor="#fcebb0" stopOpacity="0.95" />
              <stop offset="78%" stopColor="#b5892a" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#694e18" stopOpacity="0.25" />
            </linearGradient>
            <linearGradient id="pl-well-depth" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#020203" />
              <stop offset="58%" stopColor="#080707" />
              <stop offset="100%" stopColor="#18130e" />
            </linearGradient>
            <radialGradient id="pl-floor-shadow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#000000" stopOpacity="0.72" />
              <stop offset="65%" stopColor="#000000" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="pl-brass-bounce" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#e7b848" stopOpacity="0.34" />
              <stop offset="60%" stopColor="#9c731d" stopOpacity="0.1" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0" />
            </radialGradient>
            <mask id="pl-rod-alpha-mask">
              <rect x="0" y="0" width="180" height="32" fill="url(#pl-rod-fade)" />
            </mask>
          </defs>

          {/* Soft ambient ground cast beneath the whole lyre box */}
          <ellipse cx="90" cy="60" rx="76" ry="12" fill="url(#pl-floor-shadow)" opacity="0.75" />

          {/* Vertical brushed-brass lyre rods disappearing upward under the keybed */}
          <g mask="url(#pl-rod-alpha-mask)">
            {/* Left lyre rod */}
            <rect x="46.5" y="0" width="3.4" height="30" rx="1.2" fill="url(#pl-rod-shine)" />
            {/* Center lyre rod */}
            <rect x="88.3" y="0" width="3.4" height="30" rx="1.2" fill="url(#pl-rod-shine)" />
            {/* Right sustain lyre rod — moves downward when pedal is depressed */}
            <g className={`pedal-linkage-rod ${active ? 'depressed' : ''}`}>
              <rect x="130.1" y="-4" width="3.4" height="36" rx="1.2" fill="url(#pl-rod-shine)" />
            </g>
          </g>

          {/* Thin ebony twin lyre side posts flanking the upper box */}
          <path
            d="M23 11 L30 11 L28.5 31 L20.5 31 Z"
            fill="url(#pl-ebony-front)"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth="0.6"
          />
          <path
            d="M150 11 L157 11 L159.5 31 L151.5 31 Z"
            fill="url(#pl-ebony-front)"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth="0.6"
          />
          {/* Subtle upper ebony bridge shadow */}
          <rect x="28" y="13" width="124" height="3.2" rx="1.5" fill="#0d0e12" opacity="0.88" />
          <line x1="29" y1="13.5" x2="151" y2="13.5" stroke="rgba(255,230,175,0.16)" strokeWidth="0.7" />

          {/* Sculpted glossy ebony pedal box (3D trapezoidal perspective) */}
          {/* Top beveled ledge */}
          <path
            d="M20 25 L160 25 L164 31 L16 31 Z"
            fill="url(#pl-ebony-top)"
          />
          <line x1="21" y1="25.4" x2="159" y2="25.4" stroke="rgba(255,244,218,0.22)" strokeWidth="0.8" />
          {/* Front piano-lacquer fascia */}
          <path
            d="M16 31 L164 31 L162.5 47 Q162 50 158 50 L22 50 Q18 50 17.5 47 Z"
            fill="url(#pl-ebony-front)"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="0.6"
          />
          {/* Lacquer horizontal gloss sheen */}
          <rect x="19" y="31.3" width="142" height="2.4" fill="url(#pl-ebony-gloss)" />
          {/* Fine brass inlay trim above pedal sockets */}
          <rect x="23" y="34" width="134" height="0.9" rx="0.45" fill="url(#pl-brass-strip)" />

          {/* 3 recessed pedal wells with crimson felt bushings & brass escutcheons */}
          {/* Left well */}
          <rect x="35" y="36.5" width="26" height="10.5" rx="2.6" fill="url(#pl-well-depth)" stroke="#47361d" strokeWidth="0.65" />
          <rect x="38.5" y="37.2" width="19" height="2.2" rx="0.9" fill="#6f1b24" />
          <rect x="36.2" y="37.6" width="23.6" height="8.2" rx="2" fill="none" stroke="rgba(229,193,104,0.38)" strokeWidth="0.45" />

          {/* Center well */}
          <rect x="77" y="36.5" width="26" height="10.5" rx="2.6" fill="url(#pl-well-depth)" stroke="#47361d" strokeWidth="0.65" />
          <rect x="80.5" y="37.2" width="19" height="2.2" rx="0.9" fill="#6f1b24" />
          <rect x="78.2" y="37.6" width="23.6" height="8.2" rx="2" fill="none" stroke="rgba(229,193,104,0.38)" strokeWidth="0.45" />

          {/* Right sustain well */}
          <rect
            x="119"
            y="36.5"
            width="26"
            height="10.5"
            rx="2.6"
            fill="url(#pl-well-depth)"
            stroke={active ? '#e5bf5e' : '#584121'}
            strokeWidth={active ? '0.95' : '0.65'}
          />
          <rect
            x="122.5"
            y="37.2"
            width="19"
            height="2.2"
            rx="0.9"
            fill={active ? '#9f2633' : '#6f1b24'}
          />
          <rect
            x="120.2"
            y="37.6"
            width="23.6"
            height="8.2"
            rx="2"
            fill="none"
            stroke={active ? 'rgba(255,224,132,0.82)' : 'rgba(229,193,104,0.44)'}
            strokeWidth={active ? '0.7' : '0.45'}
          />

          {/* Individual floor contact shadows beneath each pedal spoon tip */}
          <ellipse cx="48" cy="64.5" rx="14.5" ry="3.4" fill="url(#pl-floor-shadow)" opacity="0.72" />
          <ellipse cx="90" cy="64.5" rx="14.5" ry="3.4" fill="url(#pl-floor-shadow)" opacity="0.72" />
          <ellipse
            cx="132"
            cy={active ? 67.2 : 64.5}
            rx={active ? 16 : 14.5}
            ry={active ? 2.5 : 3.4}
            fill="url(#pl-floor-shadow)"
            opacity={active ? 0.96 : 0.72}
            className="pedal-contact-shadow"
          />
          <ellipse
            cx="132"
            cy="65.5"
            rx="24"
            ry="7.5"
            fill="url(#pl-brass-bounce)"
            className={`pedal-floor-bounce ${active ? 'active' : ''}`}
          />

          {/* Minimal bilingual labels directly beneath pedals */}
          <g
            fontFamily="var(--font-sans)"
            textAnchor="middle"
          >
            <text x="48" y="76" fontSize="7.4" fontWeight="500" letterSpacing="0.06em" fill="rgba(182, 189, 202, 0.62)">
              {t.pedalWidget.unaCordaTop}
            </text>
            <text x="48" y="83.6" fontSize="5.1" fontWeight="500" letterSpacing="0.03em" fill="rgba(160, 168, 184, 0.52)">
              {t.pedalWidget.unaCordaSub}
            </text>

            <text x="90" y="76" fontSize="7.4" fontWeight="500" letterSpacing="0.06em" fill="rgba(182, 189, 202, 0.62)">
              {t.pedalWidget.sostenutoTop}
            </text>
            <text x="90" y="83.6" fontSize="5.1" fontWeight="500" letterSpacing="0.03em" fill="rgba(160, 168, 184, 0.52)">
              {t.pedalWidget.sostenutoSub}
            </text>

            <text
              x="132"
              y="76"
              fontSize="7.4"
              letterSpacing="0.06em"
              fill={active ? 'rgba(253, 224, 132, 0.98)' : 'rgba(218, 202, 158, 0.82)'}
              fontWeight={active ? '700' : '500'}
            >
              {t.pedalWidget.sustainTop}
            </text>
            <text
              x="132"
              y="83.6"
              fontSize="5.1"
              letterSpacing="0.03em"
              fill={active ? 'rgba(253, 224, 132, 0.86)' : 'rgba(202, 186, 142, 0.64)'}
              fontWeight={active ? '600' : '500'}
            >
              {t.pedalWidget.sustainSub}
            </text>
          </g>
        </svg>

        {/* Layer 2: 3D-perspective solid-brass spoon-tipped pedal levers */}
        {/* Left — Una Corda (柔音) */}
        <div className="pedal-lever-slot pedal-slot-left" aria-hidden="true">
          <svg className="pedal-lever-svg" viewBox="0 0 38 34" fill="none">
            <defs>
              <linearGradient id="pl-l-arm" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#5e4312" />
                <stop offset="30%" stopColor="#e8c86e" />
                <stop offset="56%" stopColor="#fff3c6" />
                <stop offset="82%" stopColor="#a77d24" />
                <stop offset="100%" stopColor="#4f380f" />
              </linearGradient>
              <linearGradient id="pl-l-spoon" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#a47c27" />
                <stop offset="28%" stopColor="#f2d783" />
                <stop offset="48%" stopColor="#fff6d3" />
                <stop offset="72%" stopColor="#c59732" />
                <stop offset="100%" stopColor="#654915" />
              </linearGradient>
            </defs>
            {/* Brass thickness edge */}
            <path
              d="M14.2 3 L23.8 3 L24.6 15.5 L28.2 23.4 Q28.8 29.2 19 29.6 Q9.2 29.2 9.8 23.4 L13.4 15.5 Z"
              fill="#5d4212"
            />
            {/* Main top curved arm & spoon paddle */}
            <path
              d="M14.5 1.5 L23.5 1.5 L24.2 13.6 L27.9 21.2 Q28.6 26.8 19 27.1 Q9.4 26.8 10.1 21.2 L13.8 13.6 Z"
              fill="url(#pl-l-spoon)"
              stroke="#6a4d17"
              strokeWidth="0.55"
            />
            {/* Brushed vertical highlight ridge along neck */}
            <rect x="16.4" y="1.8" width="5.2" height="12.2" rx="1" fill="url(#pl-l-arm)" opacity="0.72" />
            {/* Specular spoon lip */}
            <path
              d="M12.2 21.4 Q19 24.4 25.8 21.4"
              stroke="#fffbe8"
              strokeWidth="0.95"
              strokeLinecap="round"
              opacity="0.76"
            />
            <ellipse cx="19" cy="23.2" rx="6.2" ry="2.2" fill="#fff1bd" opacity="0.24" />
          </svg>
        </div>

        {/* Center — Sostenuto (持音) */}
        <div className="pedal-lever-slot pedal-slot-center" aria-hidden="true">
          <svg className="pedal-lever-svg" viewBox="0 0 38 34" fill="none">
            <defs>
              <linearGradient id="pl-c-arm" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#5e4312" />
                <stop offset="30%" stopColor="#e8c86e" />
                <stop offset="56%" stopColor="#fff3c6" />
                <stop offset="82%" stopColor="#a77d24" />
                <stop offset="100%" stopColor="#4f380f" />
              </linearGradient>
              <linearGradient id="pl-c-spoon" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#a47c27" />
                <stop offset="28%" stopColor="#f2d783" />
                <stop offset="48%" stopColor="#fff6d3" />
                <stop offset="72%" stopColor="#c59732" />
                <stop offset="100%" stopColor="#654915" />
              </linearGradient>
            </defs>
            <path
              d="M14.2 3 L23.8 3 L24.6 15.5 L28.2 23.4 Q28.8 29.2 19 29.6 Q9.2 29.2 9.8 23.4 L13.4 15.5 Z"
              fill="#5d4212"
            />
            <path
              d="M14.5 1.5 L23.5 1.5 L24.2 13.6 L27.9 21.2 Q28.6 26.8 19 27.1 Q9.4 26.8 10.1 21.2 L13.8 13.6 Z"
              fill="url(#pl-c-spoon)"
              stroke="#6a4d17"
              strokeWidth="0.55"
            />
            <rect x="16.4" y="1.8" width="5.2" height="12.2" rx="1" fill="url(#pl-c-arm)" opacity="0.72" />
            <path
              d="M12.2 21.4 Q19 24.4 25.8 21.4"
              stroke="#fffbe8"
              strokeWidth="0.95"
              strokeLinecap="round"
              opacity="0.76"
            />
            <ellipse cx="19" cy="23.2" rx="6.2" ry="2.2" fill="#fff1bd" opacity="0.24" />
          </svg>
        </div>

        {/* Right — Interactive Sustain / Damper (延音) with CSS 3D rotateX depression */}
        <div
          className="pedal-lever-slot pedal-slot-right"
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerCancel={releaseManual}
          onPointerLeave={releaseManual}
          role="button"
          aria-pressed={active}
          aria-label={t.pedalWidget.sustainTitle}
          title={t.pedalWidget.sustainTitle}
          tabIndex={-1}
        >
          <div className={`pedal-lever-3d ${active ? 'depressed' : ''}`}>
            <svg className="pedal-lever-svg" viewBox="0 0 38 34" fill="none" aria-hidden="true">
              <defs>
                <linearGradient id="pl-r-arm" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#5e4312" />
                  <stop offset="30%" stopColor="#e8c86e" />
                  <stop offset="56%" stopColor="#fff3c6" />
                  <stop offset="82%" stopColor="#a77d24" />
                  <stop offset="100%" stopColor="#4f380f" />
                </linearGradient>
                <linearGradient id="pl-r-spoon" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#a47c27" />
                  <stop offset="28%" stopColor="#f2d783" />
                  <stop offset="48%" stopColor="#fff6d3" />
                  <stop offset="72%" stopColor="#c59732" />
                  <stop offset="100%" stopColor="#654915" />
                </linearGradient>
                <linearGradient id="pl-r-spoon-active" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#cf9b2a" />
                  <stop offset="26%" stopColor="#ffe794" />
                  <stop offset="48%" stopColor="#fffbe0" />
                  <stop offset="72%" stopColor="#e5b13e" />
                  <stop offset="100%" stopColor="#8f6416" />
                </linearGradient>
                <linearGradient id="pl-r-sheen" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
                  <stop offset="48%" stopColor="#fffbe6" stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                </linearGradient>
              </defs>
              {/* Brass thickness underside lip */}
              <path
                d="M14.2 3 L23.8 3 L24.6 15.5 L28.2 23.4 Q28.8 29.2 19 29.6 Q9.2 29.2 9.8 23.4 L13.4 15.5 Z"
                fill={active ? '#7b5414' : '#5d4212'}
              />
              {/* Main curved arm & spoon tip */}
              <path
                d="M14.5 1.5 L23.5 1.5 L24.2 13.6 L27.9 21.2 Q28.6 26.8 19 27.1 Q9.4 26.8 10.1 21.2 L13.8 13.6 Z"
                fill={active ? 'url(#pl-r-spoon-active)' : 'url(#pl-r-spoon)'}
                stroke={active ? '#f9df86' : '#6a4d17'}
                strokeWidth={active ? '0.8' : '0.55'}
              />
              {/* Brushed highlight ridge */}
              <rect x="16.4" y="1.8" width="5.2" height="12.2" rx="1" fill="url(#pl-r-arm)" opacity="0.78" />
              {/* Warm specular spoon rim highlight */}
              <path
                d="M12.0 21.2 Q19 24.5 26.0 21.2"
                stroke="#fffdf0"
                strokeWidth={active ? '1.35' : '0.95'}
                strokeLinecap="round"
                opacity={active ? '0.98' : '0.76'}
              />
              {/* Bright specular gleam patch on curved spoon tip */}
              <ellipse
                cx="19"
                cy="22.8"
                rx={active ? '7.2' : '6.2'}
                ry={active ? '2.8' : '2.2'}
                fill="url(#pl-r-sheen)"
                opacity={active ? '0.88' : '0.28'}
              />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
};

export const PedalLyreWidget = React.memo(PedalLyreWidgetInner);
