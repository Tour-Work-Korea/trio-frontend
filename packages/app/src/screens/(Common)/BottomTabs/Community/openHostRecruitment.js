import {Linking, Platform} from 'react-native';

const HOST_APP_URL = 'ddakjihost://';
const HOST_WEB_URL = 'https://host.ddakji.kr';
const WEB_FALLBACK_DELAY_MS = 1400;

const openHostRecruitmentFromWeb = () => {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  const userAgent = window.navigator?.userAgent ?? '';
  const isMobile =
    /Android|iPhone|iPad|iPod/i.test(userAgent) ||
    (/Macintosh/i.test(userAgent) && window.navigator?.maxTouchPoints > 1);

  if (!isMobile) {
    window.location.href = HOST_WEB_URL;
    return;
  }

  let appOpened = false;
  let fallbackTimer;
  const cleanup = () => {
    window.clearTimeout(fallbackTimer);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    window.removeEventListener('pagehide', handleAppOpened);
    window.removeEventListener('blur', pauseFallback);
    window.removeEventListener('focus', scheduleFallback);
  };
  const handleAppOpened = () => {
    appOpened = true;
    cleanup();
  };
  const handleVisibilityChange = () => {
    if (document.visibilityState === 'hidden') {
      handleAppOpened();
    }
  };
  const pauseFallback = () => window.clearTimeout(fallbackTimer);
  const scheduleFallback = () => {
    pauseFallback();
    if (appOpened) {
      return;
    }
    fallbackTimer = window.setTimeout(() => {
      cleanup();
      if (!appOpened && document.visibilityState !== 'hidden') {
        window.location.href = HOST_WEB_URL;
      }
    }, WEB_FALLBACK_DELAY_MS);
  };

  document.addEventListener('visibilitychange', handleVisibilityChange);
  window.addEventListener('pagehide', handleAppOpened);
  window.addEventListener('blur', pauseFallback);
  window.addEventListener('focus', scheduleFallback);
  scheduleFallback();
  window.location.href = HOST_APP_URL;
};

export const openHostRecruitment = async () => {
  if (Platform.OS === 'web') {
    openHostRecruitmentFromWeb();
    return;
  }

  try {
    // iOS can open a registered URL scheme without a query allowlist entry.
    if (Platform.OS === 'ios' || (await Linking.canOpenURL(HOST_APP_URL))) {
      await Linking.openURL(HOST_APP_URL);
      return;
    }
  } catch {
    // Use the host website if the app cannot be opened.
  }

  await Linking.openURL(HOST_WEB_URL);
};
