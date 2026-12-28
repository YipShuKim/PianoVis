export const IOS_APP_STORE_URL = 'https://apps.apple.com/app/id6851771082';
export const PIANO_DB_PATH = '/data.pianodb';
export const PIANO_DB_PUBLIC_URL = 'https://piano.ypw.io/data.pianodb';
export const IOS_PROMO_DISMISS_KEY = 'pianovis_ios_promo_dismissed_v1';

export interface NavigatorLike {
  userAgent?: string;
  platform?: string;
  maxTouchPoints?: number;
}

export function isIosDevice(nav?: NavigatorLike | null): boolean {
  const target =
    nav !== undefined
      ? nav
      : typeof navigator !== 'undefined'
        ? navigator
        : null;
  if (!target) return false;
  const ua = typeof target.userAgent === 'string' ? target.userAgent : '';
  const platform = typeof target.platform === 'string' ? target.platform : '';
  const maxTouchPoints =
    typeof target.maxTouchPoints === 'number' ? target.maxTouchPoints : 0;

  if (/Windows Phone|IEMobile/i.test(ua)) return false;
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  if ((/Macintosh/i.test(ua) || platform === 'MacIntel') && maxTouchPoints > 1) {
    return true;
  }
  return false;
}

export function isIosPromoForcedByQuery(search?: string): boolean {
  const raw =
    search !== undefined
      ? search
      : typeof window !== 'undefined'
        ? window.location.search
        : '';
  if (!raw) return false;
  try {
    const params = new URLSearchParams(raw);
    return params.get('ios-promo') === '1';
  } catch {
    return false;
  }
}

export function readIosPromoDismissed(
  storage?: Pick<Storage, 'getItem'> | null,
): boolean {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? (() => {
            try {
              return window.localStorage;
            } catch {
              return null;
            }
          })()
        : null;
  if (!target) return false;
  try {
    return target.getItem(IOS_PROMO_DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveIosPromoDismissed(
  storage?: Pick<Storage, 'setItem'> | null,
): void {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? (() => {
            try {
              return window.localStorage;
            } catch {
              return null;
            }
          })()
        : null;
  if (!target) return;
  try {
    target.setItem(IOS_PROMO_DISMISS_KEY, '1');
  } catch {
    // Ignore storage quota or private-browsing failures.
  }
}

export function shouldShowIosAppPromo(opts?: {
  navigator?: NavigatorLike | null;
  search?: string;
  dismissed?: boolean;
}): boolean {
  if (isIosPromoForcedByQuery(opts?.search)) return true;
  if (opts?.dismissed) return false;
  return isIosDevice(opts?.navigator);
}
