import i18n from '@trio/app/src/i18n'; // authFlow.js
import axios from 'axios';
import {API_BASE_URL} from '@env';
import EncryptedStorage from 'react-native-encrypted-storage';
import {Platform} from 'react-native';
import authApi from '@utils/api/authApi';
import useUserStore from '@stores/userStore';
import userMyApi from '@utils/api/userMyApi';
import {log, mask} from '@utils/logger';
import {reset} from '@utils/navigationService';
import {
  getProfile as kakaoGetProfile,
  login as kakaoLogin,
} from '@react-native-seoul/kakao-login';
import {signInWithGoogle} from '@utils/auth/googleSignIn';
import {syncFcmToken, getDeviceId} from '@utils/fcmService';
import notificationApi from '@utils/api/notificationApi';
import {WEB_SESSION_ACCESS_TOKEN} from '@utils/auth/webSession';
import {
  mergeSocialProfiles,
  normalizeSocialProfile,
} from '@utils/auth/socialProfile';
import {synchronizeLanguageForAuthenticatedAccount} from '@utils/languageSync';

const REFRESH_KEY = 'refresh-token';

// Shared by the main session and chat; no credentials are persisted here.
let sessionGeneration = 0;
let webRefreshPromise = null;
let nativeRefreshPromise = null;
let webLogoutPromise = null;
const sessionListeners = new Set();
export const getSessionGeneration = () => sessionGeneration;
export const subscribeSessionReset = listener => {
  sessionListeners.add(listener);
  return () => sessionListeners.delete(listener);
};
const resetSessionGeneration = () => {
  sessionGeneration += 1;
  sessionListeners.forEach(listener => listener());
};
useUserStore.subscribe((state, previous) => {
  if (
    (previous.accessToken && !state.accessToken) ||
    (previous.userRole && state.userRole !== previous.userRole) ||
    (previous.userProfile?.userId != null &&
      state.userProfile?.userId !== previous.userProfile.userId)
  ) {
    resetSessionGeneration();
  }
});
const webSessionRequest = path =>
  axios.post(
    `${(API_BASE_URL || '').replace(/\/$/, '')}/user/auth/${path}`,
    undefined,
    {
      withCredentials: true,
      timeout: 12000,
      headers: {'Cache-Control': 'no-store'},
    },
  );

const shouldContinueSocialSignUp = data =>
  data?.status === 'NEW_USER_SIGNUP_REQUIRED' ||
  data?.status === 'SOCIAL_ACCOUNT_NOT_LINKED' ||
  (data?.status == null && data?.isNewUser);

const getKakaoProfileFallback = async () => {
  try {
    const profile = await kakaoGetProfile();
    return normalizeSocialProfile(profile);
  } catch (error) {
    log.warn('카카오 프로필 조회 실패:', error?.message);
    return {};
  }
};

const clearAuthSession = async ({silent = false} = {}) => {
  try {
    await EncryptedStorage.removeItem(REFRESH_KEY);
  } catch (storageErr) {
    log.warn('🧹 remove refresh failed:', storageErr?.message);
  }

  useUserStore.getState().clearUser();

  if (!silent) {
    reset([{name: 'Login', params: {reason: 'refresh_failed'}}]);
  }
};

export const tryKakaoLoginNative = async userRole => {
  log.info('tryKakaoLoginNative: role=', userRole);
  try {
    // 1. 카카오 네이티브 SDK 실행 (앱 유무 파악 및 앱/웹 자동 전환)
    const kakaoToken = await kakaoLogin();
    log.info('카카오 SDK 로그인 성공, Access Token 획득');

    // 2. 획득한 accessToken을 백엔드로 전달
    const res = await authApi.loginKakao(kakaoToken.accessToken);
    const data = res.data || {};

    if (shouldContinueSocialSignUp(data)) {
      const backendProfile = normalizeSocialProfile(data);
      const sdkProfile = await getKakaoProfileFallback();

      return {
        success: true,
        isNewUser: true,
        provider: 'KAKAO',
        socialSignupToken: data.socialSignupToken,
        socialProfile: mergeSocialProfiles(backendProfile, sdkProfile),
        message: data.message,
      };
    }

    // 3. 기존 유저일 때만 백엔드에서 응답받은 우리 서비스의 토큰을 저장
    await storeLoginInfo(res, userRole);

    // 4. FCM 토큰 동기화 (Authorization 헤더가 설정된 상태로 등록)
    await syncFcmToken();

    return {
      success: true,
      isNewUser: false,
      provider: 'KAKAO',
    };
  } catch (err) {
    log.warn('❌ tryKakaoLoginNative failed:', err?.message);
    useUserStore.getState().clearUser();

    return {
      success: false,
      message: err?.message,
    };
  }
};

export const tryGoogleLoginNative = async userRole => {
  log.info('tryGoogleLoginNative: role=', userRole);
  try {
    const googleResult = await signInWithGoogle();

    if (googleResult?.cancelled) {
      return {
        success: false,
        cancelled: true,
        message: 'cancelled',
      };
    }

    const res = await authApi.loginGoogle(googleResult.idToken);
    const data = res.data || {};

    if (shouldContinueSocialSignUp(data)) {
      const backendProfile = normalizeSocialProfile(data);

      return {
        success: true,
        isNewUser: true,
        provider: 'GOOGLE',
        socialSignupToken: data.socialSignupToken,
        socialProfile: mergeSocialProfiles(
          backendProfile,
          googleResult.profile,
        ),
        message: data.message,
      };
    }

    await storeLoginInfo(res, userRole);
    await syncFcmToken();

    return {
      success: true,
      isNewUser: false,
      provider: 'GOOGLE',
    };
  } catch (err) {
    log.warn('❌ tryGoogleLoginNative failed:', err?.message);
    useUserStore.getState().clearUser();

    return {
      success: false,
      message: err?.message,
    };
  }
};

export const tryAutoLogin = async ({loadProfile = true} = {}) => {
  log.info('🚪 tryAutoLogin: start');
  try {
    if (Platform.OS === 'web') {
      const ok = await tryRefresh({silent: true});
      log.info('🚪 tryAutoLogin: web refresh result =', ok);
      if (ok && loadProfile) {
        await updateProfile(useUserStore.getState().userRole);
      }
      return ok;
    }

    const storedRefresh = await EncryptedStorage.getItem(REFRESH_KEY);
    log.info('🔐 has refreshToken?', !!storedRefresh);
    if (!storedRefresh) {
      return false;
    }

    const ok = await tryRefresh({silent: true});
    log.info('🚪 tryAutoLogin: refresh result =', ok);
    if (ok && loadProfile) {
      const {userRole} = useUserStore.getState();
      log.info('👤 tryAutoLogin: userRole =', userRole);
      if (userRole) {
        await updateProfile(userRole);
      }
    }
    return ok;
  } catch (err) {
    log.warn('❌ tryAutoLogin Error:', err?.message);
    return false;
  }
};

export const storeLoginTokens = async ({
  accessToken,
  refreshToken,
  userRole,
}) => {
  log.info(
    '✅ login success: accessToken=',
    mask(accessToken),
    'refreshToken=',
    mask(refreshToken),
    'role=',
    userRole,
  );

  const {setTokens, setUserRole} = useUserStore.getState();
  if (accessToken) {
    setTokens({accessToken});
  }
  if (userRole) {
    setUserRole(userRole);
  }

  if (refreshToken) {
    await EncryptedStorage.setItem(REFRESH_KEY, refreshToken);
    const check = await EncryptedStorage.getItem(REFRESH_KEY);
    log.info('🔐 saved refresh?', !!check);
  }

  if (accessToken) {
    await updateProfile(userRole);
  }
};

const storeLoginInfo = async (res, userRole) => {
  const {accessToken, refreshToken} = res.data || {};

  await storeLoginTokens({accessToken, refreshToken, userRole});
};

export const storeWebSessionInfo = async (
  data = {},
  fallbackRole = 'USER',
  {refresh = false} = {},
) => {
  if (!refresh) {
    resetSessionGeneration();
  }
  const {setTokens, setUserRole, setUserProfile} = useUserStore.getState();
  const role = data.role || fallbackRole || 'USER';
  const accessToken =
    data.accessToken || data.token || data.jwt || WEB_SESSION_ACCESS_TOKEN;

  setTokens({accessToken});
  setUserRole(role);
  setUserProfile?.({
    userId: data.userId ?? null,
    name: data.name ?? '',
    nickname: data.nickname ?? data.name ?? '',
    photoUrl: data.photoUrl ?? null,
    phone: data.phone ?? '',
    email: data.email ?? '',
    mbti: data.mbti ?? '',
    instagramId: data.instagramId ?? '',
    gender: data.gender ?? 'F',
    birthDate: data.birthDate ?? null,
    age: calculateAge(data.birthDate),
    userOriginType: data.userOriginType ?? null,
    nationalityCountryCode: data.nationalityCountryCode ?? null,
    preferredLanguage: data.preferredLanguage ?? null,
    emailVerified: data.emailVerified ?? false,
    phoneVerified: data.phoneVerified ?? false,
    passportVerified: data.passportVerified ?? false,
    identityVerificationType: data.identityVerificationType ?? null,
    globalUserStatus: data.globalUserStatus ?? null,
    paymentProfileStatus: data.paymentProfileStatus ?? null,
  });

  await updateProfile(role);
};

export const tryLogin = async (email, password, userRole) => {
  if (Platform.OS === 'web') {
    await webLogoutPromise;
    await webRefreshPromise?.catch(() => {});
    resetSessionGeneration();
  }
  log.info('🔓 tryLogin: role=', userRole);
  try {
    const res = await authApi.login(email, password, userRole);
    if (Platform.OS === 'web') {
      await storeWebSessionInfo(res.data, userRole);
      return res.data;
    }

    await storeLoginInfo(res, userRole);

    log.info('🔓 tryLogin: sync FCM token');
    await syncFcmToken();

    return res.data;
  } catch (err) {
    log.warn('❌ tryLogin failed:', err?.response?.status, err?.message);

    if (Platform.OS === 'ios') {
      try {
        await EncryptedStorage.removeItem(REFRESH_KEY);
      } catch (storageErr) {
        log.warn('🧹 iOS remove refresh failed:', storageErr?.message);
      }
    } else {
      await EncryptedStorage.removeItem(REFRESH_KEY);
    }
    const check = await EncryptedStorage.getItem(REFRESH_KEY);
    log.info('🧹 removed refresh?', !check);

    useUserStore.getState().clearUser();
    throw err;
  }
};

export const tryKakaoLogin = async (accessCode, userRole) => {
  log.info('🟨 tryKakaoLogin: role=', userRole);
  try {
    const res = await authApi.loginKakao(accessCode);
    const data = res.data || {};
    if (shouldContinueSocialSignUp(data)) {
      const backendProfile = normalizeSocialProfile(data);

      return {
        success: true,
        isNewUser: true,
        provider: 'KAKAO',
        socialSignupToken: data.socialSignupToken,
        socialProfile: backendProfile,
      };
    }
    await storeLoginInfo(res, userRole);
    return {success: true, isNewUser: false, provider: 'KAKAO'};
  } catch (err) {
    log.warn('❌ tryKakaoLogin failed:', err?.message);
    useUserStore.getState().clearUser();
    await EncryptedStorage.removeItem(REFRESH_KEY);
    const check = await EncryptedStorage.getItem(REFRESH_KEY);
    log.info('🧹 removed refresh?', !check);

    return {success: false};
  }
};

export const tryRefresh = ({silent = false} = {}) => {
  if (Platform.OS !== 'web') {
    if (nativeRefreshPromise) {
      return nativeRefreshPromise;
    }
    const pending = refreshNative({silent});
    nativeRefreshPromise = pending;
    pending
      .finally(() => {
        if (nativeRefreshPromise === pending) {
          nativeRefreshPromise = null;
        }
      })
      .catch(() => {});
    return pending;
  }
  if (webLogoutPromise) {
    return Promise.resolve(false);
  }
  if (webRefreshPromise) {
    return webRefreshPromise;
  }
  const generation = sessionGeneration;
  const pending = (async () => {
    try {
      const res = await webSessionRequest('refresh');
      if (generation !== sessionGeneration) {
        return false;
      }
      // Keep this promise limited to the cookie rotation. Profile requests may
      // themselves need refresh and must not wait on their own promise.
      const {setTokens, setUserRole} = useUserStore.getState();
      setTokens({accessToken: WEB_SESSION_ACCESS_TOKEN});
      setUserRole(res.data?.role || 'USER');
      return true;
    } catch (error) {
      if (generation !== sessionGeneration) {
        return false;
      }
      if (error.response?.status === 401) {
        await clearAuthSession({silent});
        return false;
      }
      // A network/server failure does not establish that login has expired.
      const unavailable = new Error('SESSION_REFRESH_UNAVAILABLE');
      if (error.response) {
        unavailable.response = {status: error.response.status};
      }
      throw unavailable;
    }
  })();
  webRefreshPromise = pending;
  pending
    .finally(() => {
      if (webRefreshPromise === pending) {
        webRefreshPromise = null;
      }
    })
    .catch(() => {});
  return pending;
};

const refreshNative = async ({silent = false} = {}) => {
  log.info('🔄 tryRefresh: start');
  const generation = sessionGeneration;
  let storedRefresh = null;
  try {
    storedRefresh = await EncryptedStorage.getItem(REFRESH_KEY);
    if (!storedRefresh) {
      log.warn('🔄 tryRefresh: no refresh token');
      await clearAuthSession({silent});
      return false;
    }
    const res = await authApi.refreshToken(storedRefresh);

    const accessToken = res.data.accessToken;
    const refreshTokenUpdated = res.data.refreshToken;

    if (typeof accessToken !== 'string' || !accessToken.trim()) {
      log.warn('🔄 tryRefresh: missing access token in response');
      return false;
    }

    const currentRefresh = await EncryptedStorage.getItem(REFRESH_KEY);
    if (
      generation !== sessionGeneration ||
      currentRefresh !== storedRefresh
    ) {
      log.info('🔄 tryRefresh: session changed while refreshing');
      return false;
    }

    if (refreshTokenUpdated) {
      await EncryptedStorage.setItem(REFRESH_KEY, refreshTokenUpdated);
      log.info('🔄 tryRefresh: refreshToken rotated');
    }
    useUserStore.getState().setTokens({accessToken});
    log.info('🔄 tryRefresh: new accessToken=', mask(accessToken));
    return true;
  } catch (error) {
    log.warn('❌ tryRefresh failed:', error?.response?.status, error?.message);
    if (error?.response?.status === 401) {
      const currentRefresh = await EncryptedStorage.getItem(REFRESH_KEY);
      if (
        generation === sessionGeneration &&
        currentRefresh === storedRefresh
      ) {
        await clearAuthSession({silent});
      } else {
        log.info('🔄 tryRefresh: ignored stale 401 for replaced session');
      }
    }
    return false;
  }
};

export const tryLogout = async () => {
  if (Platform.OS === 'web') {
    if (webLogoutPromise) {
      return webLogoutPromise;
    }
    resetSessionGeneration();
    const refresh = webRefreshPromise;
    useUserStore.getState().clearUser();
    const pending = (async () => {
      // Wait for the last Set-Cookie before revoking the server session.
      await refresh?.catch(() => {});
      try {
        try {
          await webSessionRequest('logout');
        } catch (error) {
          if (error.response?.status !== 401) {
            throw error;
          }
          await webSessionRequest('refresh');
          await webSessionRequest('logout');
        }
      } catch {
        throw new Error('SESSION_LOGOUT_UNAVAILABLE');
      } finally {
        useUserStore.getState().clearUser();
      }
    })();
    webLogoutPromise = pending;
    try {
      return await pending;
    } finally {
      if (webLogoutPromise === pending) {
        webLogoutPromise = null;
      }
    }
  }
  log.info('🚪 tryLogout');
  try {
    try {
      const deviceId = await getDeviceId();
      await notificationApi.logoutToken(deviceId);
    } catch (e) {
      log.warn('FCM 토큰 로그아웃 실패:', e?.message);
    }
    const storedRefresh = await EncryptedStorage.getItem(REFRESH_KEY);
    await authApi.logout(storedRefresh);
    await EncryptedStorage.removeItem(REFRESH_KEY);
    const check = await EncryptedStorage.getItem(REFRESH_KEY);
    log.info('🧹 removed refresh?', !check);
  } catch (err) {
    log.warn('EncryptedStorage 삭제 실패:', err?.message);
  } finally {
    useUserStore.getState().clearUser();
  }
};

export const refreshUserProfile = async role => updateProfile(role);

const updateProfile = async role => {
  const generation = sessionGeneration;
  log.info('👤 updateProfile: role=', role);
  const {setUserProfile} = useUserStore.getState();

  try {
    if (role === 'USER') {
      const res = await userMyApi.getMyProfile();
      if (generation !== sessionGeneration) {
        return;
      }
      const {
        userId,
        name,
        nickname,
        photoUrl,
        phone,
        email,
        mbti,
        instagramId,
        gender,
        birthDate,
        userOriginType,
        nationalityCountryCode,
        preferredLanguage,
        emailVerified,
        phoneVerified,
        passportVerified,
        identityVerificationType,
        globalUserStatus,
        paymentProfileStatus,
      } = res.data;

      setUserProfile({
        userId: userId ?? null,
        name: name ?? '',
        nickname: nickname ?? '',
        photoUrl:
          photoUrl && photoUrl !== i18n.t('common.pleaseAddAPhoto')
            ? photoUrl
            : null,
        phone: phone ?? '',
        email: email ?? '',
        mbti: mbti ?? '',
        instagramId: instagramId ?? '',
        gender: gender ?? 'F',
        birthDate: birthDate ?? null,
        age: calculateAge(birthDate),
        userOriginType: userOriginType ?? null,
        nationalityCountryCode: nationalityCountryCode ?? null,
        preferredLanguage: preferredLanguage ?? null,
        emailVerified: emailVerified ?? false,
        phoneVerified: phoneVerified ?? false,
        passportVerified: passportVerified ?? false,
        identityVerificationType: identityVerificationType ?? null,
        globalUserStatus: globalUserStatus ?? null,
        paymentProfileStatus: paymentProfileStatus ?? null,
      });
      await synchronizeLanguageForAuthenticatedAccount();
      log.info('👤 USER profile loaded');
    }
  } catch (error) {
    log.warn(`👤 ${role} profile fetch failed:`, error?.message);
  }
};

export function calculateAge(birthDateString) {
  if (!birthDateString) {
    return '00';
  }
  const today = new Date();
  const birthDate = new Date(birthDateString);
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (
    monthDiff < 0 ||
    (monthDiff === 0 && today.getDate() < birthDate.getDate())
  ) {
    age--;
  }
  return age;
}
