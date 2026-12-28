import PartyBanners from './PartyBanners';
import useLocaleStore from '@stores/localeStore';
import ScreenSkeleton from './LoadingSkeleton';
import {useTranslation} from 'react-i18next';
import React, {useEffect, useMemo, useRef, useState, useCallback} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  ScrollView,
  Platform,
  RefreshControl,
} from 'react-native';
import dayjs from 'dayjs';
import {useFocusEffect, useNavigation} from '@react-navigation/native';

import {FONTS} from '@constants/fonts';
import styles from './MeetMain.styles';
import MeetFilterModal from '@components/modals/Meet/MeetFilterModal';
import MeetSortModal from '@components/modals/Meet/MeetSortModal';
import userMeetApi from '@utils/api/userMeetApi';
import {toggleFavorite} from '@utils/toggleFavorite';
import {prefetchImageUrls} from '@components/AppImage';
import AppImage from '@screens/_components/ContentImage';
import {formatServiceRegion} from '@utils/formatServiceRegion';
import {getPartyGuesthouseId} from '@utils/partyGuesthouse';

import SearchIcon from '@assets/images/search_gray.svg';
import FilterIcon from '@assets/images/filter_gray.svg';
import ActiveFilterIcon from '@assets/images/scarlet_filter.svg';
import {formatCurrency} from '@utils/localeFormat';
import ChevronRightBlue from '@assets/images/chevron_right_blue.svg';
import HeartEmpty from '@assets/images/heart_empty.svg';
import HeartFilled from '@assets/images/heart_filled.svg';
import PeopleIcon from '@assets/images/people_gray.svg';
import MapPinIcon from '@assets/images/map_pin_fill_gray.svg';

import {meetScales, stayTypes} from '@constants/meetOptions';
import RegionChips from '@screens/(Common)/BottomTabs/Guesthouse/regions/RegionChips';
import {useMeetRegionStore} from '../regions/store';
import {withPartyRegion} from '../regions/params';

const DEFAULT_FILTERS = {
  hasApplied: false,
  isGuest: null,
  priceOption: 'all',
};

const FILTER_LABEL_KEYS = {
  POTLUCK: 'common.potluck',
  DINNER_PARTY: 'common.dinnerParty',
  BOOK: 'common.reading',
  WALK: 'common.walk',
  PROGRAM: 'common.program',
  FROM_3_TO_10: 'meet.310People',
  FROM_11_TO_20: 'meet.1120People',
  FROM_21_TO_30: 'meet.2130People',
  FROM_31_TO_60: 'meet.3160People',
  FREE: 'common.free',
  UNDER_10000: 'meet.lessThan10000Won',
  UNDER_30000: 'meet.lessThan30000Won',
  UNDER_50000: 'meet.lessThan50000Won',
};

const getPartyDisplayKey = party => {
  if (party?.applicationType === 'ADVANCE') {
    return [
      party?.contentId,
      party?.partyGroupId,
      party?.guesthouseId,
      party?.partyTitle,
      party?.partyImageUrl,
    ]
      .filter(Boolean)
      .join('|');
  }

  return String(party?.partyId ?? '');
};

const getPartyStartDateTime = party =>
  party?.partyStartDateTime ??
  (party?.eventDate && party?.partyStartTime
    ? `${party.eventDate}T${party.partyStartTime}`
    : party?.eventDate);

const getDateEventDisplayKey = party => {
  const templateId =
    party?.partyTemplateId ?? party?.contentId ?? party?.partyGroupId;

  if (templateId != null) {
    return `template:${templateId}`;
  }

  return [
    party?.guesthouseId ?? party?.guesthouseName,
    party?.partyTitle,
    party?.partyImageUrl,
    party?.partyStartTime,
    party?.partyEndTime,
  ]
    .filter(value => value != null && value !== '')
    .join('|');
};

const getPartyPrice = party => {
  const optionPrices = Array.isArray(party?.priceOptions)
    ? party.priceOptions
        .map(option => option?.amount)
        .filter(value => value != null && value !== '')
        .map(Number)
        .filter(Number.isFinite)
    : [];

  if (optionPrices.length > 0) {
    return Math.min(...optionPrices);
  }

  const legacyPrices = [
    party?.amount,
    party?.femaleAmount,
    party?.nonGuestAmount,
    party?.maleNonAmount,
    party?.femaleNonAmount,
  ]
    .filter(value => value != null && value !== '')
    .map(Number)
    .filter(Number.isFinite);

  return legacyPrices.length > 0 ? Math.min(...legacyPrices) : 0;
};

const MeetMain = () => {
  const language = useLocaleStore(state => state.language);
  const {t} = useTranslation();
  const navigation = useNavigation();
  const inFlightKeyRef = useRef(null);
  const requestIdRef = useRef(0);
  const lastSuccessfulRequestRef = useRef(null);
  const region = useMeetRegionStore(state => state.region);
  const setRegion = useMeetRegionStore(state => state.setRegion);

  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [filterInitialScrollTarget, setFilterInitialScrollTarget] =
    useState(null);
  const [sortModalVisible, setSortModalVisible] = useState(false);
  const [sortOption, setSortOption] = useState('RECOMMEND');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);

  const [scaleId, setScaleId] = useState(null);
  const [stayId, setStayId] = useState(null);

  const isBigById = useMemo(
    () => Object.fromEntries(meetScales.map(s => [s.id, s.isBigParty])),
    [],
  );
  const isGuestById = useMemo(
    () => Object.fromEntries(stayTypes.map(s => [s.id, s.isGuest])),
    [],
  );

  const [meets, setMeets] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const requestKey = useMemo(
    () => JSON.stringify({language, sortOption, scaleId, stayId, filters, region}),
    [language, sortOption, scaleId, stayId, filters, region],
  );

  const fetchRecent = useCallback(
    async (force = false) => {
      if (inFlightKeyRef.current === requestKey) {
        return;
      }

      const cached = lastSuccessfulRequestRef.current;
      if (
        Platform.OS !== 'web' &&
        !force &&
        cached?.key === requestKey &&
        Date.now() - cached.completedAt < 30 * 1000
      ) {
        // A different region may still be loading when returning to this cache.
        requestIdRef.current += 1;
        inFlightKeyRef.current = null;
        setMeets(cached.items);
        setLoading(false);
        setRefreshing(false);
        return;
      }

      const requestId = ++requestIdRef.current;
      try {
        inFlightKeyRef.current = requestKey;
        setLoading(true);
        setRefreshing(force);
        if (cached?.key !== requestKey) {
          setMeets([]);
        }

        const params = withPartyRegion({sortBy: sortOption}, region);
        if (scaleId) {
          params.isBigParty = isBigById[scaleId];
        }
        if (stayId) {
          params.isGuest = isGuestById[stayId];
        }
        if (filters.contentTypes?.length) {
          params.contentTypes = filters.contentTypes;
        }
        if (filters.isGuest !== null && filters.isGuest !== undefined) {
          params.isGuest = filters.isGuest;
        }
        if (filters.attendeeRange) {
          params.attendeeRange = filters.attendeeRange;
        }
        if (filters.priceRange) {
          params.priceRange = filters.priceRange;
        }
        if (filters.minPrice !== undefined) {
          params.minPrice = filters.minPrice;
        }
        if (filters.maxPrice !== undefined) {
          params.maxPrice = filters.maxPrice;
        }

        const {data} = await userMeetApi.getRecentParties(params);
        const list = Array.isArray(data) ? data : [];
        if (requestId === requestIdRef.current) {
          lastSuccessfulRequestRef.current = {
            key: requestKey,
            completedAt: Date.now(),
            items: list,
          };
          setMeets(list);
          prefetchImageUrls(
            list.map(item => item.partyImageUrl),
            {limit: 8},
          );
        }
      } catch (e) {
        console.warn('getRecentParties error', e?.response?.data || e?.message);
      } finally {
        if (requestId === requestIdRef.current) {
          inFlightKeyRef.current = null;
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [
      requestKey,
      sortOption,
      scaleId,
      stayId,
      filters,
      region,
      isBigById,
      isGuestById,
    ],
  );

  useFocusEffect(
    useCallback(() => {
      fetchRecent();
    }, [fetchRecent]),
  );

  useEffect(
    () =>
      navigation.addListener?.('blur', () => {
        setFilters(DEFAULT_FILTERS);
        setFilterModalVisible(false);
        setSortModalVisible(false);
        setScaleId(null);
        setStayId(null);
        setSortOption('RECOMMEND');
        setRegion('ALL');
      }),
    [navigation, setRegion],
  );

  const groupedGuesthouses = useMemo(() => {
    const uniqueParties = meets
      .filter(party => party?.scheduleType !== 'DATE_EVENT')
      .reduce(
        (acc, party) => {
          const key = getPartyDisplayKey(party);

          if (!key || acc.seen.has(key)) {
            return acc;
          }

          acc.seen.add(key);
          acc.items.push(party);
          return acc;
        },
        {seen: new Set(), items: []},
      ).items;

    const grouped = uniqueParties.reduce((acc, party) => {
      const guesthouseName = party.guesthouseName || t('common.guestHouse');
      const guesthouseId = getPartyGuesthouseId(party);
      const key = guesthouseId
        ? `guesthouse:${guesthouseId}`
        : `party:${getPartyDisplayKey(party)}`;
      if (!acc.has(key)) {
        acc.set(key, {
          guesthouseId,
          guesthouseName,
          parties: [],
        });
      }
      acc.get(key).parties.push(party);
      return acc;
    }, new Map());
    return Array.from(grouped.values());
  }, [meets, t]);

  const dateEvents = useMemo(() => {
    const now = dayjs();

    const sortedEvents = meets
      .filter(party => party?.scheduleType === 'DATE_EVENT')
      .filter(party => {
        const start = dayjs(getPartyStartDateTime(party));
        return (
          party?.eventStatus !== 'ENDED' &&
          start.isValid() &&
          start.isAfter(now)
        );
      })
      .sort(
        (a, b) =>
          dayjs(getPartyStartDateTime(a)).valueOf() -
          dayjs(getPartyStartDateTime(b)).valueOf(),
      );

    return sortedEvents.reduce(
      (acc, party) => {
        const key = getDateEventDisplayKey(party);

        if (!key || acc.seen.has(key)) {
          return acc;
        }

        acc.seen.add(key);
        acc.items.push(party);
        return acc;
      },
      {seen: new Set(), items: []},
    ).items;
  }, [meets]);

  function formatWhenTime(isoStr) {
    const d = dayjs(isoStr);
    return `${
      d.hour() < 12 ? t('common.morning') : t('common.afternoon')
    } ${d.format('h:mm')}`;
  }

  const handleToggleFavorite = async item => {
    try {
      await toggleFavorite({
        type: 'party',
        id: item.partyId,
        isLiked: item.isLiked,
        setList: setMeets,
      });
    } catch (error) {
      console.warn('파티 즐겨찾기 토글 실패', error?.response?.data?.message);
    }
  };

  const openParty = item =>
    navigation.navigate('MeetDetail', {partyId: item.partyId});

  const openGuesthouse = guesthouseId =>
    navigation.navigate('GuesthouseDetail', {
      id: guesthouseId,
      checkIn: dayjs().format('YYYY-MM-DD'),
      checkOut: dayjs().add(1, 'day').format('YYYY-MM-DD'),
      guestCount: 1,
    });

  const renderGuesthouseButton = (guesthouseId, style, compact = false) =>
    !!guesthouseId && (
      <TouchableOpacity
        accessibilityRole="button"
        style={[styles.partyDetailsButton, style]}
        onPress={event => {
          event.stopPropagation();
          openGuesthouse(guesthouseId);
        }}>
        <Text
          style={[
            compact ? FONTS.fs_12_medium : FONTS.fs_14_semibold,
            styles.moveGuesthouseText,
          ]}>
          {t('common.goSeeGuesthouse')}
        </Text>
        <ChevronRightBlue width={compact ? 12 : 14} height={compact ? 12 : 14} />
      </TouchableOpacity>
    );

  const pressFavorite = (event, item) => {
    event.stopPropagation();
    handleToggleFavorite(item);
  };

  // 파티 카드
  const renderPartyItem = (item, guesthouseId) => {
    const isFav = !!item.isLiked;
    return (
      <TouchableOpacity
        key={String(item.partyId)}
        accessibilityRole="button"
        accessibilityLabel={item.partyTitle}
        style={styles.partyCard}
        onPress={() => openParty(item)}>
        <AppImage uri={item.partyImageUrl} style={styles.partyThumb} />
        <View style={styles.partyInfo}>
          <View style={styles.partyTopInfo}>
            <View style={styles.partyTitleRow}>
              <Text
                style={[FONTS.fs_16_semibold, styles.partyTitle]}
                numberOfLines={2}>
                {item.partyTitle}
              </Text>
              <TouchableOpacity
                activeOpacity={1}
                style={styles.partyFavoriteButton}
                hitSlop={8}
                onPress={event => pressFavorite(event, item)}>
                {isFav ? (
                  <HeartFilled width={22} height={22} />
                ) : (
                  <HeartEmpty width={22} height={22} />
                )}
              </TouchableOpacity>
            </View>
            <View style={styles.partyMetaRow}>
              <MapPinIcon width={16} height={16} />
              <Text
                style={[FONTS.fs_12_medium, styles.partyMetaText]}
                numberOfLines={1}>
                {formatServiceRegion(item.regionType)} ·{' '}
                {formatWhenTime(item.partyStartDateTime)}
              </Text>
            </View>
            <View style={styles.partyPeopleRow}>
              <PeopleIcon width={16} height={16} />
              <Text style={[FONTS.fs_12_medium, styles.partyMetaText]}>
                {t('meet.maximumNumberOfPeopleValuePeople', {
                  maxAttendance: item.maxAttendance,
                })}
              </Text>
            </View>
          </View>
          {renderGuesthouseButton(guesthouseId)}
        </View>
      </TouchableOpacity>
    );
  };

  const renderFeatureCard = (item, daily = false) => {
    const guesthouseId = getPartyGuesthouseId(item);
    const start = dayjs(getPartyStartDateTime(item));
    const startTime =
      item?.partyStartTime?.slice(0, 5) ?? start.format('HH:mm');
    const endTime = item?.partyEndTime?.slice(0, 5);
    const scheduleText = daily
      ? item?.partyStartTime?.slice(0, 5) ??
        (start.isValid() ? formatWhenTime(getPartyStartDateTime(item)) : '')
      : `${start.format('YY.MM.DD (ddd)')} · ${startTime}`;
    const price = getPartyPrice(item);

    return (
      <View key={String(item.partyId)} style={styles.eventGroup}>
          {!!guesthouseId && (
            <View style={styles.eventHost}>
              <Text
                style={[FONTS.fs_16_semibold, styles.guesthouseName]}
                numberOfLines={2}>
                {item.guesthouseName || t('common.guestHouse')}
              </Text>
            </View>
          )}
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={item.partyTitle}
          onPress={() => openParty(item)}
          style={[styles.partyCard, styles.eventCard, !daily && styles.dateEventCard]}>
          {daily ? (
            <AppImage uri={item.partyImageUrl} style={styles.eventThumb} />
          ) : (
            <View style={styles.dateEventPhoto}>
              <AppImage uri={item.partyImageUrl} style={styles.dateEventImage} />
            </View>
          )}
          <View
            style={[
              styles.partyInfo,
              styles.eventPartyInfo,
              !daily && styles.dateEventInfo,
            ]}>
            <View style={styles.partyTopInfo}>
              <View style={daily ? styles.partyTitleRow : undefined}>
                <Text
                  style={[FONTS.fs_16_semibold, styles.eventPartyTitle, daily && styles.partyTitle]}
                  numberOfLines={2}>
                  {item.partyTitle}
                </Text>
                {daily && (
                  <TouchableOpacity
                    style={styles.partyFavoriteButton}
                    hitSlop={8}
                    onPress={event => pressFavorite(event, item)}>
                    {item.isLiked ? (
                      <HeartFilled width={22} height={22} />
                    ) : (
                      <HeartEmpty width={22} height={22} />
                    )}
                  </TouchableOpacity>
                )}
              </View>
              <Text style={[FONTS.fs_12_medium, styles.eventMetaText]}>
                {scheduleText}
                {endTime ? ` ~ ${endTime}` : ''}
              </Text>
              <View
                style={[styles.eventMetaGroup, !daily && styles.dateEventMetaGroup]}>
                {!!item.regionType && (
                  <View style={styles.eventMetaRow}>
                    <MapPinIcon width={16} height={16} />
                    <Text
                      style={[FONTS.fs_12_medium, styles.eventMetaText]}
                      numberOfLines={1}>
                      {formatServiceRegion(item.regionType)}
                    </Text>
                  </View>
                )}
                <View style={styles.eventMetaRow}>
                  <PeopleIcon width={16} height={16} />
                  <Text style={[FONTS.fs_12_medium, styles.eventMetaText]}>
                    {t('meet.maximumNumberOfPeopleValuePeople', {
                      maxAttendance: item.maxAttendance,
                    })}
                  </Text>
                </View>
              </View>
            </View>
            <View style={styles.eventFooter}>
              <Text style={[FONTS.fs_14_semibold, styles.eventPrice]}>
                {price === 0
                  ? t('common.free')
                  : t('common.valueWon', {value1: price.toLocaleString('ko-KR')})}
                {!daily && price > 0 ? ' ~' : null}
              </Text>
              {renderGuesthouseButton(guesthouseId, styles.eventDetailsButton, !daily)}
            </View>
          </View>
        </TouchableOpacity>
      </View>
    );
  };

  // 게하 카드
  const renderGuesthouseItem = ({item}) => {
    if (item.parties.length === 1) {
      return (
        <View style={styles.guesthouseSection}>
          {renderFeatureCard(item.parties[0], true)}
        </View>
      );
    }

    const handleMoveGuesthouse = () => {
      if (!item.guesthouseId) {
        return;
      }
      navigation.navigate('GuesthouseDetail', {
        id: item.guesthouseId,
        checkIn: dayjs().format('YYYY-MM-DD'),
        checkOut: dayjs().add(1, 'day').format('YYYY-MM-DD'),
        guestCount: 1,
      });
    };

    return (
      <View style={styles.guesthouseSection}>
        {!!item.guesthouseId && (
          <View style={styles.guesthouseTitleRow}>
            <Text style={[FONTS.fs_16_semibold, styles.guesthouseName]}>
              {item.guesthouseName}
            </Text>
            <TouchableOpacity
              style={styles.moveGuesthouseButton}
              activeOpacity={1}
              onPress={handleMoveGuesthouse}>
              <Text style={[FONTS.fs_12_medium, styles.moveGuesthouseText]}>
                {t('common.goSeeGuesthouse')}
              </Text>
              <ChevronRightBlue width={12} height={12} />
            </TouchableOpacity>
          </View>
        )}

        {/* <View style={styles.chipRow}>
            <View style={[styles.countChip, styles.partyCountChip]}>
              <Text style={[FONTS.fs_12_medium, styles.partyCountText]}>
                게하 파티 {item.parties.length}
              </Text>
            </View>
            <View style={styles.countChip}>
              <Text style={[FONTS.fs_12_medium, styles.eventCountText]}>콘텐츠 0</Text>
            </View>
           </View> */}

        <ScrollView
          horizontal
          nestedScrollEnabled
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.partyList}>
          {item.parties.map(party =>
            renderPartyItem(party, getPartyGuesthouseId(party) ?? item.guesthouseId),
          )}
        </ScrollView>
      </View>
    );
  };

  const openFilterModal = target => {
    setFilterInitialScrollTarget(target ?? null);
    setFilterModalVisible(true);
  };

  const filterLabel = value =>
    FILTER_LABEL_KEYS[value] && t(FILTER_LABEL_KEYS[value]);
  const minPrice = filters.minPrice == null ? null : formatCurrency(filters.minPrice);
  const maxPrice = filters.maxPrice == null ? null : formatCurrency(filters.maxPrice);
  let priceLabel = filterLabel(filters.priceRange);
  if (minPrice && maxPrice) {
    priceLabel = `${minPrice} – ${maxPrice}`;
  } else if (minPrice) {
    priceLabel = `≥ ${minPrice}`;
  } else if (maxPrice) {
    priceLabel = `≤ ${maxPrice}`;
  }
  const quickTags = [
    {
      label: t('common.category'),
      target: 'category',
      selected: filterLabel(filters.contentTypes?.[0]),
    },
    {
      label: t('common.whoShouldParticipate'),
      target: 'guest',
      selected: filters.isGuest === true && t('common.forHotelGuestsOnly'),
    },
    {
      label: t('common.garden'),
      target: 'capacity',
      selected: filterLabel(filters.attendeeRange),
    },
    {label: t('common.price'), target: 'price', selected: priceLabel},
  ];
  const hasActiveFilters =
    region !== 'ALL' || quickTags.some(tag => Boolean(tag.selected));
  const DisplayFilterIcon = hasActiveFilters ? ActiveFilterIcon : FilterIcon;

  return (
    <View style={styles.container}>
      <View style={styles.topContent}>
        <Text style={[FONTS.fs_20_semibold, styles.contentTitle]}>
          {t('common.activity')}
        </Text>
        <Text style={[FONTS.fs_16_medium, styles.contentSubTitle]}>
          {t('meet.findAGuesthouseWithActivity')}
        </Text>
        <TouchableOpacity
          style={styles.searchBox}
          activeOpacity={1}
          onPress={() => navigation.navigate('MeetSearch')}>
          <SearchIcon width={20} height={20} />
          <Text style={[FONTS.fs_14_regular, styles.searchPlaceholder]}>
            {t('meet.whenAndWhereAreYouLeaving')}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.regionBar}>
        <RegionChips value={region} onChange={setRegion} />
      </View>

      <View style={styles.body}>
        <FlatList
          data={groupedGuesthouses}
          {...(Platform.OS !== 'web'
            ? {
                initialNumToRender: 4,
                maxToRenderPerBatch: 4,
                windowSize: 7,
                refreshControl: (
                  <RefreshControl
                    refreshing={refreshing}
                    onRefresh={() => fetchRecent(true)}
                  />
                ),
              }
            : {})}
          keyExtractor={(item, index) =>
            item.guesthouseId
              ? String(item.guesthouseId)
              : `${item.guesthouseName}-${index}`
          }
          renderItem={renderGuesthouseItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <View>
              <PartyBanners key={language} />
              {/* 검색 필터 */}
              <View style={styles.filterHeader}>
                <View style={styles.filterRow}>
                  <TouchableOpacity
                    activeOpacity={1}
                    style={[
                      styles.filterButton,
                      hasActiveFilters && styles.quickTagChipActive,
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{selected: hasActiveFilters}}
                    onPress={() => openFilterModal(null)}>
                    <DisplayFilterIcon width={18} height={18} />
                    <Text
                      style={[
                        FONTS.fs_16_medium,
                        styles.filterText,
                        hasActiveFilters && styles.filterTextActive,
                      ]}>
                      {t('common.filter')}
                    </Text>
                  </TouchableOpacity>

                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.quickTagScroll}>
                    {quickTags.map(tag => (
                      <TouchableOpacity
                        activeOpacity={1}
                        key={tag.target}
                        style={[
                          styles.quickTagChip,
                          tag.selected && styles.quickTagChipActive,
                        ]}
                        accessibilityRole="button"
                        accessibilityState={{selected: Boolean(tag.selected)}}
                        onPress={() => openFilterModal(tag.target)}>
                        <Text style={[FONTS.fs_14_medium, styles.quickTagText]}>
                          {tag.selected || tag.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
                {/* <TouchableOpacity
                activeOpacity={1}
                style={styles.sortButton}
                onPress={() => setSortModalVisible(true)}>
                <SortIcon width={20} height={20} />
                <Text style={[FONTS.fs_16_medium, styles.sortText]}>정렬</Text>
                </TouchableOpacity> */}
              </View>
              {dateEvents.length > 0 && (
                <View style={styles.eventSection}>
                  <Text style={[FONTS.fs_18_semibold, styles.sectionTitle]}>
                    {t('meet.event')}
                  </Text>
                  <Text
                    style={[FONTS.fs_14_regular, styles.sectionDescription]}>
                    {t('meet.experienceSpecialEventsYouDonTWantToMiss')}
                  </Text>
                  <View style={styles.eventList}>
                    {dateEvents.map(item => renderFeatureCard(item))}
                  </View>
                  {groupedGuesthouses.length > 0 && (
                    <View style={styles.dailySectionHeader}>
                      <Text style={[FONTS.fs_18_semibold, styles.sectionTitle]}>
                        {t('meet.dailyActivity')}
                      </Text>
                      <Text
                        style={[
                          FONTS.fs_14_regular,
                          styles.sectionDescription,
                        ]}>
                        {t('meet.makeSpecialMemoriesWithNewPeopleToday')}
                      </Text>
                    </View>
                  )}
                </View>
              )}
            </View>
          }
          ListEmptyComponent={
            loading ? (
              <ScreenSkeleton layout={styles} />
            ) : dateEvents.length === 0 ? (
              <View style={styles.emptyWrap}>
                <Text style={[FONTS.fs_16_regular, styles.emptyText]}>
                  {t('meet.thereIsNoActivityToDisplay')}
                </Text>
              </View>
            ) : null
          }
        />
      </View>

      <MeetFilterModal
        visible={filterModalVisible}
        onClose={() => setFilterModalVisible(false)}
        initialFilters={filters}
        selectedRegion={region}
        initialScrollTarget={filterInitialScrollTarget}
        onApply={next => {
          setFilters(next);
          setScaleId(null);
          setStayId(null);
          setFilterModalVisible(false);
        }}
      />

      <MeetSortModal
        visible={sortModalVisible}
        onClose={() => setSortModalVisible(false)}
        selected={sortOption}
        onSelect={value => {
          setSortOption(value);
          setSortModalVisible(false);
        }}
      />
    </View>
  );
};

export default MeetMain;
