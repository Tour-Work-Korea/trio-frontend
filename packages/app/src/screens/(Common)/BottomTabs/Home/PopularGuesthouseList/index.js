import withDiscoveryLanguage from '../../withDiscoveryLanguage';
import ScreenSkeleton from './LoadingSkeleton';
import {useTranslation} from 'react-i18next';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  ActivityIndicator,
  Platform,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import dayjs from 'dayjs';

const {width: SCREEN_WIDTH} = Dimensions.get('window');
const APP_FRAME_WIDTH =
  Platform.OS === 'web' ? Math.min(SCREEN_WIDTH, 430) : SCREEN_WIDTH;

import {FONTS} from '@constants/fonts';
import {COLORS} from '@constants/colors';
import styles from './PopularGuesthouseList.styles';
import userGuesthouseApi from '@utils/api/userGuesthouseApi';
import {trimJejuPrefix} from '@utils/formatAddress';
import {toggleFavorite} from '@utils/toggleFavorite';
import {prefetchImageUrls} from '@components/AppImage';
import AppImage from '@screens/_components/ContentImage';

import HeaderImg from '@assets/images/guesthouse_popular_header.svg';
import StarIcon from '@assets/images/star_white.svg';
import LeftChevron from '@assets/images/chevron_left_white.svg';
import FillHeart from '@assets/images/heart_filled.svg';
import EmptyHeart from '@assets/images/heart_empty.svg';

const PAGE_SIZE = 10;
const TRENDING_CARD_WIDTH = APP_FRAME_WIDTH * 0.9;
const TRENDING_CARD_GAP = 16;
const TRENDING_SNAP_INTERVAL = TRENDING_CARD_WIDTH + TRENDING_CARD_GAP;

const PopularGuesthouseList = () => {
  const {t, i18n} = useTranslation();
  const isEnglish = i18n.resolvedLanguage === 'en';
  const navigation = useNavigation();
  const [guesthouses, setGuesthouses] = useState([]);
  const [page, setPage] = useState(0);
  const [hasNext, setHasNext] = useState(true);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(0);

  const scrollViewRef = useRef(null);
  const loadingMoreRef = useRef(false);

  const today = dayjs();
  const tomorrow = today.add(1, 'day');

  const getTagLabels = item =>
    (Array.isArray(item.hashtags) ? item.hashtags : [])
      .map(tag =>
        typeof tag === 'string' ? tag : tag?.hashtag ?? tag?.name ?? null,
      )
      .filter(Boolean)
      .slice(0, 3);

  const getRatingInfo = avgRating => {
    const num = Number(avgRating);
    const valid = Number.isFinite(num) && num > 0;
    return {hasRating: valid, text: valid ? num.toFixed(1) : '0.0'};
  };

  const normalizeGuesthouses = useCallback(
    (list = []) =>
      list.map(it => ({
        ...it,
        isLiked: Boolean(it?.isLiked ?? it?.isFavorite ?? it?.favorite),
      })),
    [],
  );

  // ScrollView용 무한스크롤 로딩
  const loadMore = async () => {
    if (!hasNext || loading || loadingMoreRef.current) return;

    loadingMoreRef.current = true;
    setLoading(true);

    try {
      const {data} = await userGuesthouseApi.getPopularGuesthouses({
        page: page + 1,
        size: PAGE_SIZE,
      });

      const normalized = normalizeGuesthouses(data?.content ?? []);
      setGuesthouses(prev => [...prev, ...normalized]);
      prefetchImageUrls(
        normalized.map(item => item.thumbnailUrl),
        {limit: 8},
      );
      setPage(page + 1);
      setHasNext(!data?.last);
    } catch (e) {
      console.warn('추가 로딩 실패', e);
    } finally {
      setLoading(false);
      loadingMoreRef.current = false;
    }
  };

  // 최초 로딩
  const fetchInitial = useCallback(async () => {
    setInitialLoading(true);

    try {
      const {data} = await userGuesthouseApi.getPopularGuesthouses({
        page: 0,
        size: PAGE_SIZE,
      });

      const normalized = normalizeGuesthouses(data?.content ?? []);

      setGuesthouses(normalized);
      prefetchImageUrls(
        normalized.map(item => item.thumbnailUrl),
        {limit: 8},
      );
      setPage(0);
      setHasNext(!data?.last);
    } catch (e) {
      console.warn('초기 로딩 실패', e);
      setGuesthouses([]);
    } finally {
      setInitialLoading(false);
    }
  }, [normalizeGuesthouses]);

  useEffect(() => {
    fetchInitial();
  }, [fetchInitial]);

  const trendingList = guesthouses.slice(0, 3);
  const restList = guesthouses.slice(3);

  // --- 카드 UI들 (FlatList 제거, 컴포넌트만 재사용) ---
  const TrendingCard = ({item, style}) => {
    const {hasRating, text} = getRatingInfo(item.avgRating);
    return (
      <TouchableOpacity
        activeOpacity={1}
        style={[
          styles.trendingCard,
          {width: TRENDING_CARD_WIDTH, marginRight: TRENDING_CARD_GAP},
          style,
        ]}
        onPress={() =>
          navigation.navigate('GuesthouseDetail', {
            id: item.guesthouseId,
            checkIn: today.format('YYYY-MM-DD'),
            checkOut: tomorrow.format('YYYY-MM-DD'),
            guestCount: 1,
          })
        }>
        {item.thumbnailUrl ? (
          <AppImage uri={item.thumbnailUrl} style={styles.trendingImage} />
        ) : (
          <View
            style={[
              styles.trendingImage,
              {backgroundColor: COLORS.grayscale_200},
            ]}
          />
        )}

        {hasRating && (
          <View style={styles.trendingRating}>
            <View style={styles.ratingRow}>
              <StarIcon width={14} height={14} />
              <Text style={[FONTS.fs_14_medium, styles.ratingText]}>
                {text}
              </Text>
            </View>
          </View>
        )}

        <View style={styles.trendingInfo}>
          <Text style={[FONTS.fs_16_semibold, styles.trendingName]}>
            {item.guesthouseName}
          </Text>

          {Number(item.minAmount) > 0 ? (
            <View style={styles.trendingPriceContainer}>
              {!isEnglish && (
                <Text style={[FONTS.fs_12_medium, styles.trendingPrice]}>
                  {t('common.lowestPrice')}
                </Text>
              )}
              <Text style={[FONTS.fs_16_semibold, styles.trendingPriceText]}>
                {item.minAmount?.toLocaleString()}
                {t('common.won_989c0f')}
              </Text>
            </View>
          ) : (
            <View style={styles.trendingPriceContainer}>
              <Text
                style={[
                  FONTS.fs_16_semibold,
                  styles.trendingPriceText,
                  {color: COLORS.grayscale_300},
                ]}>
                {t('common.reservationDeadline')}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.trendingTag}>
          <View style={styles.tags}>
            {getTagLabels(item).map((tag, index) => (
              <Text key={`${tag}-${index}`} style={styles.tag}>
                {tag}
              </Text>
            ))}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const PopularCard = ({item}) => {
    const {hasRating, text} = getRatingInfo(item.avgRating);
    const handleToggleFavorite = () => {
      toggleFavorite({
        type: 'guesthouse',
        id: item.guesthouseId,
        isLiked: item.isLiked,
        setList: setGuesthouses,
      });
    };

    return (
      <TouchableOpacity
        activeOpacity={1}
        style={styles.popularCard}
        onPress={() =>
          navigation.navigate('GuesthouseDetail', {
            id: item.guesthouseId,
            checkIn: today.format('YYYY-MM-DD'),
            checkOut: tomorrow.format('YYYY-MM-DD'),
            guestCount: 1,
          })
        }>
        <View style={styles.imgRatingContainer}>
          {item.thumbnailUrl ? (
            <AppImage uri={item.thumbnailUrl} style={styles.popularImage} />
          ) : (
            <View
              style={[
                styles.popularImage,
                {backgroundColor: COLORS.grayscale_200},
              ]}
            />
          )}
          {hasRating && (
            <View style={styles.rating}>
              <StarIcon width={14} height={14} />
              <Text style={[FONTS.fs_12_medium, styles.ratingText]}>
                {text}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.popularInfo}>
          <View style={styles.tagRow}>
            {getTagLabels(item).map((tag, index) => (
              <View key={`${tag}-${index}`} style={styles.tagContainer}>
                <Text style={[FONTS.fs_body, styles.tagText]}>{tag}</Text>
              </View>
            ))}
            <TouchableOpacity
              activeOpacity={1}
              style={styles.heartIcon}
              onPress={handleToggleFavorite}>
              {item.isLiked ? (
                <FillHeart width={20} height={20} />
              ) : (
                <EmptyHeart width={20} height={20} />
              )}
            </TouchableOpacity>
          </View>

          <Text
            style={[FONTS.fs_16_medium, styles.popularName]}
            numberOfLines={1}>
            {item.guesthouseName}
          </Text>
          {item.guesthouseAddress ? (
            <Text
              style={[FONTS.fs_12_medium, styles.popularAddress]}
              numberOfLines={1}>
              {trimJejuPrefix(item.guesthouseAddress)}
            </Text>
          ) : null}

          <View style={styles.popularBottomRow}>
            {Number(item.minAmount) > 0 ? (
              <Text style={[FONTS.fs_18_semibold, styles.popularPrice]}>
                {item.minAmount?.toLocaleString()}
                {t('common.won_989c0f')}
              </Text>
            ) : (
              <Text style={[FONTS.fs_16_semibold, styles.popularEmptyPrice]}>
                {t('common.reservationDeadline')}
              </Text>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  // --- UI 구성 ---
  return (
    <View style={styles.container}>
      {initialLoading ? (
        <ScreenSkeleton layout={styles} />
      ) : (
        <ScrollView
          ref={scrollViewRef}
          onScroll={({nativeEvent}) => {
            const bottomReached =
              nativeEvent.layoutMeasurement.height +
                nativeEvent.contentOffset.y >=
              nativeEvent.contentSize.height - 200;

            if (bottomReached) loadMore();
          }}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}>
          {/* --- 상단 헤더 --- */}
          <View style={styles.headerContainer}>
            <HeaderImg style={styles.headerImg} />
            <View style={styles.headerTitle}>
              <TouchableOpacity
                activeOpacity={1}
                style={styles.backButton}
                onPress={() => navigation.goBack()}>
                <LeftChevron width={28} height={28} />
              </TouchableOpacity>
              <Text style={[FONTS.fs_20_semibold, styles.headerTitleText]}>
                {t('guesthouse.popularGuesthouses')}
              </Text>
            </View>

            <View style={styles.headerSubtitle}>
              <Text style={[FONTS.fs_16_medium, styles.headerSubtitleText]}>
                {t('guesthouse.weVeCollectedOnlyTheMostPopularGuesthouses')}
              </Text>
            </View>
          </View>

          {/* 지금 뜨는 게하 */}
          <Text style={[FONTS.fs_16_semibold, styles.title]}>
            {t('guesthouse.whatSUpNow')}
          </Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.trendingList}
            onScroll={e => {
              if (!trendingList.length) return;

              const offsetX = e.nativeEvent.contentOffset.x;
              const page = Math.round(offsetX / TRENDING_SNAP_INTERVAL);
              const clamped = Math.max(
                0,
                Math.min(page, trendingList.length - 1),
              );
              setCurrentPage(clamped);
            }}
            scrollEventThrottle={16}
            contentContainerStyle={{
              paddingHorizontal: (APP_FRAME_WIDTH - TRENDING_CARD_WIDTH) / 2,
            }}
            decelerationRate="fast"
            snapToInterval={TRENDING_SNAP_INTERVAL}
            snapToAlignment="start">
            {trendingList.map((item, index) => {
              const isLast = index === trendingList.length - 1;
              return (
                <TrendingCard
                  key={item.guesthouseId}
                  item={item}
                  style={isLast && {marginRight: 0}}
                />
              );
            })}
          </ScrollView>

          {/* 인디케이터 */}
          <View style={styles.indicatorContainer}>
            {trendingList.map((_, index) => (
              <View
                key={index}
                style={[
                  styles.indicatorDot,
                  currentPage === index && styles.indicatorDotActive,
                ]}
              />
            ))}
          </View>

          {/* 믿고 가는 인기 게하 */}
          <Text style={[FONTS.fs_16_semibold, styles.title]}>
            {t('guesthouse.aPopularGuesthouseYouCanTrust')}
          </Text>

          {restList.map(item => (
            <PopularCard key={item.guesthouseId} item={item} />
          ))}

          {/* --- 하단 로딩 --- */}
          {loading && hasNext && (
            <View style={{paddingVertical: 20}}>
              <ActivityIndicator size="small" color={COLORS.grayscale_400} />
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
};

export default withDiscoveryLanguage(PopularGuesthouseList);
