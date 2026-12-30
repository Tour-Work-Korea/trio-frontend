import useLocaleStore from '@stores/localeStore';
import i18n from '@trio/app/src/i18n';
import {useTranslation} from 'react-i18next';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ActivityIndicator,
  FlatList,
  Alert,
  Animated,
  InteractionManager,
  Linking,
  PanResponder,
  PermissionsAndroid,
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Geolocation from '@react-native-community/geolocation';
import {NaverMapMarkerOverlay} from '@mj-studio/react-native-naver-map';
import {useNavigation} from '@react-navigation/native';

import Header from '@components/Header';
import NaverMapView from '@components/LocalizedNaverMapView';
import {COLORS} from '@constants/colors';
import {FONTS} from '@constants/fonts';
import {
  getGuesthouseMapBoundsByRegionIds,
  getMapRegionFromBounds,
} from '@constants/guesthouseMapRegions';
import {regionGuesthouseApi} from '../regions/api';
import {toggleFavorite} from '@utils/toggleFavorite';
import {trimJejuPrefix} from '@utils/formatAddress';
import {navigateWebGuesthouseDetailFromMap} from '@web/navigation';
import BaseAppImage, {prefetchImageUrls} from '@components/AppImage';
import ContentImage from '@screens/_components/ContentImage';

import HomeIcon from '@assets/images/home_white_filled.svg';
import TargetIcon from '@assets/images/target_black.svg';
import FillHeart from '@assets/images/heart_filled.svg';
import EmptyHeart from '@assets/images/heart_empty.svg';
import ChevronRight from '@assets/images/chevron_right_black.svg';
import ChevronLeft from '@assets/images/chevron_left_black.svg';
import ListIcon from '@assets/images/bullet_list_black.svg';
import styles from './GuesthouseListMap.styles';

if (Platform.OS === 'android') {
  Geolocation.setRNConfiguration({
    locationProvider: 'playServices',
    skipPermissionRequests: true,
  });
}

const AppImage = Platform.OS === 'ios' ? ContentImage : BaseAppImage;

const ClusterListSeparator = () => <View style={styles.clusterListSeparator} />;

const DEFAULT_REGION = {
  latitude: 33.4996,
  longitude: 126.5312,
  latitudeDelta: 0.12,
  longitudeDelta: 0.12,
};
const CLUSTER_DISTANCE_PX = 28;
const MARKER_BUBBLE_WIDTH = 232;
const MARKER_ANCHOR = {x: 0.5, y: 0.5};
const CURRENT_LOCATION_ANIMATION_MS = 1;
const GUESTHOUSE_FOCUS_ANIMATION_MS = 1;
const DETAIL_IMAGE_SCROLL_STEP = 116;
const WEB_CARD_PRESS_SUPPRESSION_MS = 500;
const WEB_CARD_DRAG_THRESHOLD_PX = 2;
const MAP_FETCH_CACHE_TTL_MS = 60 * 1000;
const IOS_MAP_CACHE_LIMIT = 12;
const IOS_CLUSTER_LIST_MAX_HEIGHT = 180;
const EMPTY_FILTER_PARAMS = {};
const activeMapFetchPromises = new Map();
const completedMapFetchResults = new Map();
const WEB_INITIAL_FIT_PADDING = {
  bottom: 12,
  left: 12,
  right: 12,
  top: 12,
};
const WEB_INITIAL_REGION_SCALE = 0.6;
const NATIVE_ALL_REGION_VERTICAL_OFFSET = 0.08;
const centerRegionToNaverRegion = (region, fitFullBounds = false) => {
  if (!region) {
    return null;
  }

  const nextRegion =
    Platform.OS === 'web' && !fitFullBounds
      ? {
          ...region,
          latitudeDelta: region.latitudeDelta * WEB_INITIAL_REGION_SCALE,
          longitudeDelta: region.longitudeDelta * WEB_INITIAL_REGION_SCALE,
        }
      : region;

  return {
    latitude:
      nextRegion.latitude -
      nextRegion.latitudeDelta / 2 -
      (Platform.OS !== 'web' && fitFullBounds
        ? nextRegion.latitudeDelta * NATIVE_ALL_REGION_VERTICAL_OFFSET
        : 0),
    longitude: nextRegion.longitude - nextRegion.longitudeDelta / 2,
    latitudeDelta: nextRegion.latitudeDelta,
    longitudeDelta: nextRegion.longitudeDelta,
    ...(Platform.OS === 'web'
      ? {
          fitBoundsPadding: WEB_INITIAL_FIT_PADDING,
        }
      : {}),
  };
};

const getBoundsFromRegion = region => {
  if (
    !region ||
    !Number.isFinite(region.latitude) ||
    !Number.isFinite(region.longitude) ||
    !Number.isFinite(region.latitudeDelta) ||
    !Number.isFinite(region.longitudeDelta)
  ) {
    return null;
  }

  return {
    swLat: region.latitude - region.latitudeDelta / 2,
    swLng: region.longitude - region.longitudeDelta / 2,
    neLat: region.latitude + region.latitudeDelta / 2,
    neLng: region.longitude + region.longitudeDelta / 2,
  };
};

const formatBoundValue = value =>
  Number.isFinite(Number(value)) ? Number(value).toFixed(5) : '';

const getMapFetchKey = ({
  language,
  bounds,
  checkIn,
  checkOut,
  guestCount,
  sortBy,
  filterParams,
}) => {
  const normalizedFilters = Object.entries(filterParams ?? {})
    .filter(
      ([, value]) => value !== undefined && value !== null && value !== '',
    )
    .map(([key, value]) => [
      key,
      Array.isArray(value) ? [...value].sort().join(',') : String(value),
    ])
    .sort(([a], [b]) => a.localeCompare(b));

  return JSON.stringify({
    language,
    checkIn,
    checkOut,
    guestCount,
    sortBy,
    bounds: {
      swLat: formatBoundValue(bounds?.swLat),
      swLng: formatBoundValue(bounds?.swLng),
      neLat: formatBoundValue(bounds?.neLat),
      neLng: formatBoundValue(bounds?.neLng),
    },
    filters: normalizedFilters,
  });
};

const getCachedMapFetchResult = fetchKey => {
  if (Platform.OS === 'ios') {
    const now = Date.now();
    for (const [key, value] of completedMapFetchResults) {
      if (now - value.completedAt >= MAP_FETCH_CACHE_TTL_MS) {
        completedMapFetchResults.delete(key);
      }
    }
  }
  const cached = completedMapFetchResults.get(fetchKey);

  if (!cached) {
    return null;
  }

  if (Date.now() - cached.completedAt < MAP_FETCH_CACHE_TTL_MS) {
    if (Platform.OS === 'ios') {
      completedMapFetchResults.delete(fetchKey);
      completedMapFetchResults.set(fetchKey, cached);
    }
    return cached.guesthouses;
  }

  completedMapFetchResults.delete(fetchKey);
  return null;
};

const storeMapFetchResult = (fetchKey, guesthouses) => {
  completedMapFetchResults.delete(fetchKey);
  completedMapFetchResults.set(fetchKey, {
    completedAt: Date.now(),
    guesthouses,
  });
  if (Platform.OS === 'ios') {
    while (completedMapFetchResults.size > IOS_MAP_CACHE_LIMIT) {
      completedMapFetchResults.delete(
        completedMapFetchResults.keys().next().value,
      );
    }
  }
};

const normalizeGuesthouses = guesthouses =>
  (Array.isArray(guesthouses) ? guesthouses : []).map(item => ({
    ...item,
    guesthouseId: item?.guesthouseId ?? item?.id,
    lat: Number(item?.lat ?? item?.latitude),
    lng: Number(item?.lng ?? item?.longitude),
    isLiked: Boolean(item?.isLiked ?? item?.isFavorite),
    isReserved: Boolean(item?.isReserved),
  }));

const isGuesthouseReserved = item => Boolean(item?.isReserved);

const isClusterReserved = cluster =>
  (cluster?.items ?? []).every(isGuesthouseReserved);

const getGuesthouseResponseItems = data => {
  if (Array.isArray(data)) {
    return data;
  }

  if (Array.isArray(data?.content)) {
    return data.content;
  }

  if (Array.isArray(data?.guesthouses)) {
    return data.guesthouses;
  }

  if (Array.isArray(data?.data)) {
    return data.data;
  }

  if (Array.isArray(data?.data?.content)) {
    return data.data.content;
  }

  if (Array.isArray(data?.data?.guesthouses)) {
    return data.data.guesthouses;
  }

  return [];
};

const hasValidGuesthouseCoordinate = item =>
  Number.isFinite(item?.lat) && Number.isFinite(item?.lng);

const getGuesthouseListFallbackItems = data => {
  if (Array.isArray(data?.content)) {
    return data.content;
  }

  if (Array.isArray(data?.data?.content)) {
    return data.data.content;
  }

  return getGuesthouseResponseItems(data);
};

const getGuesthouseImageUrls = item => {
  const imageUrls = Array.isArray(item?.guesthouseImages)
    ? [...item.guesthouseImages]
        .sort((a, b) =>
          a?.isThumbnail === b?.isThumbnail ? 0 : a?.isThumbnail ? -1 : 1,
        )
        .map(image => image?.guesthouseImageUrl)
        .filter(Boolean)
    : [];

  if (imageUrls.length > 0) {
    return imageUrls;
  }

  return item?.thumbnailImgUrl ? [item.thumbnailImgUrl] : [];
};

const getGuesthouseThumbnailUrl = item =>
  getGuesthouseImageUrls(item)[0] ?? null;

const getRegionFromGuesthouses = guesthouses => {
  const validItems = guesthouses.filter(
    item => Number.isFinite(item.lat) && Number.isFinite(item.lng),
  );

  if (validItems.length === 0) {
    return DEFAULT_REGION;
  }

  if (validItems.length === 1) {
    return {
      latitude: validItems[0].lat,
      longitude: validItems[0].lng,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01,
    };
  }

  const latitudes = validItems.map(item => item.lat);
  const longitudes = validItems.map(item => item.lng);

  const minLat = Math.min(...latitudes);
  const maxLat = Math.max(...latitudes);
  const minLng = Math.min(...longitudes);
  const maxLng = Math.max(...longitudes);

  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: Math.max((maxLat - minLat) * 1.6, 0.03),
    longitudeDelta: Math.max((maxLng - minLng) * 1.6, 0.03),
  };
};

const getBoundsCenter = bounds => ({
  lat: (bounds.swLat + bounds.neLat) / 2,
  lng: (bounds.swLng + bounds.neLng) / 2,
});

const RESEARCH_CENTER_DELTA_THRESHOLD = 0.0002;
const RESEARCH_SPAN_DELTA_THRESHOLD = 0.0002;

const shouldSuggestResearch = (nextBounds, prevBounds) => {
  if (!nextBounds || !prevBounds) {
    return false;
  }

  const nextCenter = getBoundsCenter(nextBounds);
  const prevCenter = getBoundsCenter(prevBounds);

  const nextLatSpan = Math.abs(nextBounds.neLat - nextBounds.swLat);
  const nextLngSpan = Math.abs(nextBounds.neLng - nextBounds.swLng);
  const prevLatSpan = Math.abs(prevBounds.neLat - prevBounds.swLat);
  const prevLngSpan = Math.abs(prevBounds.neLng - prevBounds.swLng);

  return (
    Math.abs(nextCenter.lat - prevCenter.lat) >
      RESEARCH_CENTER_DELTA_THRESHOLD ||
    Math.abs(nextCenter.lng - prevCenter.lng) >
      RESEARCH_CENTER_DELTA_THRESHOLD ||
    Math.abs(nextLatSpan - prevLatSpan) > RESEARCH_SPAN_DELTA_THRESHOLD ||
    Math.abs(nextLngSpan - prevLngSpan) > RESEARCH_SPAN_DELTA_THRESHOLD
  );
};

const getPriceLabel = item => {
  if (item?.isReserved || item?.minPrice == null) {
    return i18n.t('common.reservationDeadline');
  }

  return i18n.t('common.valueWon', {
    value1: Number(item.minPrice).toLocaleString(),
  });
};

const getClusterKey = items =>
  items
    .map(item => String(item.id ?? item.guesthouseId))
    .sort()
    .join(':');

const getMapPointFromCoordinate = (coordinate, region, mapSize) => {
  if (
    !coordinate ||
    !region ||
    !mapSize?.width ||
    !mapSize?.height ||
    !Number.isFinite(region.latitudeDelta) ||
    !Number.isFinite(region.longitudeDelta)
  ) {
    return null;
  }

  const longitudeDelta = Math.max(region.longitudeDelta, 0.000001);
  const latitudeDelta = Math.max(region.latitudeDelta, 0.000001);

  return {
    x:
      ((coordinate.longitude - (region.longitude - longitudeDelta / 2)) /
        longitudeDelta) *
      mapSize.width,
    y:
      ((region.latitude + latitudeDelta / 2 - coordinate.latitude) /
        latitudeDelta) *
      mapSize.height,
  };
};

const getMarkerBubbleHeight = cluster => {
  if (!cluster) {
    return 0;
  }

  if (cluster.count <= 1) {
    return 74;
  }

  const height = cluster.items.length * 28 + 24;
  return Platform.OS === 'ios'
    ? Math.min(height, IOS_CLUSTER_LIST_MAX_HEIGHT + 20)
    : height;
};

const groupGuesthouses = (guesthouses, region, mapSize) => {
  const map = new Map();

  if (
    !region ||
    !mapSize?.width ||
    !mapSize?.height ||
    !Number.isFinite(region.latitudeDelta) ||
    !Number.isFinite(region.longitudeDelta)
  ) {
    guesthouses.forEach(item => {
      if (!Number.isFinite(item.lat) || !Number.isFinite(item.lng)) {
        return;
      }

      const key = `${item.lat.toFixed(6)}:${item.lng.toFixed(6)}`;
      const current = map.get(key);

      if (current) {
        current.items.push(item);
        return;
      }

      map.set(key, {
        key,
        coordinate: {
          latitude: item.lat,
          longitude: item.lng,
        },
        items: [item],
      });
    });

    return Array.from(map.values()).map(group => {
      const sortedItems = [...group.items].sort((a, b) => {
        if (a.minPrice == null && b.minPrice == null) {
          return 0;
        }
        if (a.minPrice == null) {
          return 1;
        }
        if (b.minPrice == null) {
          return -1;
        }
        return a.minPrice - b.minPrice;
      });

      return {
        ...group,
        key: getClusterKey(group.items),
        count: group.items.length,
        primaryItem: sortedItems[0] ?? group.items[0],
      };
    });
  }

  const longitudeDelta = Math.max(region.longitudeDelta, 0.000001);
  const latitudeDelta = Math.max(region.latitudeDelta, 0.000001);

  const projectPoint = item => ({
    x:
      ((item.lng - (region.longitude - longitudeDelta / 2)) / longitudeDelta) *
      mapSize.width,
    y:
      ((region.latitude + latitudeDelta / 2 - item.lat) / latitudeDelta) *
      mapSize.height,
  });

  const visibleItems = guesthouses.filter(
    item => Number.isFinite(item.lat) && Number.isFinite(item.lng),
  );
  const clusters = [];

  visibleItems.forEach(item => {
    const point = projectPoint(item);
    let matchedCluster = null;

    for (const cluster of clusters) {
      const dx = cluster.screenX - point.x;
      const dy = cluster.screenY - point.y;
      const distance = Math.sqrt(dx * dx + dy * dy);

      if (distance <= CLUSTER_DISTANCE_PX) {
        matchedCluster = cluster;
        break;
      }
    }

    if (!matchedCluster) {
      clusters.push({
        items: [item],
        screenX: point.x,
        screenY: point.y,
        latSum: item.lat,
        lngSum: item.lng,
      });
      return;
    }

    matchedCluster.items.push(item);
    matchedCluster.latSum += item.lat;
    matchedCluster.lngSum += item.lng;

    const count = matchedCluster.items.length;
    matchedCluster.screenX =
      (matchedCluster.screenX * (count - 1) + point.x) / count;
    matchedCluster.screenY =
      (matchedCluster.screenY * (count - 1) + point.y) / count;
  });

  return clusters.map(group => {
    const sortedItems = [...group.items].sort((a, b) => {
      if (a.minPrice == null && b.minPrice == null) {
        return 0;
      }
      if (a.minPrice == null) {
        return 1;
      }
      if (b.minPrice == null) {
        return -1;
      }
      return a.minPrice - b.minPrice;
    });

    return {
      key: getClusterKey(group.items),
      coordinate: {
        latitude: group.latSum / group.items.length,
        longitude: group.lngSum / group.items.length,
      },
      items: group.items,
      count: group.items.length,
      primaryItem: sortedItems[0] ?? group.items[0],
    };
  });
};

const requestLocationPermission = async () => {
  if (Platform.OS === 'web') {
    return true;
  }

  if (Platform.OS === 'ios') {
    return true;
  }

  const hasFinePermission = await PermissionsAndroid.check(
    PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
  );
  const hasCoarsePermission = await PermissionsAndroid.check(
    PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
  );

  if (hasFinePermission || hasCoarsePermission) {
    return {
      granted: true,
      enableHighAccuracy: hasFinePermission,
    };
  }

  const granted = await PermissionsAndroid.requestMultiple([
    PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
    PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
  ]);

  const fineGranted =
    granted[PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION] ===
    PermissionsAndroid.RESULTS.GRANTED;
  const coarseGranted =
    granted[PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION] ===
    PermissionsAndroid.RESULTS.GRANTED;

  return {
    granted: fineGranted || coarseGranted,
    enableHighAccuracy: fineGranted,
  };
};

const showLocationPermissionAlert = () => {
  Alert.alert(
    i18n.t('common.locationPermissionIsRequired'),
    i18n.t('common.toUseYourCurrentLocationPleaseAllowLocationAccessIn'),

    [
      {text: i18n.t('common.cancel'), style: 'cancel'},
      {
        text: i18n.t('common.openSettings'),
        onPress: () => Linking.openSettings(),
      },
    ],
  );
};

const getCurrentPositionAsync = options =>
  new Promise((resolve, reject) => {
    Geolocation.getCurrentPosition(resolve, reject, options);
  });

const getAndroidCurrentPosition = async () => {
  try {
    return await getCurrentPositionAsync({
      enableHighAccuracy: false,
      timeout: 3000,
      maximumAge: 5 * 60 * 1000,
    });
  } catch (error) {
    if (error?.code !== 3) {
      throw error;
    }

    return getCurrentPositionAsync({
      enableHighAccuracy: false,
      timeout: 60000,
      maximumAge: 0,
    });
  }
};

const GuesthouseListMap = ({
  route,
  guesthouses,
  embedded = false,
  checkIn: checkInProp,
  checkOut: checkOutProp,
  guestCount: guestCountProp,
  regionIds: regionIdsProp,
  regionBounds: regionBoundsProp,
  serviceRegion = 'ALL',
  serviceRegionBounds,
  onBoundsChange,
  sortBy = 'RECOMMEND',
  filterParams = EMPTY_FILTER_PARAMS,
  resetKey,
  onPressListToggle,
}) => {
  const {t} = useTranslation();
  const navigation = useNavigation();
  const language = useLocaleStore(state => state.language);
  const lastCenteredGuesthouseIdRef = useRef(null);
  const mapRequestRef = useRef(0);
  const awaitingRegionCameraRef = useRef(false);
  const cameraInitializedRef = useRef(false);
  const activeFetchKeyRef = useRef(null);
  const lastFetchKeyRef = useRef(null);
  const sourceGuesthouses = useMemo(
    () => normalizeGuesthouses(guesthouses ?? route?.params?.guesthouses),
    [guesthouses, route?.params?.guesthouses],
  );
  const checkIn = checkInProp ?? route?.params?.checkIn;
  const checkOut = checkOutProp ?? route?.params?.checkOut;
  const guestCount = guestCountProp ?? route?.params?.guestCount ?? 1;
  const regionIds = useMemo(
    () => regionIdsProp ?? route?.params?.regionIds ?? [],
    [regionIdsProp, route?.params?.regionIds],
  );
  const presetBounds = useMemo(
    () =>
      regionBoundsProp ??
      route?.params?.regionBounds ??
      getGuesthouseMapBoundsByRegionIds(regionIds),
    [regionBoundsProp, route?.params?.regionBounds, regionIds],
  );
  const presetRegion = useMemo(
    () => getMapRegionFromBounds(presetBounds),
    [presetBounds],
  );

  const mapRef = useRef(null);
  const imageScrollRef = useRef(null);
  const currentLocationRequestRef = useRef(false);
  const cardPointerStartRef = useRef(null);
  const cardPressSuppressUntilRef = useRef(0);
  const currentLocationPulse = useRef(new Animated.Value(0)).current;
  const [initialRegion] = useState(
    () => presetRegion ?? getRegionFromGuesthouses(sourceGuesthouses),
  );
  const selectedServiceRegion = useMemo(
    () => getMapRegionFromBounds(serviceRegionBounds),
    [serviceRegionBounds],
  );
  const cameraTargetRegion = selectedServiceRegion ?? initialRegion;
  const currentRegionRef = useRef(initialRegion);

  const [mapReady, setMapReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [mapGuesthouses, setMapGuesthouses] = useState(sourceGuesthouses);
  const [selectedClusterKey, setSelectedClusterKey] = useState(null);
  const [selectedGuesthouseId, setSelectedGuesthouseId] = useState(null);
  const [pendingBounds, setPendingBounds] = useState(null);
  const [lastFetchedBounds, setLastFetchedBounds] = useState(null);
  const [hasFetchedMapGuesthouses, setHasFetchedMapGuesthouses] =
    useState(false);
  const [shouldRenderMarkers, setShouldRenderMarkers] = useState(false);
  const [showResearchButton, setShowResearchButton] = useState(false);
  const [currentRegion, setCurrentRegion] = useState(initialRegion);
  const [mapSize, setMapSize] = useState({width: 0, height: 0});
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [isCurrentLocationLoading, setIsCurrentLocationLoading] =
    useState(false);
  const [currentLocation, setCurrentLocation] = useState(null);
  const canRenderMarkers =
    Platform.OS === 'web'
      ? mapReady && mapGuesthouses.length > 0
      : shouldRenderMarkers;

  const clusters = useMemo(
    () => groupGuesthouses(mapGuesthouses, currentRegion, mapSize),
    [mapGuesthouses, currentRegion, mapSize],
  );

  const selectedCluster = useMemo(
    () => clusters.find(item => item.key === selectedClusterKey) ?? null,
    [clusters, selectedClusterKey],
  );
  const orderedClusters = useMemo(() => {
    if (!selectedClusterKey) {
      return clusters;
    }

    const normalClusters = clusters.filter(
      item => item.key !== selectedClusterKey,
    );
    const activeCluster = clusters.find(
      item => item.key === selectedClusterKey,
    );

    return activeCluster ? [...normalClusters, activeCluster] : clusters;
  }, [clusters, selectedClusterKey]);
  const selectedItem = useMemo(() => {
    if (!selectedCluster) {
      return null;
    }

    return (
      selectedCluster.items.find(
        item => String(item.id) === String(selectedGuesthouseId),
      ) ??
      selectedCluster.primaryItem ??
      null
    );
  }, [selectedCluster, selectedGuesthouseId]);
  const selectedGlobalIndex = useMemo(() => {
    if (!selectedItem) {
      return -1;
    }

    return mapGuesthouses.findIndex(
      item => String(item.id) === String(selectedItem.id),
    );
  }, [mapGuesthouses, selectedItem]);
  const selectedImageUrls = useMemo(
    () => getGuesthouseImageUrls(selectedItem),
    [selectedItem],
  );

  useEffect(() => {
    prefetchImageUrls(selectedImageUrls, {limit: 4});
  }, [selectedImageUrls]);
  const markerBubblePosition = useMemo(() => {
    const point = getMapPointFromCoordinate(
      selectedCluster?.coordinate,
      currentRegion,
      mapSize,
    );

    if (!point || !selectedCluster) {
      return null;
    }

    return {
      left:
        Platform.OS === 'ios'
          ? Math.max(
              0,
              Math.min(
                point.x - MARKER_BUBBLE_WIDTH / 2,
                mapSize.width - MARKER_BUBBLE_WIDTH,
              ),
            )
          : point.x - MARKER_BUBBLE_WIDTH / 2,
      top:
        Platform.OS === 'ios'
          ? Math.max(8, point.y - getMarkerBubbleHeight(selectedCluster) - 12)
          : point.y - getMarkerBubbleHeight(selectedCluster) - 12,
    };
  }, [currentRegion, mapSize, selectedCluster]);
  const currentLocationMarkerPosition = useMemo(() => {
    const point = getMapPointFromCoordinate(
      currentLocation,
      currentRegion,
      mapSize,
    );

    if (!point) {
      return null;
    }

    return {
      left: point.x - 22,
      top: point.y - 22,
    };
  }, [currentLocation, currentRegion, mapSize]);
  const currentLocationPulseStyle = useMemo(
    () => ({
      opacity: currentLocationPulse.interpolate({
        inputRange: [0, 0.7, 1],
        outputRange: [0.35, 0.16, 0],
      }),
      transform: [
        {
          scale: currentLocationPulse.interpolate({
            inputRange: [0, 1],
            outputRange: [0.65, 1.7],
          }),
        },
      ],
    }),
    [currentLocationPulse],
  );

  useEffect(() => {
    const animation = Animated.loop(
      Animated.timing(currentLocationPulse, {
        toValue: 1,
        duration: 1800,
        useNativeDriver: true,
      }),
    );

    animation.start();

    return () => {
      animation.stop();
      currentLocationPulse.setValue(0);
    };
  }, [currentLocationPulse]);

  useEffect(() => {
    setCurrentRegion(initialRegion);
  }, [initialRegion]);

  useEffect(() => {
    currentRegionRef.current = currentRegion;
  }, [currentRegion]);

  useEffect(() => {
    setSelectedImageIndex(0);
    imageScrollRef.current?.scrollTo?.({x: 0, animated: false});
  }, [selectedItem?.id]);

  useEffect(() => {
    if (!mapReady || !cameraTargetRegion) {
      return;
    }

    mapRef.current?.animateRegionTo({
      ...centerRegionToNaverRegion(
        cameraTargetRegion,
        serviceRegion === 'ALL' && Boolean(selectedServiceRegion),
      ),
      duration: 1,
    });
  }, [cameraTargetRegion, mapReady, selectedServiceRegion, serviceRegion]);

  useEffect(() => {
    if (!selectedClusterKey) {
      return;
    }

    if (clusters.some(item => item.key === selectedClusterKey)) {
      return;
    }

    const nextCluster = clusters.find(item =>
      item.items.some(
        guesthouse => String(guesthouse.id) === String(selectedGuesthouseId),
      ),
    );

    if (nextCluster) {
      setSelectedClusterKey(nextCluster.key);
      return;
    }

    setSelectedClusterKey(null);
    setSelectedGuesthouseId(null);
  }, [clusters, selectedClusterKey, selectedGuesthouseId]);

  useEffect(() => {
    if (!selectedCluster) {
      setSelectedGuesthouseId(null);
      return;
    }

    const hasSelectedGuesthouse = selectedCluster.items.some(
      item => String(item.id) === String(selectedGuesthouseId),
    );

    if (!hasSelectedGuesthouse) {
      setSelectedGuesthouseId(selectedCluster.primaryItem?.id ?? null);
    }
  }, [selectedCluster, selectedGuesthouseId]);

  useEffect(() => {
    mapRequestRef.current += 1;
    activeFetchKeyRef.current = null;
    lastFetchKeyRef.current = null;
    setMapGuesthouses([]);
    setHasFetchedMapGuesthouses(false);
    setShouldRenderMarkers(false);
  }, [language, checkIn, checkOut, guestCount, filterParams, serviceRegion, sortBy]);

  useEffect(() => {
    if (!resetKey) {
      return;
    }

    mapRequestRef.current += 1;
    activeFetchKeyRef.current = null;
    lastFetchKeyRef.current = null;
    setHasFetchedMapGuesthouses(false);
    setShouldRenderMarkers(false);
    setPendingBounds(null);
    setShowResearchButton(false);
    setSelectedClusterKey(null);
    setSelectedGuesthouseId(null);
    setCurrentRegion(cameraTargetRegion);

    if (mapReady && cameraTargetRegion) {
      mapRef.current?.animateRegionTo({
        ...centerRegionToNaverRegion(
          cameraTargetRegion,
          serviceRegion === 'ALL' && Boolean(selectedServiceRegion),
        ),
        duration: 1,
      });
    }
  }, [
    cameraTargetRegion,
    mapReady,
    resetKey,
    selectedServiceRegion,
    serviceRegion,
  ]);

  const getCurrentBounds = useCallback(async () => {
    return getBoundsFromRegion(currentRegionRef.current);
  }, []);

  const fetchMapGuesthouses = useCallback(
    async bounds => {
      if (
        !checkIn ||
        !checkOut ||
        !bounds ||
        language !== useLocaleStore.getState().language
      ) {
        return;
      }

      const fetchKey = getMapFetchKey({
        language,
        bounds,
        checkIn,
        checkOut,
        guestCount,
        sortBy,
        filterParams: {...filterParams, region: serviceRegion},
      });

      if (
        activeFetchKeyRef.current === fetchKey ||
        lastFetchKeyRef.current === fetchKey
      ) {
        return;
      }

      const requestId = ++mapRequestRef.current;
      const cachedGuesthouses = getCachedMapFetchResult(fetchKey);
      if (cachedGuesthouses) {
        activeFetchKeyRef.current = null;
        setLoading(false);
        setMapGuesthouses(cachedGuesthouses);
        setLastFetchedBounds(bounds);
        setHasFetchedMapGuesthouses(true);
        setShouldRenderMarkers(true);
        setPendingBounds(null);
        setShowResearchButton(false);
        lastFetchKeyRef.current = fetchKey;
        return;
      }

      activeFetchKeyRef.current = fetchKey;
      setLoading(true);

      try {
        let fetchPromise = activeMapFetchPromises.get(fetchKey);

        if (!fetchPromise) {
          fetchPromise = (async () => {
            const response = await regionGuesthouseApi.getGuesthouseMap({
              checkIn,
              checkOut,
              guestCount,
              sortBy,
              ...filterParams,
              region: serviceRegion,
              ...bounds,
            });

            const responseData = response?.data;
            let nextGuesthouses = normalizeGuesthouses(
              getGuesthouseResponseItems(responseData),
            );

            if (
              Platform.OS === 'web' &&
              language === useLocaleStore.getState().language &&
              nextGuesthouses.filter(hasValidGuesthouseCoordinate).length === 0
            ) {
              const fallbackResponse =
                await regionGuesthouseApi.getGuesthouseList({
                  checkIn,
                  checkOut,
                  guestCount,
                  page: 0,
                  size: 100,
                  sortBy,
                  ...filterParams,
                  region: serviceRegion,
                  ...bounds,
                });

              nextGuesthouses = normalizeGuesthouses(
                getGuesthouseListFallbackItems(fallbackResponse?.data),
              );
            }

            return nextGuesthouses;
          })();

          activeMapFetchPromises.set(fetchKey, fetchPromise);
        }

        const nextGuesthouses = await fetchPromise;

        if (language !== useLocaleStore.getState().language) return;
        storeMapFetchResult(fetchKey, nextGuesthouses);

        if (requestId !== mapRequestRef.current) {
          return;
        }
        setMapGuesthouses(nextGuesthouses);
        setLastFetchedBounds(bounds);
        setHasFetchedMapGuesthouses(true);
        setPendingBounds(null);
        setShowResearchButton(false);
        lastFetchKeyRef.current = fetchKey;
      } catch (error) {
        console.warn('지도 게스트하우스 조회 실패', error);
      } finally {
        activeMapFetchPromises.delete(fetchKey);
        if (activeFetchKeyRef.current === fetchKey) {
          activeFetchKeyRef.current = null;
        }
        if (requestId === mapRequestRef.current) {
          setLoading(false);
        }
      }
    },
    [language, checkIn, checkOut, filterParams, guestCount, serviceRegion, sortBy],
  );

  useEffect(() => {
    if (!mapReady || !hasFetchedMapGuesthouses) {
      setShouldRenderMarkers(false);
      return undefined;
    }

    if (Platform.OS === 'web') {
      setShouldRenderMarkers(true);
      return undefined;
    }

    const handle = InteractionManager.runAfterInteractions(() => {
      setShouldRenderMarkers(true);
    });

    return () => {
      handle.cancel?.();
    };
  }, [hasFetchedMapGuesthouses, mapReady]);

  useEffect(() => {
    if (!mapReady || !serviceRegionBounds) {
      awaitingRegionCameraRef.current = false;
      return;
    }
    awaitingRegionCameraRef.current = true;
    setSelectedClusterKey(null);
    setSelectedGuesthouseId(null);
    mapRef.current?.animateRegionTo({
      ...centerRegionToNaverRegion(
        getMapRegionFromBounds(serviceRegionBounds),
        serviceRegion === 'ALL',
      ),
      duration: 1,
    });
    onBoundsChange?.(serviceRegionBounds);
    fetchMapGuesthouses(serviceRegionBounds);
  }, [
    fetchMapGuesthouses,
    mapReady,
    onBoundsChange,
    serviceRegion,
    serviceRegionBounds,
  ]);

  useEffect(() => {
    if (
      !mapReady ||
      !cameraInitializedRef.current ||
      awaitingRegionCameraRef.current ||
      (Platform.OS === 'ios' && serviceRegionBounds)
    ) {
      return;
    }
    getCurrentBounds().then(bounds => {
      onBoundsChange?.(bounds);
      fetchMapGuesthouses(bounds);
    });
  }, [
    mapReady,
    fetchMapGuesthouses,
    getCurrentBounds,
    onBoundsChange,
    serviceRegionBounds,
  ]);

  useEffect(
    () => () => {
      mapRequestRef.current += 1;
    },
    [],
  );

  const handleRegionChangeComplete = useCallback(
    async region => {
      setCurrentRegion(region);

      const bounds = getBoundsFromRegion(region);

      if (!bounds || !lastFetchedBounds) {
        return;
      }

      if (shouldSuggestResearch(bounds, lastFetchedBounds)) {
        setPendingBounds(bounds);
        setShowResearchButton(true);
        return;
      }

      setPendingBounds(null);
      setShowResearchButton(false);
    },
    [lastFetchedBounds],
  );

  const handleCameraIdle = useCallback(
    params => {
      const region = {
        latitude: params.latitude,
        longitude: params.longitude,
        latitudeDelta:
          params.region?.latitudeDelta ?? currentRegion.latitudeDelta,
        longitudeDelta:
          params.region?.longitudeDelta ?? currentRegion.longitudeDelta,
      };

      currentRegionRef.current = region;
      const bounds = getBoundsFromRegion(region);
      onBoundsChange?.(bounds);
      // With explicit region bounds the region effect owns the first request.
      // iOS emits intermediate camera-idle events during initial positioning.
      const shouldFetch =
        (!cameraInitializedRef.current || awaitingRegionCameraRef.current) &&
        !(Platform.OS === 'ios' && serviceRegionBounds);
      cameraInitializedRef.current = true;
      awaitingRegionCameraRef.current = false;
      handleRegionChangeComplete(region);
      if (shouldFetch) {
        fetchMapGuesthouses(bounds);
      }
    },
    [
      currentRegion,
      handleRegionChangeComplete,
      fetchMapGuesthouses,
      onBoundsChange,
      serviceRegionBounds,
    ],
  );

  const handleMapLayout = useCallback(event => {
    const {width, height} = event.nativeEvent.layout;

    setMapSize(prev =>
      prev.width === width && prev.height === height ? prev : {width, height},
    );
  }, []);

  const handleClearSelection = useCallback(() => {
    setSelectedClusterKey(null);
    setSelectedGuesthouseId(null);
  }, []);

  const moveToCurrentLocation = useCallback(async () => {
    if (currentLocationRequestRef.current) {
      return;
    }

    currentLocationRequestRef.current = true;
    setIsCurrentLocationLoading(true);

    try {
      const permission = await requestLocationPermission();
      const granted =
        typeof permission === 'boolean' ? permission : permission.granted;
      const enableHighAccuracy =
        Platform.OS === 'ios' &&
        (typeof permission === 'boolean'
          ? permission
          : permission.enableHighAccuracy);

      if (!granted) {
        showLocationPermissionAlert();
        return;
      }

      const position =
        Platform.OS === 'android'
          ? await getAndroidCurrentPosition()
          : await getCurrentPositionAsync({
              enableHighAccuracy,
              timeout: 10000,
              maximumAge: 30000,
            });
      const nextRegion = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        latitudeDelta: 0.02,
        longitudeDelta: 0.02,
      };

      setCurrentLocation({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      });
      setCurrentRegion(nextRegion);
      handleClearSelection();
      mapRef.current?.animateRegionTo({
        ...centerRegionToNaverRegion(nextRegion),
        duration: CURRENT_LOCATION_ANIMATION_MS,
      });
    } catch (error) {
      console.warn('현재 위치 조회 실패', error);
      if (Platform.OS === 'ios' && error?.code === 1) {
        showLocationPermissionAlert();
        return;
      }

      Alert.alert(t('common.failedToRetrieveCurrentLocation'));
    } finally {
      currentLocationRequestRef.current = false;
      setIsCurrentLocationLoading(false);
    }
  }, [handleClearSelection, t]);

  const handlePressMarker = useCallback(cluster => {
    setSelectedClusterKey(cluster.key);
    setSelectedGuesthouseId(cluster.primaryItem?.id ?? null);
  }, []);

  const handlePressClusterListItem = useCallback((cluster, item) => {
    setSelectedClusterKey(cluster.key);
    setSelectedGuesthouseId(item.id);
  }, []);

  const handleSelectGuesthouseFromGlobalList = useCallback(
    guesthouse => {
      if (!guesthouse) {
        return;
      }

      setSelectedGuesthouseId(guesthouse.id);

      const nextCluster = clusters.find(cluster =>
        cluster.items.some(item => String(item.id) === String(guesthouse.id)),
      );

      setSelectedClusterKey(nextCluster?.key ?? null);
    },
    [clusters],
  );

  const handleSwipePrevCard = useCallback(() => {
    if (mapGuesthouses.length <= 1 || selectedGlobalIndex < 0) {
      return;
    }

    const nextIndex =
      selectedGlobalIndex <= 0
        ? mapGuesthouses.length - 1
        : selectedGlobalIndex - 1;

    handleSelectGuesthouseFromGlobalList(mapGuesthouses[nextIndex]);
  }, [
    handleSelectGuesthouseFromGlobalList,
    mapGuesthouses,
    selectedGlobalIndex,
  ]);

  const handleSwipeNextCard = useCallback(() => {
    if (mapGuesthouses.length <= 1 || selectedGlobalIndex < 0) {
      return;
    }

    const nextIndex =
      selectedGlobalIndex >= mapGuesthouses.length - 1
        ? 0
        : selectedGlobalIndex + 1;

    handleSelectGuesthouseFromGlobalList(mapGuesthouses[nextIndex]);
  }, [
    handleSelectGuesthouseFromGlobalList,
    mapGuesthouses,
    selectedGlobalIndex,
  ]);

  const scrollToImageIndex = useCallback(
    index => {
      if (selectedImageUrls.length <= 1) {
        return;
      }

      const maxIndex = selectedImageUrls.length - 1;
      const nextIndex = index < 0 ? maxIndex : index > maxIndex ? 0 : index;

      setSelectedImageIndex(nextIndex);
      imageScrollRef.current?.scrollTo?.({
        x: nextIndex * DETAIL_IMAGE_SCROLL_STEP,
        animated: true,
      });
    },
    [selectedImageUrls.length],
  );

  const handlePressPrevImage = useCallback(
    event => {
      event?.stopPropagation?.();
      scrollToImageIndex(selectedImageIndex - 1);
    },
    [scrollToImageIndex, selectedImageIndex],
  );

  const handlePressNextImage = useCallback(
    event => {
      event?.stopPropagation?.();
      scrollToImageIndex(selectedImageIndex + 1);
    },
    [scrollToImageIndex, selectedImageIndex],
  );

  const handleImageScrollEnd = useCallback(
    event => {
      if (selectedImageUrls.length <= 1) {
        return;
      }

      const offsetX = event.nativeEvent.contentOffset.x;
      const maxIndex = selectedImageUrls.length - 1;
      const nextIndex = Math.min(
        Math.max(Math.round(offsetX / DETAIL_IMAGE_SCROLL_STEP), 0),
        maxIndex,
      );

      setSelectedImageIndex(nextIndex);
    },
    [selectedImageUrls.length],
  );

  const centerToGuesthouse = useCallback(
    guesthouse => {
      if (
        !mapRef.current ||
        !guesthouse ||
        !Number.isFinite(guesthouse.lat) ||
        !Number.isFinite(guesthouse.lng)
      ) {
        return;
      }

      const nextRegion = {
        latitude: guesthouse.lat,
        longitude: guesthouse.lng,
        latitudeDelta:
          currentRegion?.latitudeDelta ?? DEFAULT_REGION.latitudeDelta,
        longitudeDelta:
          currentRegion?.longitudeDelta ?? DEFAULT_REGION.longitudeDelta,
      };

      setCurrentRegion(nextRegion);
      mapRef.current.animateRegionTo({
        ...centerRegionToNaverRegion(nextRegion),
        duration: GUESTHOUSE_FOCUS_ANIMATION_MS,
      });
    },
    [currentRegion],
  );

  useEffect(() => {
    if (selectedGlobalIndex < 0 || mapGuesthouses.length <= 1) {
      return;
    }

    const preloadOffsets = [-2, -1, 1, 2];
    const preloadUrls = preloadOffsets
      .map(offset => {
        const nextIndex =
          (selectedGlobalIndex + offset + mapGuesthouses.length) %
          mapGuesthouses.length;
        return getGuesthouseThumbnailUrl(mapGuesthouses[nextIndex]);
      })
      .filter(Boolean);

    prefetchImageUrls(preloadUrls, {limit: 6});
  }, [mapGuesthouses, selectedGlobalIndex]);

  useEffect(() => {
    if (!mapReady || !selectedItem || !selectedGuesthouseId) {
      lastCenteredGuesthouseIdRef.current = null;
      return;
    }

    if (lastCenteredGuesthouseIdRef.current === selectedGuesthouseId) {
      return;
    }

    lastCenteredGuesthouseIdRef.current = selectedGuesthouseId;
    centerToGuesthouse(selectedItem);
  }, [mapReady, selectedGuesthouseId, selectedItem, centerToGuesthouse]);

  const cardPanResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_, gestureState) =>
          Math.abs(gestureState.dx) >
            (Platform.OS === 'web' ? WEB_CARD_DRAG_THRESHOLD_PX : 12) &&
          Math.abs(gestureState.dx) > Math.abs(gestureState.dy),
        onMoveShouldSetPanResponderCapture: (_, gestureState) =>
          Math.abs(gestureState.dx) >
            (Platform.OS === 'web' ? WEB_CARD_DRAG_THRESHOLD_PX : 12) &&
          Math.abs(gestureState.dx) > Math.abs(gestureState.dy),
        onPanResponderRelease: (_, gestureState) => {
          if (Platform.OS === 'web') {
            cardPressSuppressUntilRef.current =
              Date.now() + WEB_CARD_PRESS_SUPPRESSION_MS;
          }

          if (gestureState.dx <= -50) {
            handleSwipeNextCard();
            return;
          }

          if (gestureState.dx >= 50) {
            handleSwipePrevCard();
          }
        },
      }),
    [handleSwipeNextCard, handleSwipePrevCard],
  );

  const handlePressCard = useCallback(() => {
    if (!selectedItem) {
      return;
    }

    if (
      Platform.OS === 'web' &&
      Date.now() < cardPressSuppressUntilRef.current
    ) {
      return;
    }

    navigateWebGuesthouseDetailFromMap({
      navigation,
      guesthouseId: selectedItem.id,
      detailParams: {
        checkIn,
        checkOut,
        guestCount,
        onLikeChange: (id, nextIsLiked) => {
          setMapGuesthouses(prev =>
            prev.map(item =>
              String(item.id ?? item.guesthouseId) === String(id)
                ? {
                    ...item,
                    isLiked: nextIsLiked,
                    isFavorite: nextIsLiked,
                  }
                : item,
            ),
          );
        },
      },
      mapParams: {
        mapResetKey: resetKey,
        regionBounds: presetBounds,
      },
    });
  }, [
    navigation,
    presetBounds,
    resetKey,
    selectedItem,
    checkIn,
    checkOut,
    guestCount,
  ]);

  const handleToggleFavorite = useCallback(() => {
    if (!selectedItem) {
      return;
    }

    toggleFavorite({
      type: 'guesthouse',
      id: selectedItem.id,
      isLiked: selectedItem.isLiked,
      setList: setMapGuesthouses,
    });
  }, [selectedItem]);

  const renderClusterListItem = item => {
    const isReserved = isGuesthouseReserved(item);

    return (
      <TouchableOpacity
        activeOpacity={1}
        key={String(item.id)}
        style={styles.clusterListItem}
        onPress={() => handlePressClusterListItem(selectedCluster, item)}>
        <View
          style={[
            styles.clusterListIcon,
            isReserved && styles.clusterListIconReserved,
          ]}>
          <HomeIcon width={10} height={10} />
        </View>
        <Text
          numberOfLines={1}
          style={[FONTS.fs_12_medium, styles.clusterListName]}>
          {item.name}
        </Text>
        <Text
          style={[
            FONTS.fs_12_medium,
            styles.clusterListPrice,
            isReserved && styles.reservedPriceText,
          ]}>
          {getPriceLabel(item)}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {!embedded && (
        <View style={styles.headerContainer}>
          <Header
            title={t('guesthouse.guesthouseMap')}
            showBackButton={false}
          />
        </View>
      )}

      <View style={styles.mapContainer}>
        <NaverMapView
          ref={mapRef}
          style={styles.map}
          initialRegion={centerRegionToNaverRegion(
            cameraTargetRegion,
            serviceRegion === 'ALL' && Boolean(selectedServiceRegion),
          )}
          onLayout={handleMapLayout}
          onInitialized={() => setMapReady(true)}
          onCameraChanged={params => {
            if (params.reason === 'Gesture' || params.reason === 'Tap') {
              handleClearSelection();
            }
          }}
          onCameraIdle={handleCameraIdle}>
          {canRenderMarkers &&
            orderedClusters.map(cluster => {
              const isSelected = cluster.key === selectedCluster?.key;
              const isSoldOutCluster = isClusterReserved(cluster);

              return (
                <NaverMapMarkerOverlay
                  key={cluster.key}
                  latitude={cluster.coordinate.latitude}
                  longitude={cluster.coordinate.longitude}
                  anchor={MARKER_ANCHOR}
                  width={52}
                  height={52}
                  zIndex={isSelected ? 999 : 1}
                  onTap={() => handlePressMarker(cluster)}>
                  <View
                    collapsable={false}
                    style={styles.markerWrap}
                    pointerEvents="box-none">
                    <TouchableOpacity
                      activeOpacity={1}
                      style={styles.markerContainer}
                      onPress={() => handlePressMarker(cluster)}>
                      {isSelected ? (
                        <View
                          style={[
                            styles.selectedMarkerDot,
                            isSoldOutCluster &&
                              styles.selectedMarkerDotReserved,
                          ]}
                        />
                      ) : (
                        <View
                          style={[
                            styles.homeMarker,
                            isSoldOutCluster && styles.homeMarkerReserved,
                          ]}>
                          <HomeIcon width={18} height={18} />
                        </View>
                      )}
                      {!isSelected && cluster.count > 1 && (
                        <View style={styles.markerCountBadge}>
                          <Text
                            style={[
                              FONTS.fs_12_medium,
                              styles.markerCountText,
                            ]}>
                            {cluster.count}
                          </Text>
                        </View>
                      )}
                    </TouchableOpacity>
                  </View>
                </NaverMapMarkerOverlay>
              );
            })}
        </NaverMapView>

        {currentLocationMarkerPosition && (
          <View
            pointerEvents="none"
            style={[
              styles.currentLocationMarkerOverlay,
              currentLocationMarkerPosition,
            ]}>
            <Animated.View
              style={[
                styles.currentLocationMarkerPulse,
                currentLocationPulseStyle,
              ]}
            />

            <View style={styles.currentLocationMarkerOuter}>
              <View style={styles.currentLocationMarkerInner} />
            </View>
          </View>
        )}

        {selectedCluster && markerBubblePosition && (
          <View
            pointerEvents="box-none"
            style={[styles.markerBubbleOverlay, markerBubblePosition]}>
            <View
              style={[
                styles.markerBubble,
                isClusterReserved(selectedCluster) &&
                  styles.markerBubbleReserved,
              ]}>
              {selectedCluster.count > 1 ? (
                Platform.OS === 'ios' && selectedCluster.items.length > 6 ? (
                  <FlatList
                    key={selectedCluster.key}
                    data={selectedCluster.items}
                    keyExtractor={item => String(item.id)}
                    renderItem={({item}) => renderClusterListItem(item)}
                    style={[
                      styles.iosClusterList,
                      {height: IOS_CLUSTER_LIST_MAX_HEIGHT},
                    ]}
                    contentContainerStyle={styles.iosClusterListContent}
                    ItemSeparatorComponent={ClusterListSeparator}
                    initialNumToRender={6}
                    maxToRenderPerBatch={6}
                    windowSize={3}
                    nestedScrollEnabled
                  />
                ) : (
                  <View style={styles.clusterList}>
                    {selectedCluster.items.map(renderClusterListItem)}
                  </View>
                )
              ) : (
                <View style={styles.singleMarkerContent}>
                  <View
                    style={[
                      styles.homeMarker,
                      isGuesthouseReserved(selectedCluster.primaryItem) &&
                        styles.homeMarkerReserved,
                    ]}>
                    <HomeIcon width={18} height={18} />
                  </View>
                  <View style={styles.singleMarkerTextWrap}>
                    <Text
                      numberOfLines={1}
                      style={[FONTS.fs_12_medium, styles.singleMarkerName]}>
                      {selectedCluster.primaryItem.name}
                    </Text>
                    <Text
                      style={[
                        FONTS.fs_12_medium,
                        styles.singleMarkerPrice,
                        isGuesthouseReserved(selectedCluster.primaryItem) &&
                          styles.reservedPriceText,
                      ]}>
                      {getPriceLabel(selectedCluster.primaryItem)}
                    </Text>
                  </View>
                </View>
              )}
              <View
                style={[
                  styles.markerBubbleTail,
                  isClusterReserved(selectedCluster) &&
                    styles.markerBubbleTailReserved,
                ]}
              />
            </View>
          </View>
        )}

        {showResearchButton && (
          <View style={styles.researchButtonContainer}>
            <TouchableOpacity
              activeOpacity={1}
              style={styles.researchButton}
              onPress={() => fetchMapGuesthouses(pendingBounds)}>
              <Text style={[FONTS.fs_12_medium, styles.researchButtonText]}>
                {t('guesthouse.searchThisAreaAgain')}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {!selectedItem && (
          <View style={styles.bottomControlRow}>
            <TouchableOpacity
              activeOpacity={1}
              disabled={isCurrentLocationLoading}
              style={[
                styles.currentLocationButton,
                isCurrentLocationLoading &&
                  styles.currentLocationButtonDisabled,
              ]}
              onPress={moveToCurrentLocation}>
              <TargetIcon width={20} height={20} />
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={1}
              style={styles.listToggleButton}
              onPress={onPressListToggle}>
              <ListIcon width={20} height={20} />
              <Text style={[FONTS.fs_14_medium, styles.listToggleButtonText]}>
                {t('guesthouse.list')}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {loading && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="small" color={COLORS.primary_orange} />
          </View>
        )}

        {!loading && hasFetchedMapGuesthouses && clusters.length === 0 && (
          <View style={styles.emptyCard}>
            <Text style={[FONTS.fs_14_medium, styles.emptyTitle]}>
              {t('guesthouse.thereAreNoAccommodationsInThisMapAreaThatFit')}
            </Text>
          </View>
        )}

        {!loading && selectedItem && (
          <View style={styles.cardArea}>
            <View style={styles.cardTopControlRow}>
              <TouchableOpacity
                activeOpacity={1}
                disabled={isCurrentLocationLoading}
                style={[
                  styles.currentLocationButton,
                  isCurrentLocationLoading &&
                    styles.currentLocationButtonDisabled,
                ]}
                onPress={moveToCurrentLocation}>
                <TargetIcon width={20} height={20} />
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={1}
                style={styles.listToggleButton}
                onPress={onPressListToggle}>
                <ListIcon width={20} height={20} />
                <Text style={[FONTS.fs_14_medium, styles.listToggleButtonText]}>
                  {t('guesthouse.list')}
                </Text>
              </TouchableOpacity>
            </View>
            <View {...cardPanResponder.panHandlers}>
              <TouchableOpacity
                activeOpacity={1}
                style={styles.detailCard}
                onPointerDown={event => {
                  if (Platform.OS !== 'web') {
                    return;
                  }

                  cardPointerStartRef.current = {
                    x: event?.clientX ?? 0,
                    y: event?.clientY ?? 0,
                  };
                }}
                onPointerMove={event => {
                  if (Platform.OS !== 'web' || !cardPointerStartRef.current) {
                    return;
                  }

                  const dx = Math.abs(
                    (event?.clientX ?? 0) - cardPointerStartRef.current.x,
                  );
                  const dy = Math.abs(
                    (event?.clientY ?? 0) - cardPointerStartRef.current.y,
                  );

                  if (
                    dx > WEB_CARD_DRAG_THRESHOLD_PX ||
                    dy > WEB_CARD_DRAG_THRESHOLD_PX
                  ) {
                    cardPressSuppressUntilRef.current =
                      Date.now() + WEB_CARD_PRESS_SUPPRESSION_MS;
                  }
                }}
                onPointerUp={() => {
                  if (Platform.OS === 'web') {
                    cardPointerStartRef.current = null;
                  }
                }}
                onWheel={() => {
                  if (Platform.OS === 'web') {
                    cardPressSuppressUntilRef.current =
                      Date.now() + WEB_CARD_PRESS_SUPPRESSION_MS;
                  }
                }}
                onPress={handlePressCard}>
                <View style={styles.detailHeader}>
                  <View style={styles.detailWrap}>
                    <Text
                      numberOfLines={1}
                      style={[FONTS.fs_18_semibold, styles.detailTitle]}>
                      {selectedItem.name}
                    </Text>
                    <TouchableOpacity
                      activeOpacity={1}
                      hitSlop={8}
                      style={styles.favoriteButton}
                      onPress={event => {
                        event.stopPropagation?.();
                        handleToggleFavorite();
                      }}>
                      {selectedItem.isLiked ? (
                        <FillHeart width={20} height={20} />
                      ) : (
                        <EmptyHeart width={20} height={20} />
                      )}
                    </TouchableOpacity>
                  </View>
                  <View style={styles.detailWrap}>
                    <Text
                      numberOfLines={1}
                      style={[FONTS.fs_12_medium, styles.detailAddress]}>
                      {trimJejuPrefix(selectedItem.address)}
                    </Text>
                    <Text
                      style={[
                        FONTS.fs_18_semibold,
                        styles.detailPrice,
                        (selectedItem.isReserved ||
                          selectedItem.minPrice == null) &&
                          styles.reservedPriceText,
                      ]}>
                      {selectedItem.isReserved || selectedItem.minPrice == null
                        ? t('common.reservationDeadline')
                        : t('guesthouse.valueWon', {
                            value1: selectedItem.minPrice.toLocaleString(),
                          })}
                    </Text>
                  </View>
                </View>

                <View style={styles.tagRow}>
                  {(selectedItem.hashtags ?? [])
                    .slice(0, 3)
                    .map((tag, index) => (
                      <View key={`${tag}-${index}`} style={styles.tagChip}>
                        <Text style={[FONTS.fs_12_medium, styles.tagText]}>
                          {tag}
                        </Text>
                      </View>
                    ))}
                </View>

                {selectedImageUrls.length > 1 && (
                  <View style={styles.imageSwitchContainer}>
                    <TouchableOpacity
                      activeOpacity={1}
                      style={styles.imageSwitchButton}
                      onPress={handlePressPrevImage}>
                      <ChevronLeft width={14} height={14} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      activeOpacity={1}
                      style={styles.imageSwitchButton}
                      onPress={handlePressNextImage}>
                      <ChevronRight width={14} height={14} />
                    </TouchableOpacity>
                  </View>
                )}

                <ScrollView
                  ref={imageScrollRef}
                  horizontal
                  nestedScrollEnabled
                  showsHorizontalScrollIndicator={false}
                  onMomentumScrollEnd={handleImageScrollEnd}
                  onScrollEndDrag={handleImageScrollEnd}
                  contentContainerStyle={styles.imageRow}>
                  {selectedImageUrls.length > 0 ? (
                    selectedImageUrls.map((imageUrl, index) => (
                      <AppImage
                        key={`${imageUrl}-${index}`}
                        uri={imageUrl}
                        style={styles.detailImage}
                      />
                    ))
                  ) : (
                    <View
                      style={[
                        styles.detailImage,
                        styles.detailImagePlaceholder,
                      ]}
                    />
                  )}
                </ScrollView>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>
    </View>
  );
};

export default GuesthouseListMap;
