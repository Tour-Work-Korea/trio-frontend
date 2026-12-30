import i18n from '@trio/app/src/i18n';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from 'react';
import {Text, TouchableOpacity, View} from 'react-native';
import {
  invitationPath,
  parseInvitationLink,
} from '../../features/companion/invitationLink';
import {
  parsePartyChatInvitationLink,
  partyChatInvitationPath,
} from '../../features/partyChat/invitationLink';
import {
  WEB_ROUTES,
  WEB_SCREEN_BY_STATIC_PATH,
  WEB_STATIC_ROUTE_BY_SCREEN,
} from '../routes';

const NavigationContext = createContext(null);
const RouteContext = createContext({name: undefined, params: undefined});
const canUseBrowserHistory =
  typeof window !== 'undefined' &&
  typeof window.history !== 'undefined' &&
  typeof window.addEventListener === 'function';
const WEB_BACK_ROUTE_PARAM = '__webBackRoute';

export const CommonActions = {
  navigate: (name, params) => ({type: 'NAVIGATE', payload: {name, params}}),
  reset: payload => ({type: 'RESET', payload}),
  setParams: params => ({type: 'SET_PARAMS', payload: {params}}),
};

export const StackActions = {
  push: (name, params) => ({type: 'PUSH', payload: {name, params}}),
  replace: (name, params) => ({type: 'REPLACE', payload: {name, params}}),
  pop: count => ({type: 'POP', payload: {count}}),
  popTo: (name, params) => ({type: 'POP_TO', payload: {name, params}}),
  popToTop: () => ({type: 'POP_TO_TOP'}),
};

export function createNavigationContainerRef() {
  const ref = {
    current: null,
    isReady: () => Boolean(ref.current),
    navigate: (...args) => ref.current?.navigate?.(...args),
    goBack: () => ref.current?.goBack?.(),
    canGoBack: () => ref.current?.canGoBack?.() ?? false,
    dispatch: action => ref.current?.dispatch?.(action),
  };

  return ref;
}

export function NavigationContainer({children, ref: navigationRef}) {
  const fallbackNavigation = useMemo(
    () => ({
      navigate: () => {},
      goBack: () => {},
      canGoBack: () => false,
      dispatch: () => {},
      reset: () => {},
      setOptions: () => {},
      getParent: () => null,
      isFocused: () => true,
      __isRootFallback: true,
    }),
    [],
  );

  useEffect(() => {
    if (navigationRef && typeof navigationRef === 'object') {
      navigationRef.current = fallbackNavigation;
    }
  }, [fallbackNavigation, navigationRef]);

  return (
    <NavigationContext.Provider value={fallbackNavigation}>
      {children}
    </NavigationContext.Provider>
  );
}

export function useNavigation() {
  return (
    useContext(NavigationContext) || {
      navigate: () => {},
      goBack: () => {},
      canGoBack: () => false,
      dispatch: () => {},
      reset: () => {},
      setOptions: () => {},
      getParent: () => null,
      isFocused: () => true,
    }
  );
}

export function useRoute() {
  return useContext(RouteContext);
}

export function useFocusEffect(effect) {
  useEffect(() => {
    const cleanup = effect?.();
    return typeof cleanup === 'function' ? cleanup : undefined;
  }, [effect]);
}

export function useIsFocused() {
  return true;
}

export function useNavigationState(selector) {
  const state = {index: 0, routes: []};
  return typeof selector === 'function' ? selector(state) : state;
}

function normalizeNavigateArgs(nameOrOptions, params) {
  if (typeof nameOrOptions === 'string') {
    return {name: nameOrOptions, params};
  }

  return {
    name: nameOrOptions?.name || nameOrOptions?.screen,
    params: nameOrOptions?.params,
  };
}

function getMapParams(params = {}) {
  const nestedParams = params?.params?.params ?? params?.params ?? params;

  return {
    screen: '지도',
    params: {
      screen: 'GuesthouseList',
      params: {
        initialMapView: true,
        ...nestedParams,
      },
    },
  };
}

function getNestedMainTabsParams(screen, params = {}) {
  return {
    screen,
    params,
  };
}

function getNestedStackParams(screen, nestedScreen, params = {}) {
  return {
    screen,
    params: {
      screen: nestedScreen,
      params,
    },
  };
}

function getFirstParam(params, keys) {
  for (const key of keys) {
    if (params?.[key] != null) {
      return params[key];
    }
  }

  return undefined;
}

function encodeExtraParams(params) {
  const publicParams = stripInternalParams(params);

  if (publicParams == null || Object.keys(publicParams).length === 0) {
    return '';
  }

  return `?params=${encodeURIComponent(JSON.stringify(publicParams))}`;
}

function decodeExtraParams(search = '') {
  try {
    const searchParams = new URLSearchParams(search);
    const encodedParams = searchParams.get('params');
    return encodedParams ? JSON.parse(encodedParams) : undefined;
  } catch {
    return undefined;
  }
}

function withParams(path, params) {
  return `${path}${encodeExtraParams(params)}`;
}

function withCommunityTab(path, tab) {
  if (!tab || String(tab).toUpperCase() === 'ALL') {
    return path;
  }

  return `${path}?tab=${encodeURIComponent(tab)}`;
}

function withRouteParams(routeName, path, params) {
  if (
    routeName === 'PopularGuesthouseList' ||
    routeName === 'PopularMeetList' ||
    routeName === 'PopularEmployList'
  ) {
    return path;
  }

  return withParams(path, params);
}

function stripInternalParams(params) {
  if (params == null || typeof params !== 'object' || Array.isArray(params)) {
    return params;
  }

  return Object.entries(params).reduce((acc, [key, value]) => {
    if (!key.startsWith('__web')) {
      acc[key] = value;
    }

    return acc;
  }, {});
}

function createNestedWebBackRoute(route, childBackRoute, navigatorKind) {
  if (!route?.name) {
    return childBackRoute || null;
  }

  if (navigatorKind === 'bottom-tabs') {
    return {
      name: 'MainTabs',
      params: {
        screen: route.name,
        params: childBackRoute
          ? {
              screen: childBackRoute.name,
              params: childBackRoute.params,
            }
          : route.params,
      },
    };
  }

  if (!childBackRoute) {
    return {
      name: route.name,
      params: route.params,
    };
  }

  return {
    name: route.name,
    params: {
      ...route.params,
      screen: childBackRoute.name,
      params: childBackRoute.params,
    },
  };
}

function getWebBackRoute(params) {
  return params?.[WEB_BACK_ROUTE_PARAM] || null;
}

function withWebBackRoute(params, route, navigatorKind) {
  const childBackRoute = getWebBackRoute(params);
  const webBackRoute = createNestedWebBackRoute(
    route,
    childBackRoute,
    navigatorKind,
  );

  if (!webBackRoute) {
    return params;
  }

  return {
    ...params,
    [WEB_BACK_ROUTE_PARAM]: webBackRoute,
  };
}

function getDefaultGuesthouseDetailParams() {
  const checkIn = new Date();
  const checkOut = new Date();
  checkOut.setDate(checkOut.getDate() + 1);

  const formatDate = date => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  };

  return {
    checkIn: formatDate(checkIn),
    checkOut: formatDate(checkOut),
    guestCount: 1,
  };
}

function routeToWebPath(route) {
  if (!route?.name) {
    return null;
  }
  if (route.name === 'PartyChatInvitation' && route.params?.partyId) {
    return partyChatInvitationPath(route.params);
  }
  if (route.name === 'CompanionInvitation' && route.params?.companionId) {
    return invitationPath(route.params);
  }

  if (route.name === 'MainTabs') {
    const screen = route.params?.screen;
    const nestedScreen = route.params?.params?.screen;

    if (nestedScreen) {
      const nestedPath = routeToWebPath({
        name: nestedScreen,
        params: route.params?.params?.params,
      });

      if (nestedPath) {
        return nestedPath;
      }
    }

    if (screen === '지도') {
      const initialMapView =
        route.params?.params?.params?.initialMapView ??
        route.params?.params?.initialMapView;

      return initialMapView ? WEB_ROUTES.MAP : WEB_ROUTES.GUESTHOUSES;
    }

    if (screen === '커뮤니티') {
      return withCommunityTab(WEB_ROUTES.COMMUNITY, route.params?.params?.tab);
    }

    if (screen === '콘텐츠') {
      return WEB_ROUTES.CONTENTS;
    }

    if (screen === '마이') {
      return WEB_ROUTES.MY;
    }

    if (screen === '채용') {
      return WEB_ROUTES.EMPLOY;
    }

    if (screen === '게하') {
      return WEB_ROUTES.GUESTHOUSES;
    }

    if (!screen || screen === '홈') {
      return WEB_ROUTES.HOME;
    }
  }

  if (route.name === '홈' || route.name === 'HomeMain') {
    return WEB_ROUTES.HOME;
  }

  if (route.name === 'LoginIntro') {
    return WEB_ROUTES.LOGIN;
  }

  if (route.name === '커뮤니티') {
    return withCommunityTab(WEB_ROUTES.COMMUNITY, route.params?.tab);
  }

  if (route.name === '콘텐츠' || route.name === 'MeetMain') {
    return WEB_ROUTES.CONTENTS;
  }

  if (
    route.name === '마이' ||
    route.name === 'MyGate' ||
    route.name === 'UserMyPage'
  ) {
    return WEB_ROUTES.MY;
  }

  if (route.name === '채용' || route.name === 'EmployIntro') {
    return WEB_ROUTES.EMPLOY;
  }

  if (route.name === '지도') {
    const initialMapView =
      route.params?.params?.initialMapView ?? route.params?.initialMapView;

    return initialMapView ? WEB_ROUTES.MAP : WEB_ROUTES.GUESTHOUSES;
  }

  if (route.name === 'GuesthouseList') {
    return route.params?.initialMapView
      ? WEB_ROUTES.MAP
      : WEB_ROUTES.GUESTHOUSES;
  }

  if (route.name === 'GuesthouseSearch') {
    return withParams(WEB_ROUTES.GUESTHOUSE_SEARCH, route.params);
  }

  if (route.name === 'GuesthouseReview') {
    return withParams(WEB_ROUTES.GUESTHOUSE_REVIEW, route.params);
  }

  if (route.name === 'GuesthouseDetail') {
    const id = getFirstParam(route.params, ['id', 'guesthouseId']);
    return id == null
      ? withParams('/guesthouses/detail', route.params)
      : withParams(WEB_ROUTES.GUESTHOUSE_DETAIL(id), route.params);
  }

  if (route.name === 'GuesthouseLocationMap') {
    const id = getFirstParam(route.params, ['guesthouseId', 'id']);
    return id == null
      ? withParams('/guesthouses/location', route.params)
      : withParams(WEB_ROUTES.GUESTHOUSE_LOCATION(id), route.params);
  }

  if (route.name === 'GuesthousePost') {
    const id = getFirstParam(route.params, ['guesthouseId', 'id']);
    return id == null
      ? withParams('/guesthouses/posts', route.params)
      : withParams(WEB_ROUTES.GUESTHOUSE_POST(id), route.params);
  }

  if (route.name === 'RoomDetail') {
    const roomId = getFirstParam(route.params, ['roomId', 'id']);
    return roomId == null
      ? withParams('/rooms/detail', route.params)
      : withParams(WEB_ROUTES.ROOM_DETAIL(roomId), route.params);
  }

  if (route.name === 'MeetDetail') {
    const partyId = getFirstParam(route.params, ['partyId', 'id']);
    return partyId == null
      ? withParams('/contents/detail', route.params)
      : withParams(WEB_ROUTES.MEET_DETAIL(partyId), route.params);
  }

  if (route.name === 'EmployDetail') {
    const id = getFirstParam(route.params, ['id', 'recruitId']);
    return id == null
      ? withParams('/employ/detail', route.params)
      : withParams(WEB_ROUTES.EMPLOY_DETAIL(id), route.params);
  }

  if (route.name === 'EmploySearchList') {
    return withParams(WEB_ROUTES.EMPLOY_SEARCH, route.params);
  }

  if (route.name === 'EmploySearchResult') {
    return withParams(WEB_ROUTES.EMPLOY_SEARCH_RESULT, route.params);
  }

  if (route.name === 'EmployMap') {
    return withParams(WEB_ROUTES.EMPLOY_MAP, route.params);
  }

  if (route.name === 'CommunityDetail') {
    const postId = getFirstParam(route.params, ['postId', 'id']);
    return postId == null
      ? withParams('/community/posts/detail', route.params)
      : withParams(WEB_ROUTES.COMMUNITY_DETAIL(postId), route.params);
  }

  if (route.name === 'CommunityStaffDetail') {
    const id = getFirstParam(route.params, ['id', 'recruitId']);
    return id == null
      ? withParams('/community/staff/detail', route.params)
      : withParams(WEB_ROUTES.COMMUNITY_STAFF_DETAIL(id), route.params);
  }

  if (route.name === 'CommunityWrite') {
    return withParams(WEB_ROUTES.COMMUNITY_WRITE, route.params);
  }

  const staticPath = WEB_STATIC_ROUTE_BY_SCREEN[route.name];

  if (staticPath) {
    return withRouteParams(route.name, staticPath, route.params);
  }

  return null;
}

function parseLegacyHashRoute() {
  if (!canUseBrowserHistory) {
    return null;
  }

  const hash = window.location.hash || '';

  if (!hash.startsWith('#/')) {
    return null;
  }

  const hashContent = hash.slice(2);
  const [encodedName, query = ''] = hashContent.split('?');

  if (!encodedName) {
    return null;
  }

  let params;

  try {
    const searchParams = new URLSearchParams(query);
    const encodedParams = searchParams.get('params');
    params = encodedParams ? JSON.parse(encodedParams) : undefined;
  } catch {
    params = undefined;
  }

  return {
    name: decodeURIComponent(encodedName),
    params,
  };
}

function parseRouteFromUrl() {
  if (!canUseBrowserHistory) {
    return null;
  }

  const pathname = window.location.pathname.replace(/\/+$/, '') || WEB_ROUTES.HOME;
  const partyInvitation =
    parsePartyChatInvitationLink(pathname + window.location.hash) ||
    parsePartyChatInvitationLink(pathname);
  if (partyInvitation) {
    return {name: 'PartyChatInvitation', params: partyInvitation};
  }
  const invitation =
    parseInvitationLink(pathname + window.location.hash) ||
    parseInvitationLink(pathname);
  if (invitation) {
    return {name: 'CompanionInvitation', params: invitation};
  }
  const extraParams = decodeExtraParams(window.location.search);
  const staticScreen = WEB_SCREEN_BY_STATIC_PATH[pathname];

  if (pathname === WEB_ROUTES.MAP) {
    return {
      name: 'MainTabs',
      params: getMapParams(extraParams),
    };
  }

  if (pathname === WEB_ROUTES.GUESTHOUSES) {
    return {
      name: 'MainTabs',
      params: getNestedStackParams('지도', 'GuesthouseList', {
        ...extraParams,
        initialMapView: false,
      }),
    };
  }

  if (pathname === WEB_ROUTES.HOME) {
    return {
      name: 'MainTabs',
      params: {
        screen: '홈',
      },
    };
  }

  if (pathname === WEB_ROUTES.LOGIN) {
    return {
      name: 'Login',
      params: {
        screen: 'LoginIntro',
      },
    };
  }

  if (pathname === WEB_ROUTES.LOGIN_EMAIL) {
    return {
      name: 'Login',
      params: {
        screen: 'LoginByEmail',
      },
    };
  }

  if (pathname.replace(/\/$/, '') === '/auth/kakao/callback') {
    return {
      name: 'SocialLogin',
      params: {
        ...extraParams,
        provider: 'KAKAO',
      },
    };
  }

  if (pathname === WEB_ROUTES.COMMUNITY) {
    return {
      name: 'MainTabs',
      params: getNestedMainTabsParams('커뮤니티', extraParams),
    };
  }

  if (pathname === WEB_ROUTES.CONTENTS) {
    return {
      name: 'MainTabs',
      params: getNestedStackParams('콘텐츠', 'MeetMain', extraParams),
    };
  }

  if (pathname === WEB_ROUTES.MY) {
    return {
      name: 'MainTabs',
      params: getNestedStackParams('마이', 'UserMyPage', extraParams),
    };
  }

  if (pathname === WEB_ROUTES.EMPLOY) {
    return {
      name: 'EmployIntro',
      params: extraParams,
    };
  }

  if (pathname === WEB_ROUTES.GUESTHOUSE_SEARCH) {
    return {
      name: 'MainTabs',
      params: getNestedStackParams('지도', 'GuesthouseSearch', extraParams),
    };
  }

  if (pathname === WEB_ROUTES.GUESTHOUSE_REVIEW) {
    return {
      name: 'MainTabs',
      params: getNestedStackParams('지도', 'GuesthouseReview', extraParams),
    };
  }

  if (pathname === WEB_ROUTES.EMPLOY_SEARCH) {
    return {
      name: 'EmploySearchList',
      params: extraParams,
    };
  }

  if (pathname === WEB_ROUTES.EMPLOY_SEARCH_RESULT) {
    return {
      name: 'EmploySearchList',
      params: extraParams,
    };
  }

  if (pathname === WEB_ROUTES.EMPLOY_MAP) {
    return {
      name: 'EmployMap',
      params: extraParams,
    };
  }

  if (pathname === WEB_ROUTES.COMMUNITY_WRITE) {
    return {
      name: 'CommunityWrite',
      params: extraParams,
    };
  }

  if (staticScreen === 'MeetSearch') {
    return {
      name: 'MainTabs',
      params: getNestedStackParams('콘텐츠', 'MeetSearch', extraParams),
    };
  }

  if (staticScreen === 'UserFavorite') {
    return {
      name: 'MainTabs',
      params: getNestedStackParams('마이', 'UserFavorite', extraParams),
    };
  }

  if (staticScreen === 'FindId') {
    return {
      name: 'Login',
      params: {
        screen: 'FindId',
        params: extraParams,
      },
    };
  }

  if (staticScreen) {
    return {
      name: staticScreen,
      params: extraParams,
    };
  }

  const guesthouseLocationMatch = pathname.match(
    /^\/guesthouses\/([^/]+)\/location\/?$/,
  );
  const guesthousePostMatch = pathname.match(
    /^\/guesthouses\/([^/]+)\/posts\/?$/,
  );
  const guesthouseDetailMatch = pathname.match(/^\/guesthouses\/([^/]+)\/?$/);
  const roomDetailMatch = pathname.match(/^\/rooms\/([^/]+)\/?$/);
  const meetDetailMatch = pathname.match(/^\/contents\/([^/]+)\/?$/);
  const employDetailMatch = pathname.match(/^\/employ\/([^/]+)\/?$/);
  const communityDetailMatch = pathname.match(
    /^\/community\/posts\/([^/]+)\/?$/,
  );
  const communityStaffDetailMatch = pathname.match(
    /^\/community\/staff\/([^/]+)\/?$/,
  );

  const parseId = value => {
    const decoded = decodeURIComponent(value);
    const numberValue = Number(decoded);
    return Number.isNaN(numberValue) ? decoded : numberValue;
  };

  if (guesthouseDetailMatch) {
    const id = parseId(guesthouseDetailMatch[1]);

    return {
      name: 'GuesthouseDetail',
      params: {
        ...getDefaultGuesthouseDetailParams(),
        ...extraParams,
        id,
        webBackToHome: true,
      },
    };
  }

  if (guesthouseLocationMatch) {
    const guesthouseId = parseId(guesthouseLocationMatch[1]);

    return {
      name: 'GuesthouseLocationMap',
      params: {
        ...extraParams,
        guesthouseId,
      },
    };
  }

  if (guesthousePostMatch) {
    const guesthouseId = parseId(guesthousePostMatch[1]);

    return {
      name: 'GuesthousePost',
      params: {
        ...extraParams,
        guesthouseId,
      },
    };
  }

  if (roomDetailMatch) {
    const roomId = parseId(roomDetailMatch[1]);

    return {
      name: 'RoomDetail',
      params: {
        ...extraParams,
        roomId,
      },
    };
  }

  if (meetDetailMatch) {
    const partyId = parseId(meetDetailMatch[1]);

    return {
      name: 'MeetDetail',
      params: {
        ...extraParams,
        partyId,
        webBackToHome: true,
      },
    };
  }

  if (employDetailMatch) {
    const id = parseId(employDetailMatch[1]);

    return {
      name: 'EmployDetail',
      params: {
        ...extraParams,
        id,
      },
    };
  }

  if (communityDetailMatch) {
    const postId = parseId(communityDetailMatch[1]);

    return {
      name: 'CommunityDetail',
      params: {
        ...extraParams,
        postId,
      },
    };
  }

  if (communityStaffDetailMatch) {
    const id = parseId(communityStaffDetailMatch[1]);

    return {
      name: 'CommunityStaffDetail',
      params: {
        ...extraParams,
        id,
      },
    };
  }

  return parseLegacyHashRoute();
}

function getNestedRoute(childScreens, parentParams) {
  const nestedScreen = parentParams?.screen;
  const ownsNestedScreen =
    nestedScreen &&
    childScreens.some(child => child.props.name === nestedScreen);

  if (ownsNestedScreen) {
    return {
      name: nestedScreen,
      params: parentParams?.params,
    };
  }

  return null;
}

function getInitialRoute(childScreens, firstScreen, parentParams) {
  const urlRoute = parseRouteFromUrl();
  const ownsUrlRoute =
    urlRoute && childScreens.some(child => child.props.name === urlRoute.name);

  if (ownsUrlRoute) {
    return urlRoute;
  }

  const nestedRoute = getNestedRoute(childScreens, parentParams);

  if (nestedRoute) {
    return nestedRoute;
  }

  return {
    name: firstScreen?.props.name,
    params: firstScreen?.props.initialParams,
  };
}

function writeBrowserHistory(route, mode = 'replace') {
  if (!canUseBrowserHistory) {
    return;
  }

  const path = routeToWebPath(route);

  if (!path) {
    return;
  }

  const method = mode === 'push' ? 'pushState' : 'replaceState';

  window.history[method](
    {
      __trioNavigation: true,
      __trioCanGoBack: mode === 'push',
      route: {
        name: route.name,
        params: route.params,
      },
    },
    '',
    path,
  );
}

function replaceBrowserHistory(route) {
  writeBrowserHistory(route, 'replace');
}

function pushBrowserHistory(route) {
  writeBrowserHistory(route, 'push');
}

export function createNavigatorFactory(defaultKind = 'stack') {
  const Screen = () => null;

  function Navigator({children, initialRouteName, screenOptions}) {
    const parentNavigation = useNavigation();
    const parentRoute = useRoute();
    const childScreens = useMemo(
      () =>
        React.Children.toArray(children).filter(
          child =>
            React.isValidElement(child) &&
            child.props?.name &&
            child.props?.component,
        ),
      [children],
    );
    const firstScreen =
      childScreens.find(child => child.props.name === initialRouteName) ||
      childScreens[0];
    const [route, setRoute] = React.useState(() =>
      getInitialRoute(childScreens, firstScreen, parentRoute?.params),
    );
    const [focusedChildRouteName, setFocusedChildRouteName] =
      React.useState(null);
    const historyRef = useRef([]);
    const routeRef = useRef(route);

    routeRef.current = route;

    useEffect(() => {
      parentNavigation?.__setFocusedChildRoute?.(route.name);
    }, [parentNavigation, route.name]);

    useEffect(() => {
      const nestedRoute = getNestedRoute(childScreens, parentRoute?.params);

      if (!nestedRoute) {
        return;
      }

      setRoute(nestedRoute);
      // Parent params represent an explicit nested-navigation request. Do not
      // replay them merely because this navigator re-rendered, or a newly
      // selected tab would be overwritten by the previous parent route.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [parentRoute?.params]);

    useEffect(() => {
      if (!canUseBrowserHistory) {
        return undefined;
      }

      const handlePopState = event => {
        const nextRoute = parseRouteFromUrl() || event.state?.route;

        if (!nextRoute?.name) {
          return;
        }

        const ownsRoute = childScreens.some(
          child => child.props.name === nextRoute.name,
        );

        if (ownsRoute) {
          historyRef.current = [];
          setRoute({
            name: nextRoute.name,
            params: nextRoute.params,
          });
          return;
        }

        const nestedRoute = getNestedRoute(childScreens, nextRoute.params);

        if (nestedRoute) {
          historyRef.current = [];
          setRoute(nestedRoute);
        }
      };

      window.addEventListener('popstate', handlePopState);

      return () => {
        window.removeEventListener('popstate', handlePopState);
      };
    }, [childScreens]);

    const navigate = useCallback(
      (nameOrOptions, params) => {
        const next = normalizeNavigateArgs(nameOrOptions, params);
        if (!next.name) {
          return;
        }

        const ownsRoute = childScreens.some(
          child => child.props.name === next.name,
        );
        if (!ownsRoute) {
          parentNavigation?.navigate?.(
            next.name,
            withWebBackRoute(next.params, routeRef.current, defaultKind),
          );
          return;
        }

        historyRef.current.push(routeRef.current);
        const nextRoute = {name: next.name, params: next.params};

        setRoute(nextRoute);
        pushBrowserHistory(nextRoute);
      },
      [childScreens, parentNavigation],
    );

    const replace = useCallback(
      (nameOrOptions, params) => {
        const next = normalizeNavigateArgs(nameOrOptions, params);
        if (!next.name) {
          return;
        }

        const ownsRoute = childScreens.some(
          child => child.props.name === next.name,
        );
        if (!ownsRoute) {
          if (typeof parentNavigation?.replace === 'function') {
            parentNavigation.replace(next.name, next.params);
          } else {
            parentNavigation?.navigate?.(next.name, next.params);
          }
          return;
        }

        const nextRoute = {name: next.name, params: next.params};
        setRoute(nextRoute);
        replaceBrowserHistory(nextRoute);
      },
      [childScreens, parentNavigation],
    );

    const goBack = useCallback(() => {
      if (canUseBrowserHistory && window.history.state?.__trioCanGoBack) {
        window.history.back();
        return;
      }

      const webBackRoute = getWebBackRoute(routeRef.current?.params);

      if (webBackRoute?.name) {
        setRoute(webBackRoute);
        replaceBrowserHistory(webBackRoute);
        return;
      }

      const previous = historyRef.current.pop();
      if (previous) {
        setRoute(previous);
        replaceBrowserHistory(previous);
        return;
      }

      parentNavigation?.goBack?.();
    }, [parentNavigation]);

    const setParams = useCallback(params => {
      setRoute(prevRoute => ({
        ...prevRoute,
        params: {
          ...(prevRoute?.params || {}),
          ...(params || {}),
        },
      }));
    }, []);

    const reset = useCallback(
      payload => {
        const routes = payload?.routes || [];
        const nextRoute = routes[payload?.index ?? routes.length - 1];

        if (!nextRoute?.name) {
          return;
        }

        const ownsRoute = childScreens.some(
          child => child.props.name === nextRoute.name,
        );

        historyRef.current = [];

        if (!ownsRoute) {
          parentNavigation?.reset?.(payload);
          return;
        }

        setRoute({
          name: nextRoute.name,
          params: nextRoute.params,
        });
        replaceBrowserHistory(nextRoute);
      },
      [childScreens, parentNavigation],
    );

    const popToTop = useCallback(() => {
      historyRef.current = [];
      if (!firstScreen) {
        return;
      }

      const nextRoute = {
        name: firstScreen.props.name,
        params: firstScreen.props.initialParams,
      };
      setRoute(nextRoute);
      replaceBrowserHistory(nextRoute);
    }, [firstScreen]);

    const navigation = useMemo(
      () => ({
        navigate,
        push: navigate,
        replace,
        goBack,
        canGoBack: () =>
          Boolean(
            canUseBrowserHistory && window.history.state?.__trioCanGoBack,
          ) ||
          historyRef.current.length > 0 ||
          Boolean(getWebBackRoute(routeRef.current?.params)?.name) ||
          Boolean(parentNavigation?.canGoBack?.()),
        reset,
        pop: goBack,
        popToTop,
        dispatch: action => {
          const payload = action?.payload;
          if (action?.type === 'SET_PARAMS') {
            setParams(payload?.params);
          } else if (action?.type === 'RESET') {
            reset(payload);
          } else if (action?.type === 'REPLACE') {
            replace(payload?.name, payload?.params);
          } else if (action?.type === 'POP') {
            goBack();
          } else if (action?.type === 'POP_TO_TOP') {
            popToTop();
          } else if (action?.type === 'POP_TO' && payload?.name) {
            const targetIndex = historyRef.current
              .map(historyRoute => historyRoute.name)
              .lastIndexOf(payload.name);

            if (targetIndex >= 0) {
              historyRef.current = historyRef.current.slice(0, targetIndex);
              const nextRoute = {name: payload.name, params: payload.params};
              setRoute(nextRoute);
              replaceBrowserHistory(nextRoute);
            } else {
              replace(payload.name, payload.params);
            }
          } else if (payload?.name) {
            navigate(payload.name, payload.params);
          } else if (payload?.routes?.length) {
            const nextRoute =
              payload.routes[payload.index ?? payload.routes.length - 1];
            navigate(nextRoute.name, nextRoute.params);
          }
        },
        setParams,
        setOptions: () => {},
        __setFocusedChildRoute: setFocusedChildRouteName,
        getParent: () => parentNavigation ?? null,
        isFocused: () => true,
      }),
      [
        firstScreen,
        goBack,
        navigate,
        parentNavigation,
        popToTop,
        replace,
        reset,
        setParams,
      ],
    );

    const activeScreen =
      childScreens.find(child => child.props.name === route.name) ||
      firstScreen;
    const Component = activeScreen?.props.component;

    if (!Component) {
      return null;
    }

    const routeValue = {
      name: activeScreen.props.name,
      params: route.params,
      state: focusedChildRouteName
        ? {
            index: 0,
            routes: [{name: focusedChildRouteName}],
          }
        : undefined,
    };
    const routeKey =
      defaultKind === 'bottom-tabs'
        ? routeValue.name
        : `${routeValue.name}:${JSON.stringify(routeValue.params ?? {})}`;
    const stackOptions =
      defaultKind === 'bottom-tabs'
        ? null
        : getMergedOptions(
            screenOptions,
            activeScreen?.props.options,
            routeValue,
            navigation,
          );
    const stackHeader =
      defaultKind !== 'bottom-tabs' &&
      stackOptions?.headerShown !== false &&
      typeof stackOptions?.header === 'function'
        ? stackOptions.header({
            navigation,
            route: routeValue,
            options: stackOptions,
          })
        : null;
    const content = (
      <View key={routeKey} style={styles.navigator}>
        <Component navigation={navigation} route={routeValue} />
      </View>
    );

    return (
      <NavigationContext.Provider value={navigation}>
        <RouteContext.Provider value={routeValue}>
          {defaultKind === 'bottom-tabs' ? (
            <View style={styles.tabRoot}>
              {content}
              <View
                style={getTabBarStyle(screenOptions, routeValue, navigation)}>
                {childScreens.map(child => {
                  const childRoute = {
                    name: child.props.name,
                    params: child.props.initialParams,
                  };
                  const focused = child.props.name === activeScreen.props.name;
                  const options = getOptions(
                    screenOptions,
                    childRoute,
                    navigation,
                  );

                  return (
                    <TouchableOpacity
                      key={child.props.name}
                      activeOpacity={0.85}
                      style={[styles.tabItem, options.tabBarItemStyle]}
                      onPress={() => {
                        const event = createNavigationEvent();
                        const listenerNavigation = {
                          ...navigation,
                          isFocused: () => focused,
                        };
                        const listeners =
                          typeof child.props.listeners === 'function'
                            ? child.props.listeners({
                                navigation: listenerNavigation,
                                route: childRoute,
                              })
                            : child.props.listeners;

                        listeners?.tabPress?.(event);

                        if (!event.defaultPrevented) {
                          navigate(child.props.name, child.props.initialParams);
                        }
                      }}>
                      {typeof options.tabBarIcon === 'function'
                        ? options.tabBarIcon({
                            focused,
                            color: undefined,
                            size: 24,
                          })
                        : null}
                      {renderTabLabel(options, childRoute, focused)}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ) : (
            <>
              {stackHeader}
              {content}
            </>
          )}
        </RouteContext.Provider>
      </NavigationContext.Provider>
    );
  }

  return {
    Navigator,
    Screen,
    Group: ({children}) => children,
    kind: defaultKind,
  };
}

function getOptions(screenOptions, route, navigation) {
  if (typeof screenOptions === 'function') {
    return screenOptions({route, navigation}) || {};
  }

  return screenOptions || {};
}

function getMergedOptions(
  screenOptions,
  screenSpecificOptions,
  route,
  navigation,
) {
  const baseOptions = getOptions(screenOptions, route, navigation);
  const nextOptions =
    typeof screenSpecificOptions === 'function'
      ? screenSpecificOptions({route, navigation})
      : screenSpecificOptions;

  return {
    ...(baseOptions || {}),
    ...(nextOptions || {}),
  };
}

function getTabBarStyle(screenOptions, route, navigation) {
  const options = getOptions(screenOptions, route, navigation);
  return [styles.tabBar, options.tabBarStyle];
}

function renderTabLabel(options, route, focused) {
  if (options.tabBarShowLabel === false) {
    return null;
  }

  if (typeof options.tabBarLabel === 'function') {
    return options.tabBarLabel({
      focused,
      color: undefined,
      position: 'below-icon',
    });
  }

  return (
    <Text numberOfLines={1} style={styles.defaultTabLabel}>
      {options.tabBarLabel || route.name}
    </Text>
  );
}

function createNavigationEvent() {
  return {
    defaultPrevented: false,
    preventDefault() {
      this.defaultPrevented = true;
    },
  };
}

const styles = {
  tabRoot: {
    flex: 1,
    width: '100%',
    minHeight: 0,
  },
  navigator: {
    flex: 1,
    width: '100%',
    minHeight: 0,
  },
  tabBar: {
    flexDirection: 'row',
    alignItems: 'stretch',
    justifyContent: 'space-around',
    width: '100%',
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  defaultTabLabel: {
    fontSize: 12,
    marginTop: 2,
  },
};

export default {
  CommonActions,
  StackActions,
  NavigationContainer,
  createNavigationContainerRef,
  useFocusEffect,
  useIsFocused,
  useNavigation,
  useNavigationState,
  useRoute,
};
export const getFocusedRouteNameFromRoute = route => {
  const state = route?.state;
  if (state?.routes?.length) {
    return state.routes[state.index ?? state.routes.length - 1]?.name;
  }
  return typeof route?.params?.screen === 'string'
    ? route.params.screen
    : undefined;
};
