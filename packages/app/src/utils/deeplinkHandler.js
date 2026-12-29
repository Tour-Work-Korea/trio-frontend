import {useTranslation} from 'react-i18next';
import {useCallback, useEffect, useRef} from 'react';
import {Linking} from 'react-native';
import {navigate, reset, navigationRef} from './navigationService';
import useUserStore from '@stores/userStore';
import {openNotificationTarget} from './notifications';
import {companionLinkTarget} from '../features/companion/notificationRouting';
import {showErrorModal} from '@utils/loginModalHub';
import {parsePartyChatInvitationLink} from '../features/partyChat/invitationLink';
import {parseInvitationLink} from '../features/companion/invitationLink';

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

const waitForNavigationReady = async () => {
  let tries = 0;

  while (!navigationRef.isReady() && tries < 100) {
    await wait(30);
    tries += 1;
  }

  return navigationRef.isReady();
};

const shouldRequireLogin = parts => parts[0] === 'reservation';

const getQueryParam = (searchParams, keys) => {
  for (const key of keys) {
    const value = searchParams[key];
    if (value) {
      return value;
    }
  }

  return null;
};

const parseQueryParams = query => {
  return query.split('&').reduce((params, pair) => {
    if (!pair) {
      return params;
    }

    const [rawKey, ...rawValueParts] = pair.split('=');
    const key = decodeURIComponent(rawKey.replace(/\+/g, ' '));
    const value = decodeURIComponent(
      rawValueParts.join('=').replace(/\+/g, ' '),
    );

    if (key) {
      params[key] = value;
    }

    return params;
  }, {});
};

const parseDeeplink = url => {
  const normalized = String(url || '').trim();
  // Only claim public detail URLs from the associated production domain.
  // Keep custom-scheme reservation and notification links unchanged.
  if (/^https?:\/\//i.test(normalized)) {
    const match = normalized.match(
      /^https:\/\/ddakji\.kr\/(guesthouses|contents)\/([0-9]+)\/?(?:[?#].*)?$/i,
    );
    return {
      parts: match
        ? [match[1].toLowerCase() === 'guesthouses' ? 'guesthouse' : 'party', match[2]]
        : [],
      searchParams: {},
    };
  }
  const withoutScheme = normalized.replace(/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//, '');
  const [pathPart = '', queryPart = ''] = withoutScheme.split('?');
  const rawPath = pathPart.replace(/^\/+|\/+$/g, '');
  const parts = rawPath ? rawPath.split('/').filter(Boolean) : [];
  const searchParams = parseQueryParams(queryPart);

  return {
    parts,
    searchParams,
  };
};

const resetToGuesthouseReservationFlow = reservationId => {
  reset([
    {
      name: 'MainTabs',
      params: {
        screen: '마이',
        params: {screen: 'UserMyPage'},
      },
    },
    {name: 'UserReservationCheck'},
    {
      name: 'GuesthousePaymentReceipt',
      params: {reservationId, isFromDeeplink: true},
    },
  ]);
};

const resetToPartyReservationFlow = reservationId => {
  reset([
    {
      name: 'MainTabs',
      params: {
        screen: '마이',
        params: {screen: 'UserMyPage'},
      },
    },
    {name: 'UserMeetReservationCheck'},
    {
      name: 'MeetPaymentReceipt',
      params: {reservationId, isFromDeeplink: true},
    },
  ]);
};

const resetToEventThenDetail = (name, params) => {
  reset([
    {
      name: 'MainTabs',
      params: {
        screen: '콘텐츠',
        params: {screen: 'MeetMain'},
      },
    },
    {
      name,
      params: {
        ...params,
        isFromDeeplink: true,
      },
    },
  ]);
};

const resetToHomeThenDetail = (name, params) => {
  reset([
    {
      name: 'MainTabs',
      params: {
        screen: '홈',
        params: {screen: 'HomeMain'},
      },
    },
    {
      name,
      params: {
        ...params,
        isFromDeeplink: true,
      },
    },
  ]);
};

const DeeplinkHandler = ({enabled = true}) => {
  const {t} = useTranslation();
  const promptingRef = useRef(false); // 중복 알림/네비게이션 가드

  const promptLogin = useCallback(
    (message = t('common.pleaseLogInToUseTheService')) => {
      if (promptingRef.current) {
        return;
      }

      promptingRef.current = true;
      showErrorModal({
        title: t('common.loginRequired'),
        message,
        buttonText: t('common.confirm'),
        buttonText2: t('common.cancel'),
        onPress: () => {
          navigate('Login');
          promptingRef.current = false;
        },
        onPress2: () => {
          promptingRef.current = false;
        },
      });
    },
    [t],
  );

  const handleUrl = useCallback(
    async url => {
      if (/^(?:https:\/\/[^/]+\/|ddakji:\/\/)contents\/chat\/invite\//i.test(url)) {
        const invitation = parsePartyChatInvitationLink(url);
        if (invitation && (await waitForNavigationReady())) {
          navigate('PartyChatInvitation', invitation);
        }
        return;
      }
      if (/^(?:https:\/\/[^/]+\/|ddakji:\/\/)companion\/invite\//i.test(url)) {
        const params = parseInvitationLink(url) ||
          parseInvitationLink(
            url.replace(/^ddakji:\/\//i, '/').replace('?token=', '#token='),
          );
        if (params && (await waitForNavigationReady())) {
          navigate('CompanionInvitation', params);
        }
        return;
      }
      console.log('딥링크 URL 받음:', url);

      try {
        const navReady = await waitForNavigationReady();
        if (!navReady) {
          console.warn('네비게이션 준비 전이라 딥링크 이동을 건너뜀', url);
          return;
        }

        const companionTarget = companionLinkTarget(url);
        if (companionTarget) {
          await openNotificationTarget({...companionTarget, deeplink: url});
          return;
        }
        const {parts, searchParams} = parseDeeplink(url);
        const currentUser = useUserStore.getState();

        // 경로별 로그인 필요 여부 분리
        if (
          shouldRequireLogin(parts) &&
          (!currentUser.accessToken || currentUser.userRole !== 'USER')
        ) {
          const message = !currentUser.accessToken
            ? t('common.pleaseLogInToUseTheService')
            : t('common.pleaseLogInWithYourUserAccountAndUseIt');

          promptLogin(message);
          return;
        }

        // 게하 디테일 화면 (로그인 불필요)
        if (parts[0] === 'guesthouse' && parts[1]) {
          const guesthouseId = parts[1];
          const today = new Date();
          const tomorrow = new Date(today);
          tomorrow.setDate(today.getDate() + 1);

          const formatDate = date => {
            const year = date.getFullYear();
            const month = String(date.getMonth() + 1).padStart(2, '0');
            const day = String(date.getDate()).padStart(2, '0');
            return `${year}-${month}-${day}`;
          };

          const checkIn = formatDate(today);
          const checkOut = formatDate(tomorrow);
          const guestCount = 1;

          navigate('GuesthouseDetail', {
            id: guesthouseId,
            checkIn,
            checkOut,
            guestCount,
            isFromDeeplink: true,
          });
          console.log('게하 디테일 화면으로 이동');
        }
        // 스탭 공고 디테일 화면 (로그인 불필요)
        else if (parts[0] === 'employ' && parts[1]) {
          const employId = parts[1];

          resetToHomeThenDetail('EmployDetail', {
            id: employId,
          });
          console.log('스탭 공고 디테일 화면으로 이동');
        }
        // 콘텐츠 디테일 화면 (로그인 불필요)
        else if (parts[0] === 'party' && parts[1]) {
          const partyId =
            parts[1] === 'detail'
              ? getQueryParam(searchParams, ['partyId', 'id'])
              : parts[1];

          if (!partyId) {
            console.warn('partyId 누락', url);
            return;
          }

          resetToEventThenDetail('MeetDetail', {
            partyId,
          });
          console.log('콘텐츠 디테일 화면으로 이동');
        }
        // 게하 예약내역 상세 (로그인 필요)
        else if (
          parts[0] === 'reservation' &&
          parts[1] === 'guesthouse' &&
          parts[2] === 'detail'
        ) {
          const reservationId =
            parts[3] || getQueryParam(searchParams, ['reservationId', 'id']);
          if (!reservationId) {
            console.warn('reservationId 누락', url);
            return;
          }
          resetToGuesthouseReservationFlow(reservationId);
        }
        // 콘텐츠 예약내역 상세 (로그인 필요)
        else if (
          parts[0] === 'reservation' &&
          parts[1] === 'party' &&
          parts[2] === 'detail'
        ) {
          const reservationId =
            parts[3] || getQueryParam(searchParams, ['reservationId', 'id']);
          if (!reservationId) {
            console.warn('reservationId 누락', url);
            return;
          }
          resetToPartyReservationFlow(reservationId);
        } else {
          console.warn('지원하지 않는 딥링크 경로', url, parts);
        }
      } catch (e) {
        console.warn('딥링크 파싱 실패', e);
      }
    },
    [promptLogin, t],
  );

  // 최초 실행시 (앱이 딥링크로 켜질 때)
  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    const checkInitialUrl = async () => {
      const initialUrl = await Linking.getInitialURL();
      if (initialUrl) {
        await handleUrl(initialUrl);
      }
    };

    checkInitialUrl();

    // 앱이 켜져있는 상태에서 새로 딥링크 들어올 때
    const subscription = Linking.addEventListener('url', ({url}) => {
      handleUrl(url);
    });

    return () => {
      subscription.remove();
    };
  }, [enabled, handleUrl]);

  // 화면에 아무것도 렌더링 안 함
  return null;
};

export default DeeplinkHandler;
