import useLocaleStore from '@stores/localeStore';
import ScreenSkeleton from './LoadingSkeleton';
import {useTranslation} from 'react-i18next';
import React, {useEffect, useRef, useState, useCallback} from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import dayjs from 'dayjs';
import {useNavigation} from '@react-navigation/native';

import {FONTS} from '@constants/fonts';
import {COLORS} from '@constants/colors';
import styles from './MeetSearch.styles';
import userMeetApi from '@utils/api/userMeetApi';
import EmptyState from '@components/EmptyState';
import {formatServiceRegion} from '@utils/formatServiceRegion';
import {formatPartyListPrice} from '@utils/formatPartyListPrice';
import {prefetchImageUrls} from '@components/AppImage';
import AppImage from '@screens/_components/ContentImage';

import SearchIcon from '@assets/images/search_gray.svg';
import HeartEmpty from '@assets/images/heart_empty.svg';
import HeartFilled from '@assets/images/heart_filled.svg';
import ChevronLeft from '@assets/images/chevron_left_gray.svg';
import SearchEmpty from '@assets/images/search_empty.svg';
import RegionChips from '@screens/(Common)/BottomTabs/Guesthouse/regions/RegionChips';
import {useMeetRegionStore} from '../regions/store';
import {withPartyRegion} from '../regions/params';

const mapApiToUI = it => {
  return {
    id: it.partyId,
    placeName: it.guesthouseName,
    title: it.partyTitle,
    regionName: formatServiceRegion(it.regionType),
    thumbnailUri: it.partyImageUrl,
    startAt: it.partyStartDateTime,
    joined: it.numOfAttendance,
    capacity: it.maxAttendance,
    amount: it.amount,
    chargeType: it.chargeType,
    priceOptions: it.priceOptions,
    isLiked: !!it.isLiked,
  };
};

const MeetSearch = () => {
  const language = useLocaleStore(state => state.language);
  const {t} = useTranslation();
  const navigation = useNavigation();
  const region = useMeetRegionStore(state => state.region);
  const setRegion = useMeetRegionStore(state => state.setRegion);

  // 검색/목록/paging 상태
  const [keyword, setKeyword] = useState('');
  const [submittedKeyword, setSubmittedKeyword] = useState('');
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(0);
  const size = 10;
  const [isFetching, setIsFetching] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [hasNext, setHasNext] = useState(true);
  const isFetchingRef = useRef(false);
  const hasUserScrolledRef = useRef(false);
  const requestKeyRef = useRef(null);
  const requestIdRef = useRef(0);

  // 좋아요 토글
  const [favorites, setFavorites] = useState({});

  const toggleFavorite = id => {
    setFavorites(prev => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  // 날짜 출력
  const todayKey = dayjs().format('YYYY-MM-DD');
  const formatWhen = isoStr => {
    const d = dayjs(isoStr);
    const isToday = d.format('YYYY-MM-DD') === todayKey;
    const label =
      (isToday ? t('meet.today') : t('meet.valueDays', {value1: d.date()})) +
      `${
        d.hour() < 12 ? t('common.morning') : t('common.afternoon')
      } ${d.format('h:mm')}`;
    return {isToday, label};
  };

  // 콘텐츠 데이터 로더
  const fetchPage = useCallback(
    async (nextPage, reset = false) => {
      const requestKey = `${language}:${region}:${submittedKeyword}:${nextPage}:${
        reset ? 'reset' : 'append'
      }`;

      if (
        requestKeyRef.current === requestKey ||
        (isFetchingRef.current && !reset)
      ) {
        return;
      }

      const requestId = ++requestIdRef.current;
      isFetchingRef.current = true;
      requestKeyRef.current = requestKey;
      setIsFetching(true);
      try {
        const params = withPartyRegion(
          {
            searchKeyword: submittedKeyword,
            sortBy: 'RECOMMEND',
            page: nextPage,
            size,
          },
          region,
        );
        const {data} = await userMeetApi.searchParties(params);
        const content = Array.isArray(data?.content) ? data.content : [];
        const mapped = content.map(mapApiToUI);
        if (requestIdRef.current !== requestId) {
          return;
        }
        prefetchImageUrls(
          mapped.map(item => item.thumbnailUri),
          {limit: 8},
        );

        setItems(prev => (reset ? mapped : [...prev, ...mapped]));
        setPage(nextPage);
        setHasNext(
          typeof data?.last === 'boolean' ? !data.last : mapped.length === size,
        );
      } catch (e) {
        console.log('searchParties error', e);
        if (requestIdRef.current === requestId) {
          setHasNext(false);
        }
      } finally {
        if (requestIdRef.current === requestId) {
          isFetchingRef.current = false;
          requestKeyRef.current = null;
          setIsFetching(false);
          setRefreshing(false);
        }
      }
    },
    [language, region, submittedKeyword],
  );

  // 언어, 검색어, 지역이 바뀌면 이전 페이지를 이어 붙이지 않는다.
  useEffect(() => {
    hasUserScrolledRef.current = false;
    setItems([]);
    setPage(0);
    setHasNext(true);
    fetchPage(0, true);
  }, [fetchPage]);

  // 검색 실행
  const submitSearch = () => {
    hasUserScrolledRef.current = false;
    setRefreshing(true);
    setHasNext(true);
    const nextKeyword = keyword.trim();
    if (nextKeyword === submittedKeyword) {
      fetchPage(0, true);
      return;
    }
    setSubmittedKeyword(nextKeyword);
  };

  // 당겨서 새로고침
  const onRefresh = () => {
    hasUserScrolledRef.current = false;
    setRefreshing(true);
    setHasNext(true);
    fetchPage(0, true);
  };

  // 무한 스크롤
  const loadMore = () => {
    if (isFetchingRef.current || !hasNext || !hasUserScrolledRef.current) {
      return;
    }

    fetchPage(page + 1, false);
  };

  const handleScrollBeginDrag = () => {
    hasUserScrolledRef.current = true;
  };

  // 콘텐츠 리스트
  const renderItem = ({item}) => {
    const when = formatWhen(item.startAt);
    const isFav = favorites[item.id] ?? item.isLiked;

    return (
      <TouchableOpacity
        activeOpacity={1}
        style={styles.itemWrap}
        onPress={() => navigation.navigate('MeetDetail', {partyId: item.id})}>
        <View style={styles.itemTopWrap}>
          <AppImage uri={item.thumbnailUri} style={styles.thumbnail} />
          <View style={styles.infoWrap}>
            <View style={styles.nameHeartWrap}>
              <Text
                style={[FONTS.fs_12_medium, styles.placeText]}
                numberOfLines={1}>
                {item.placeName}
              </Text>
              <TouchableOpacity
                activeOpacity={1}
                onPress={() => toggleFavorite(item.id)}>
                {isFav ? (
                  <HeartFilled width={20} height={20} />
                ) : (
                  <HeartEmpty width={20} height={20} />
                )}
              </TouchableOpacity>
            </View>
            <View style={styles.titleCapacityWrap}>
              <Text
                style={[FONTS.fs_14_medium, styles.titleText]}
                numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={[FONTS.fs_12_medium, styles.countText]}>
                {item.joined}/{item.capacity}
                {t('common.peopleUnit')}
              </Text>
            </View>
            <Text style={[FONTS.fs_18_semibold, styles.priceText]}>
              {formatPartyListPrice(item, t)}
            </Text>
          </View>
        </View>

        <View style={styles.itemBottomWrap}>
          <Text style={[FONTS.fs_12_medium, styles.addressText]}>
            {item.regionName}
          </Text>
          <Text
            style={[
              FONTS.fs_12_medium,
              styles.timeText,
              when.isToday && styles.timeTextToday,
            ]}>
            {when.label}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {/* 헤더 */}
      <View style={styles.header}>
        <TouchableOpacity
          activeOpacity={1}
          style={styles.backButton}
          onPress={() => navigation.goBack()}>
          <ChevronLeft width={24} height={24} />
        </TouchableOpacity>
        <Text style={[FONTS.fs_20_semibold, styles.headerTitle]}>
          {t('common.activity')}
        </Text>
      </View>

      {/* 검색창 */}
      <View style={styles.searchBox}>
        <SearchIcon width={24} height={24} />
        <TextInput
          placeholder={t('meet.isThereActivityYouAreLookingFor')}
          style={[FONTS.fs_14_regular, styles.input]}
          placeholderTextColor={COLORS.grayscale_600}
          value={keyword}
          onChangeText={setKeyword}
          onSubmitEditing={submitSearch} // 엔터로 검색
          returnKeyType="search"
        />
      </View>

      <RegionChips value={region} onChange={setRegion} />

      {/* 콘텐츠 리스트 */}
      <View style={styles.meetListContainer}>
        <Text style={[FONTS.fs_14_medium, styles.sectionTitle]}>
          {t('meet.guestHouseInActivity')}
        </Text>

        <FlatList
          data={items}
          keyExtractor={item => String(item.id)}
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{paddingBottom: 120, gap: 24, flexGrow: 1}}
          onEndReachedThreshold={0.6}
          onEndReached={loadMore}
          onScrollBeginDrag={handleScrollBeginDrag}
          refreshing={refreshing}
          onRefresh={onRefresh}
          ListEmptyComponent={
            !isFetching ? (
              <View
                style={{
                  flex: 1,
                  justifyContent: 'center',
                  alignItems: 'center',
                  marginTop: 120,
                }}>
                <EmptyState
                  icon={SearchEmpty}
                  iconSize={{width: 120, height: 120}}
                  title={t('meet.thereIsNoActivityThatMeetsTheConditions')}
                  description={t('meet.shallWeGoFindYourFavoriteActivity')}
                />
              </View>
            ) : <ScreenSkeleton layout={styles} />
          }
          ListFooterComponent={
            isFetching && items.length > 0 ? (
              <View style={{paddingVertical: 16}}>
                <ActivityIndicator color={COLORS.grayscale_500} />
              </View>
            ) : null
          }
        />
      </View>
    </View>
  );
};

export default MeetSearch;
