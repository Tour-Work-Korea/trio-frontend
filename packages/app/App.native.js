import React, {useEffect, useRef, useState} from 'react';
import {
  AppState,
  InteractionManager,
  LogBox,
  Platform,
  StatusBar,
  StyleSheet,
  View,
} from 'react-native';
import RootNavigation from '@navigations/RootNavigation';
import Toast from 'react-native-toast-message';
import BasicToast from '@components/toasts/BasicToast';
import ErrorToast from '@components/toasts/ErrorToast';
import InAppNotificationBanner from '@components/InAppNotificationBanner';
import DeeplinkHandler from '@utils/deeplinkHandler';
import {COLORS} from '@constants/colors';
import {refreshUserProfile, tryAutoLogin} from '@utils/auth/login';
import LottieView from 'lottie-react-native';
import messaging from '@react-native-firebase/messaging';
import {syncFcmToken, setupTokenRefreshListener} from '@utils/fcmService';
import {
  openNotificationTarget,
  publishForegroundNotification,
} from '@utils/notifications';
import crashlytics from '@react-native-firebase/crashlytics';
import {
  SafeAreaProvider,
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import GlobalAlertModal from '@components/modals/GlobalAlertModal';
import AlertModal from '@components/modals/AlertModal';
import {AdaptiveModalProvider} from '@components/modals/AdaptiveModal';
import LogoOrange from '@assets/images/meet_reservation_success.svg';
import useUserStore from '@stores/userStore';
import authApi from '@utils/api/authApi';
import {checkForceUpdate, openAppStoreForUpdate} from '@utils/appUpdate';
import {API_BASE_URL} from '@env';
import mobileAds from 'react-native-google-mobile-ads';
import {I18nextProvider, useTranslation} from 'react-i18next';
import i18n from './src/i18n';
import useLocaleStore, {initializeLocale} from './src/stores/localeStore';
import ReviewPromptGate from '@components/ReviewPromptGate';

const toastConfig = {
  success: props => <BasicToast {...props} />,
  error: props => <ErrorToast {...props} />,
};

if (__DEV__) {
  LogBox.ignoreLogs([
    'This method is deprecated (as well as all React Native Firebase namespaced API)',
  ]);
}

function SplashOverlay({onFinish}) {
  return (
    <View style={styles.splashOverlay}>
      <LottieView
        source={require('@assets/lottie/splash.json')}
        style={styles.splashAnimation}
        resizeMode="cover"
        autoPlay
        loop={false}
        onAnimationFinish={onFinish}
      />
    </View>
  );
}

const recordStartupError = (label, error) => {
  if (__DEV__) {
    console.warn(`${label} failed:`, error?.message || error);
  }

  try {
    const crashlyticsError =
      error instanceof Error
        ? error
        : new Error(`${label} failed: ${String(error?.message || error)}`);

    crashlytics().recordError(crashlyticsError);
  } catch (recordError) {
    if (__DEV__) {
      console.warn('record startup error failed:', recordError?.message);
    }
  }
};

function AppContent() {
  const {t} = useTranslation();
  const [appLoaded, setAppLoaded] = useState(false);
  const [appState, setAppState] = useState(AppState.currentState);
  const [forceUpdateState, setForceUpdateState] = useState({
    visible: false,
    minVersion: '',
  });
  const didInitialForceUpdateCheck = useRef(false);
  const navigationReady = useRef(null);
  if (!navigationReady.current) {
    let resolve;
    const promise = new Promise(onReady => {
      resolve = onReady;
    });
    navigationReady.current = {promise, resolve};
  }
  const insets = useSafeAreaInsets();
  const accessToken = useUserStore(state => state.accessToken);
  const userRole = useUserStore(state => state.userRole);

  useEffect(() => {
    console.log('API_BASE_URL (runtime):', API_BASE_URL);

    const syncForceUpdateState = async () => {
      const result = await checkForceUpdate();

      setForceUpdateState({
        visible: result.shouldUpdate,
        minVersion: result.minVersion,
      });

      return result;
    };

    const handleNotificationTap = async remoteMessage => {
      await bootstrapped;
      await navigationReady.current.promise;
      await openNotificationTarget(remoteMessage.data || {});
    };

    let unsubscribeTokenRefresh;

    const bootstrap = async () => {
      try {
        const forceUpdateResult = await syncForceUpdateState();
        didInitialForceUpdateCheck.current = true;

        if (forceUpdateResult.shouldUpdate) {
          return;
        }

        await tryAutoLogin({loadProfile: false});
      } finally {
        setAppLoaded(true);
      }
    };

    const bootstrapped = bootstrap().catch(error => {
      recordStartupError('app bootstrap', error);
    });

    try {
      crashlytics().log('App mounted - Crashlytics initialized');
    } catch (error) {
      recordStartupError('crashlytics log', error);
    }

    const unsubscribeFCM = messaging().onMessage(async remoteMessage => {
      console.log('Foreground FCM message:', remoteMessage);
      publishForegroundNotification(remoteMessage);
    });

    const unsubscribeOnNotificationOpenedApp =
      messaging().onNotificationOpenedApp(remoteMessage => {
        console.log('Background FCM message tap:', remoteMessage);
        handleNotificationTap(remoteMessage).catch(error => {
          recordStartupError('background notification tap', error);
        });
      });

    messaging()
      .getInitialNotification()
      .then(async remoteMessage => {
        if (remoteMessage) {
          console.log('Killed FCM message tap:', remoteMessage);
          await handleNotificationTap(remoteMessage);
        }
      })
      .catch(error => {
        recordStartupError('initial notification', error);
      });

    return () => {
      unsubscribeFCM();
      unsubscribeOnNotificationOpenedApp();
      unsubscribeTokenRefresh?.();
    };
  }, []);

  useEffect(() => {
    if (!appLoaded || forceUpdateState.visible) {
      return undefined;
    }

    let cancelled = false;
    let tokenRefreshUnsubscribe;
    const interactionHandle = InteractionManager.runAfterInteractions(() => {
      const runDeferredStartupTasks = async () => {
        try {
          await mobileAds().initialize();
        } catch (error) {
          recordStartupError('mobile ads initialize', error);
        }

        if (cancelled) {
          return;
        }

        if (!accessToken) {
          return;
        }

        if (userRole) {
          await refreshUserProfile(userRole);
        }

        if (cancelled) {
          return;
        }

        await syncFcmToken();
        tokenRefreshUnsubscribe = setupTokenRefreshListener();
      };

      runDeferredStartupTasks().catch(error => {
        recordStartupError('deferred startup tasks', error);
      });
    });

    return () => {
      cancelled = true;
      interactionHandle.cancel?.();
      tokenRefreshUnsubscribe?.();
    };
  }, [accessToken, appLoaded, forceUpdateState.visible, userRole]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextAppState => {
      setAppState(nextAppState);
    });

    return () => {
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (appState !== 'active' || !accessToken) {
      return undefined;
    }

    let cancelled = false;

    const sendHeartbeat = async () => {
      try {
        await authApi.heartbeat();
      } catch (error) {
        if (__DEV__ && !cancelled) {
          console.warn('heartbeat request failed:', error?.message);
        }
      }
    };

    sendHeartbeat();
    const intervalId = setInterval(sendHeartbeat, 60 * 1000);

    return () => {
      cancelled = true;
      clearInterval(intervalId);
    };
  }, [appState, accessToken]);

  useEffect(() => {
    if (appState !== 'active' || !appLoaded) {
      return undefined;
    }

    if (didInitialForceUpdateCheck.current) {
      didInitialForceUpdateCheck.current = false;
      return undefined;
    }

    let cancelled = false;

    const refreshForceUpdateState = async () => {
      const result = await checkForceUpdate();

      if (!cancelled) {
        setForceUpdateState({
          visible: result.shouldUpdate,
          minVersion: result.minVersion,
        });
      }
    };

    refreshForceUpdateState();

    return () => {
      cancelled = true;
    };
  }, [appState, appLoaded]);

  return (
    <>
      <View
        style={[
          styles.container,
          Platform.OS === 'android' && {paddingBottom: insets.bottom},
        ]}>
        <StatusBar
          translucent={false}
          backgroundColor={COLORS.grayscale_100}
          barStyle="dark-content"
        />

        <RootNavigation onReady={navigationReady.current.resolve} />
        <DeeplinkHandler enabled={appLoaded && !forceUpdateState.visible} />
      </View>

      {!appLoaded && (
        <SplashOverlay
          onFinish={() => {
            /* 부팅 로직 끝날 때 숨김 */
          }}
        />
      )}
      <InAppNotificationBanner />
      <Toast config={toastConfig} />

      <GlobalAlertModal />
      {appLoaded && !forceUpdateState.visible ? <ReviewPromptGate /> : null}
      <AlertModal
        visible={forceUpdateState.visible}
        title={t('app.updateAvailable')}
        message={t('app.updateRequired', {
          version: forceUpdateState.minVersion,
        })}
        buttonText={t('app.updateNow')}
        onPress={openAppStoreForUpdate}
        onRequestClose={() => {}}
        iconElement={<LogoOrange width={180} height={150} />}
      />
    </>
  );
}

export default function App() {
  const localeInitialized = useLocaleStore(state => state.isInitialized);

  useEffect(() => {
    initializeLocale().catch(error => {
      recordStartupError('locale initialization', error);
    });
  }, []);

  return (
    <I18nextProvider i18n={i18n}>
      <SafeAreaProvider>
        <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
          {localeInitialized ? (
            <AdaptiveModalProvider>
              <AppContent />
            </AdaptiveModalProvider>
          ) : (
            <SplashOverlay onFinish={() => {}} />
          )}
        </SafeAreaView>
      </SafeAreaProvider>
    </I18nextProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.grayscale_100,
  },
  splashOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.white,
  },
  splashAnimation: {
    width: '100%',
    height: '100%',
  },
});
