import useLocaleStore from '@stores/localeStore';
import {getSharedDetailUrl} from '@screens/_components/sharedDetailLink';
import {API_BASE_URL} from '@env';
import ButtonWhite from '@components/ButtonWhite';
import EmptyState from '@components/EmptyState';
import DetailSkeleton from './LoadingSkeleton';
import {formatCurrency} from '@utils/localeFormat';
import SharedDetailAppPrompt from '@screens/_components/SharedDetailAppPrompt';
import i18n from '@trio/app/src/i18n';
import {useTranslation} from 'react-i18next';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ScrollView,
  Pressable,
  Dimensions,
  Platform,
} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import Clipboard from '@react-native-clipboard/clipboard';
import Toast from 'react-native-toast-message';
import dayjs from 'dayjs';
import 'dayjs/locale/ko';
import Carousel from 'react-native-reanimated-carousel';
import {NaverMapMarkerOverlay} from '@mj-studio/react-native-naver-map';

import {FONTS} from '@constants/fonts';
import {COLORS} from '@constants/colors';
import styles from './MeetDetail.styles';
import NaverMapView from '@components/LocalizedNaverMapView';
import Avatar from '@components/Avatar';
import AppImage from '@screens/_components/ContentImage';
import AdaptiveText from '@components/AdaptiveText';
import userMeetApi from '@utils/api/userMeetApi';
import {toggleFavorite} from '@utils/toggleFavorite';
import useUserStore from '@stores/userStore';
import {showErrorModal} from '@utils/loginModalHub';
import {trimJejuPrefix} from '@utils/formatAddress';
import {openWebLink} from '@utils/openWebLink';
import {getPartyGuesthouseId} from '@utils/partyGuesthouse';
import {partyDetailDeeplink} from '@utils/deeplinkGenerator';
import {openAppOrStoreFromWeb} from '@utils/webOpenApp';
import useSwipeTabs from '@hooks/useSwipeTabs';
import ImageModal from '@components/modals/ImageModal';
import PartyReview from './PartyReview';
import {replaceWebPath} from '@web/navigation';
import {WEB_ROUTES} from '@web/routes';

import ChevronLeft from '@assets/images/chevron_left_white.svg';
import ShareIcon from '@assets/images/share_white.svg';
import HeartEmpty from '@assets/images/heart_empty.svg';
import HeartFilled from '@assets/images/heart_filled.svg';
import EmptyIcon from '@assets/images/meet_reservation_success.svg';
import CalendarIcon from '@assets/images/calendar_gray.svg';
import BellIcon from '@assets/images/warning_alarm_orange.svg';
import HomeIcon from '@assets/images/home_white_filled.svg';
import PartyInfoCategoryIcon from '@assets/images/party_info_category.svg';
import PartyInfoCapacityIcon from '@assets/images/party_info_capacity.svg';
import PartyInfoPriceIcon from '@assets/images/party_info_price.svg';
import PartyInfoEligibilityIcon from '@assets/images/party_info_eligibility.svg';
import ChevroRight from '@assets/images/chevron_right_blue.svg';

const CONTENT_TYPE_LABEL = {
  POTLUCK: 'common.potluck',
  DINNER_PARTY: 'common.dinnerParty',
  BOOK: 'common.reading',
  WALK: 'common.walk',
};

const TABS = [
  {key: 'intro', labelKey: 'meet.activityIntroduction'},
  {key: 'detail', labelKey: 'meet.detailedInformation'},
  {key: 'way', labelKey: 'meet.directions'},
  {key: 'review', labelKey: 'common.review'},
];

const URL_SPLIT_REGEX = /(https?:\/\/[^\s]+|www\.[^\s]+)/gi;
const URL_TEXT_REGEX = /^(https?:\/\/[^\s]+|www\.[^\s]+)$/i;
const TRAILING_URL_PUNCTUATION_REGEX = /[.,!?;:)\]}]+$/;

const renderMeetingPlaceWithLinks = text =>
  text.split(URL_SPLIT_REGEX).map((part, index) => {
    if (!URL_TEXT_REGEX.test(part)) {
      return part;
    }

    const trailingPunctuation = part.match(TRAILING_URL_PUNCTUATION_REGEX)?.[0];
    const linkText = trailingPunctuation
      ? part.slice(0, -trailingPunctuation.length)
      : part;
    const url = /^https?:\/\//i.test(linkText)
      ? linkText
      : `https://${linkText}`;

    return (
      <React.Fragment key={`${index}-${linkText}`}>
        <Text
          style={styles.meetingPlaceLink}
          accessibilityRole="link"
          onPress={() => openWebLink(url)}>
          {linkText}
        </Text>
        {trailingPunctuation ?? ''}
      </React.Fragment>
    );
  });

const {width: SCREEN_W} = Dimensions.get('window');
const IMAGE_H = 280;
const TAB_CONTENT_HORIZONTAL_PADDING = 20;

const isPartyDateOpen = option =>
  option?.partyStatus === 'RECRUIT' &&
  option?.isApplyOpen !== false &&
  option?.isClosed !== true &&
  dayjs(option?.partyStartDateTime).isAfter(dayjs());

const getPartyDateStatusLabel = option => {
  if (isPartyDateOpen(option)) {
    return i18n.t('common.applicationAvailable');
  }

  const statusLabel = {
    CANCELED: i18n.t('common.cancel'),
    DELETED: i18n.t('common.delete'),
    PARTY_END: i18n.t('common.end'),
    RECRUIT_BEFORE: i18n.t('common.recruitmentScheduled'),
    RECRUIT_BLOCK: i18n.t('common.contactUs'),
    RECRUIT_END: i18n.t('common.deadline'),
  }[option?.partyStatus];

  if (statusLabel) {
    return statusLabel;
  }

  const startDateTime = dayjs(option?.partyStartDateTime);
  if (startDateTime.isValid() && !startDateTime.isAfter(dayjs())) {
    return i18n.t('common.deadline');
  }

  if (
    option?.isClosed === true ||
    option?.isApplyOpen === false ||
    Number(option?.numOfAttendance) >= Number(option?.maxAttendance)
  ) {
    return i18n.t('common.deadline');
  }

  return i18n.t('common.applicationNotPossible');
};

const getPartyImageUrl = image =>
  image?.imageUrl ??
  image?.partyImageUrl ??
  image?.url ??
  image?.adminImageUrl ??
  image?.thumbnailUrl ??
  null;

const toArray = value => {
  if (Array.isArray(value)) {
    return value;
  }
  if (value == null) {
    return [];
  }
  return [value];
};

const PartyEventImage = ({uri, width}) => {
  const [aspectRatio, setAspectRatio] = useState(null);

  useEffect(() => {
    if (!uri) {
      setAspectRatio(null);
      return;
    }

    let mounted = true;
    Image.getSize(
      uri,
      (imageWidth, imageHeight) => {
        if (mounted && imageWidth > 0 && imageHeight > 0) {
          setAspectRatio(imageWidth / imageHeight);
        }
      },
      () => {
        if (mounted) {
          setAspectRatio(null);
        }
      },
    );

    return () => {
      mounted = false;
    };
  }, [uri]);

  return (
    <AppImage
      uri={uri}
      style={[
        styles.eventImageBlog,
        {
          width,
          aspectRatio: aspectRatio || 1,
        },
      ]}
      resizeMode="cover"
    />
  );
};

const MeetDetail = () => {
  const {t} = useTranslation();
  const SNACK_TAG_LABEL = {
    PARTY_FOOD: t('meet.catering'),
    PARTY_ALCOHOL: t('meet.alcoholProvided'),
    PARTY_INDIVIDUAL: t('meet.prepareYourself'),
    PARTY_TOGETHER: t('meet.prepareTogether'),
    PARTY_FREE: t('meet.freedom'),
  };
  const PARKING_TAG_LABEL = {
    PARTY_PARKING: t('meet.parkingAvailable'),
    PARTY_GUESTHOUSE_PARKING: t('meet.privateParking'),
    PARTY_PUBLIC_PARKING: t('meet.publicParking'),
    PARTY_STREET_PARKING: t('meet.streetParking'),
    PARTY_NO_PARKING: t('meet.noParking'),
  };

  const PARTY_STATUS_LABEL = {
    RECRUIT_BEFORE: t('common.recruitmentScheduled'),
    RECRUIT: t('common.apply_15e2a7'),
    RECRUIT_END: t('meet.recruitmentDeadline'),
    RECRUIT_BLOCK: t('meet.pleaseInquireSeparately'),
    PARTY_END: t('meet.partyOver'),
    CANCELED: t('meet.canceledParty'),
    DELETED: t('meet.deletedParty'),
  };
  const UNKNOWN_PARTY_STATUS_NOTICE = t(
    'meet.iCanTCheckThePartyStatusPleaseContactThe',
  );
  const NO_RECRUIT_NOTICE = t('meet.pleaseContactTheCompanyToApply');

  const navigation = useNavigation();
  const route = useRoute();
  const {partyId, templateId: routeTemplateId} = route.params ?? {};

  const navigateWebHome = useCallback(() => {
    replaceWebPath(WEB_ROUTES.HOME);
    navigation.navigate('MainTabs', {screen: '홈'});
  }, [navigation]);

  const language = useLocaleStore(state => state.language);
  const detailKey = `${language}:${partyId}`;
  const [detail, setDetail] = useState(null);
  const [loadedDetailKey, setLoadedDetailKey] = useState(null);
  const [detailLoadFailed, setDetailLoadFailed] = useState(false);
  const [liked, setLiked] = useState(false);
  const [detailRetry, setDetailRetry] = useState(0);
  const [imageModalVisible, setImageModalVisible] = useState(false);
  const [imageIndex, setImageIndex] = useState(0);
  const [imageSourceRect, setImageSourceRect] = useState(null);
  const [selectedPartyDateId, setSelectedPartyDateId] = useState(null);
  const headerCarouselRef = useRef(null);
  const imageSourceRefs = useRef(new Map());
  const measureImageSource = useCallback(index => {
    const target = imageSourceRefs.current.get(index);
    if (!target) {
      return;
    }

    if (Platform.OS === 'web' && target.getBoundingClientRect) {
      const rect = target.getBoundingClientRect();
      setImageSourceRect({
        x: rect.left,
        y: rect.top,
        width: rect.width,
        height: rect.height,
        imageIndex: index,
      });
      return;
    }

    target.measureInWindow?.((x, y, width, height) => {
      if (width > 0 && height > 0) {
        setImageSourceRect({x, y, width, height, imageIndex: index});
      }
    });
  }, []);
  const syncHeaderImageIndex = useCallback(
    index => {
      setImageIndex(index);
      headerCarouselRef.current?.scrollTo({index, animated: false});
      requestAnimationFrame(() => measureImageSource(index));
    },
    [measureImageSource],
  );
  const openImageModal = useCallback(
    index => {
      setImageIndex(index);
      setImageSourceRect(null);
      setImageModalVisible(true);
      requestAnimationFrame(() => measureImageSource(index));
    },
    [measureImageSource],
  );

  const [renderedTabs, setRenderedTabs] = useState(
    () => new Set([TABS[0].key]),
  );
  const tabMenuRef = useRef(null);
  const [tabMenuWidth, setTabMenuWidth] = useState(0);
  const {
    pagerRef,
    activeKey,
    activeIndex,
    isActive,
    onTabPress,
    pageWidth,
    swipeEnabled,
    onPagerLayout,
    onScroll,
    onScrollEndDrag,
    onMomentumScrollEnd,
    webSwipeHandlers,
  } = useSwipeTabs({
    tabs: TABS,
    initialKey: 'intro',
  });

  const tabButtonWidth = tabMenuWidth > 0 ? tabMenuWidth / TABS.length : 90;
  const tabButtonStyle = useMemo(
    () => [styles.tabButton, {width: tabButtonWidth}],
    [tabButtonWidth],
  );
  const handleTabMenuLayout = useCallback(event => {
    const width = Number(event?.nativeEvent?.layout?.width ?? 0);
    if (width > 0) {
      setTabMenuWidth(previousWidth =>
        previousWidth === width ? previousWidth : width,
      );
    }
  }, []);

  useEffect(() => {
    if (tabMenuWidth <= 0) {
      return;
    }

    const contentWidth = tabButtonWidth * TABS.length;
    const centeredOffset =
      activeIndex * tabButtonWidth - (tabMenuWidth - tabButtonWidth) / 2;
    const offset = Math.max(
      0,
      Math.min(contentWidth - tabMenuWidth, centeredOffset),
    );

    tabMenuRef.current?.scrollTo?.({x: offset, y: 0, animated: true});
  }, [activeIndex, tabButtonWidth, tabMenuWidth]);

  useEffect(() => {
    setRenderedTabs(prev => {
      if (prev.has(activeKey)) {
        return prev;
      }

      const next = new Set(prev);
      next.add(activeKey);
      return next;
    });
  }, [activeKey]);

  // 날짜 처리
  const formatTime = timeStr => {
    if (!timeStr) {
      return t('common.noTime');
    }

    const date = dayjs(timeStr);
    return date.isValid() ? date.format('HH:mm') : timeStr.slice(0, 5);
  };

  // 콘텐츠 상세 데이터
  useEffect(() => {
    let mounted = true;
    const fetchDetail = async () => {
      try {
        setDetailLoadFailed(false);
        const {data} = await userMeetApi.getPartyDetail(partyId);
        if (!mounted) {
          return;
        }

        setDetail(data);
        setLoadedDetailKey(detailKey);
        setLiked(!!data?.isLiked);
      } catch (e) {
        if (mounted) {
          setDetailLoadFailed(true);
        }
        console.warn('getPartyDetail error', e?.response?.data || e?.message);
      }
    };
    if (partyId != null) {
      fetchDetail();
    }

    return () => {
      mounted = false;
    };
  }, [partyId, detailRetry, detailKey]);

  const {
    guesthouseAddress,
    guesthouseName,
    guesthousePhone,
    hostProfileImage,
    partyTitle,
    partyTags,
    partyAnnouncements,
    description,
    events,
    partySchedule,
    snackTags,
    snackInfo,
    rules,
    latitude,
    longitude,
    location,
    meetingPlace,
    trafficInfo,
    parkingTag,
    parkingPlace,
    // partyInfo,
    partyStartDateTime,
    partyStartTime,
    partyEndTime,
    eventDate,
    scheduleType,
    eventStatus,
    applicationType,
    partyStatus,
    isApplyOpen,
    contentType,
    chargeType,
    isGuest,
    maxAttendance,
    amount, // 숙박객 남자
    femaleAmount,
    maleNonAmount, // 비숙박객 남자
    femaleNonAmount,
    partyImages,
    profileSummary,
    priceOptions,
    reviewSummary,
  } = detail ?? {};
  const reviewTemplateId =
    reviewSummary?.templateId ??
    detail?.templateId ??
    detail?.partyTemplateId ??
    detail?.contentId ??
    routeTemplateId;

  const isDateEvent = scheduleType === 'DATE_EVENT';
  const eventStartDateTime =
    partyStartDateTime ??
    (eventDate && partyStartTime
      ? `${eventDate}T${partyStartTime}`
      : eventDate);

  const partyDateOptions = useMemo(() => {
    const list =
      applicationType === 'ADVANCE'
        ? Array.isArray(detail?.applicationStatuses)
          ? detail.applicationStatuses
          : []
        : [detail].filter(Boolean);

    return list
      .map((item, index) => {
        if (typeof item === 'string') {
          return {
            id: `${item}-${index}`,
            partyStartDateTime: item,
            partyStartTime,
            partyEndTime,
            partyId,
          };
        }

        return {
          id:
            item?.partyId ?? item?.id ?? `${item?.partyStartDateTime ?? index}`,
          partyId: item?.partyId ?? item?.id ?? partyId,
          partyStartDateTime:
            item?.partyStartDateTime ??
            item?.startDateTime ??
            item?.dateTime ??
            item?.date ??
            partyStartDateTime,
          partyStartTime:
            item?.partyStartTime ?? item?.startTime ?? partyStartTime,
          partyEndTime:
            item?.partyEndDateTime ??
            item?.partyEndTime ??
            item?.endTime ??
            partyEndTime,
          partyStatus: item?.partyStatus ?? item?.status ?? partyStatus,
          isApplyOpen: item?.isApplyOpen ?? isApplyOpen,
          isClosed: item?.isClosed ?? false,
          numOfAttendance: item?.numOfAttendance,
          maxAttendance: item?.maxAttendance,
        };
      })
      .filter(item => !!item.partyStartDateTime);
  }, [
    applicationType,
    detail,
    isApplyOpen,
    partyEndTime,
    partyId,
    partyStartDateTime,
    partyStartTime,
    partyStatus,
  ]);
  const firstOpenPartyDate =
    partyDateOptions.find(isPartyDateOpen) ?? partyDateOptions[0];
  const selectedPartyDate =
    partyDateOptions.find(option => option.id === selectedPartyDateId) ??
    firstOpenPartyDate;

  // 썸네일/갤러리
  const sortedImages = useMemo(() => {
    return [...toArray(partyImages)]
      .map(img => ({
        ...img,
        imageUrl: getPartyImageUrl(img),
      }))
      .filter(img => !!img?.imageUrl)
      .sort((a, b) =>
        a.isThumbnail === b.isThumbnail ? 0 : a.isThumbnail ? -1 : 1,
      );
  }, [partyImages]);
  const hasImages = sortedImages.length > 0;
  const thumbnailIndex = Math.max(
    sortedImages.findIndex(i => i?.isThumbnail),
    0,
  );
  const modalImages = sortedImages;
  const thumbnailSource = useMemo(() => {
    if (sortedImages[thumbnailIndex]?.imageUrl) {
      return {uri: sortedImages[thumbnailIndex].imageUrl};
    }
    if (sortedImages[0]?.imageUrl) {
      return {uri: sortedImages[0].imageUrl};
    }
  }, [sortedImages, thumbnailIndex]);

  useEffect(() => {
    setImageIndex(thumbnailIndex);
  }, [thumbnailIndex]);

  const tagList = useMemo(() => {
    const tags = Array.isArray(partyTags)
      ? partyTags
      : `${partyTags ?? ''}`.split(/\s+/);
    return tags
      .map(tag => tag.trim())
      .map(tag => tag.replace(/^#+/, ''))
      .filter(Boolean)
      .filter(tag => tag !== '#');
  }, [partyTags]);

  const displayGuesthouseName =
    guesthouseName ?? profileSummary?.guesthouseName ?? t('common.guestHouse');
  const displayHostImage =
    hostProfileImage ?? profileSummary?.ownerProfileImageUrl;
  const eventList = useMemo(() => toArray(events), [events]);
  const ruleList = useMemo(() => toArray(rules), [rules]);
  const trafficInfoList = useMemo(() => toArray(trafficInfo), [trafficInfo]);
  const parkingPlaceList = useMemo(() => toArray(parkingPlace), [parkingPlace]);

  const scheduleText = useMemo(() => {
    const primaryDateTime =
      selectedPartyDate?.partyStartDateTime ?? eventStartDateTime;
    const date = dayjs(primaryDateTime);
    const dateLabel = date.isValid()
      ? `${date.format('MM.DD')} ${
          date.isSame(dayjs(), 'day') ? t('common.today') : date.format('ddd')
        }`
      : '-';
    const timeLabel = `${formatTime(
      selectedPartyDate?.partyStartTime ?? primaryDateTime ?? partyStartTime,
    )}~${formatTime(selectedPartyDate?.partyEndTime ?? partyEndTime)}`;

    return `${dateLabel} ${timeLabel}`;
  }, [selectedPartyDate, eventStartDateTime, partyStartTime, partyEndTime, t]);
  const openAdvanceDate =
    applicationType === 'ADVANCE' ? selectedPartyDate : null;
  const eventPartyStatus =
    eventStatus === 'ACTIVE'
      ? 'RECRUIT'
      : eventStatus === 'ENDED'
      ? 'PARTY_END'
      : partyStatus;
  const effectivePartyStatus = openAdvanceDate
    ? isPartyDateOpen(openAdvanceDate)
      ? 'RECRUIT'
      : openAdvanceDate?.partyStatus === 'RECRUIT'
      ? 'RECRUIT_END'
      : openAdvanceDate?.partyStatus
    : isDateEvent
    ? eventPartyStatus
    : partyStatus;
  const effectiveIsApplyOpen = openAdvanceDate
    ? isPartyDateOpen(openAdvanceDate)
    : isDateEvent
    ? isApplyOpen !== false
    : isApplyOpen;
  const isNoRecruit = effectivePartyStatus === 'NO_RECRUIT';
  const isKnownPartyStatus = PARTY_STATUS_LABEL[effectivePartyStatus] != null;
  const hasRecognizedPartyStatus = isKnownPartyStatus || isNoRecruit;
  const isRecruiting =
    effectivePartyStatus === 'RECRUIT' && effectiveIsApplyOpen !== false;
  const showReservationButton = isKnownPartyStatus && !isNoRecruit;
  const isSameDayApplication = applicationType === 'SAME_DAY';
  const isAdvanceApplication = applicationType === 'ADVANCE';
  const showPartyDateSelector =
    showReservationButton &&
    !isDateEvent &&
    isAdvanceApplication &&
    partyDateOptions.length > 0;
  const selectedStartDateTime = dayjs(
    selectedPartyDate?.partyStartDateTime ?? eventStartDateTime,
  );
  const hasApplicationEnded =
    (isDateEvent || isSameDayApplication || isAdvanceApplication) &&
    selectedStartDateTime.isValid() &&
    !selectedStartDateTime.isAfter(dayjs());
  const canApply =
    isRecruiting && eventStatus !== 'ENDED' && !hasApplicationEnded;
  const applicationNoticeText = isDateEvent
    ? t('meet.youCanApplyForThisEventUntilTheStartTime')
    : isSameDayApplication
    ? t('meet.youCanOnlyApplyForThisActivityOnTheSame')
    : isAdvanceApplication
    ? t('meet.youCanApplyForThisPartyUpTo7Days')
    : '';
  const reservationButtonText = hasApplicationEnded
    ? t('meet.applicationDeadline')
    : effectivePartyStatus === 'RECRUIT_BLOCK'
    ? t('meet.pleaseInquireSeparately')
    : PARTY_STATUS_LABEL[effectivePartyStatus];
  const orderedPriceOptions = useMemo(
    () => Array.isArray(priceOptions)
      ? [...priceOptions].sort(
          (a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0),
        )
      : [],
    [priceOptions],
  );
  const infoPriceText = useMemo(() => {
    if (chargeType === 'FREE') {
      return t('common.free');
    }

    const optionPrices = Array.isArray(priceOptions)
      ? priceOptions.map(option => Number(option?.amount))
      : [];
    const prices = [
      ...optionPrices,
      amount,
      femaleAmount,
      maleNonAmount,
      femaleNonAmount,
    ]
      .map(Number)
      .filter(price => Number.isFinite(price) && price > 0);

    if (prices.length === 0) {
      return t('common.free');
    }

    return t('common.valueWon', {value1: Math.min(...prices).toLocaleString()});
  }, [
    amount,
    chargeType,
    femaleAmount,
    femaleNonAmount,
    maleNonAmount,
    priceOptions,
    t,
  ]);
  const detailInfoItems = useMemo(
    () => [
      {
        key: 'category',
        Icon: PartyInfoCategoryIcon,
        text: t(CONTENT_TYPE_LABEL[contentType] ?? 'common.activity'),
      },
      {
        key: 'capacity',
        Icon: PartyInfoCapacityIcon,
        text: maxAttendance
          ? t('meet.maximumNumberOfPeopleValuePeople', {
              maxAttendance: maxAttendance,
            })
          : t('meet.noInformationOnMaximumNumberOfPeople'),
      },
      {
        key: 'price',
        Icon: PartyInfoPriceIcon,
        text: infoPriceText,
      },
      {
        key: 'eligibility',
        Icon: PartyInfoEligibilityIcon,
        text: isGuest
          ? t('common.forHotelGuestsOnly')
          : t('meet.anyoneCanParticipate_1c78de'),
      },
    ],

    [contentType, infoPriceText, isGuest, maxAttendance, t],
  );

  // 콘텐츠 좋아요 토글
  const onToggleLike = async () => {
    try {
      await toggleFavorite({
        type: 'party',
        id: detail?.partyId ?? partyId,
        isLiked: liked,
        setList: updater => {
          setLiked(prev => !prev);
        },
      });
    } catch (e) {
      console.warn('toggle like error', e?.response?.data || e?.message);
    }
  };

  //  공유 링크
  const handleCopyLink = async () => {
    const shareUrl = getSharedDetailUrl(WEB_ROUTES.MEET_DETAIL(partyId), {
      apiBaseUrl: API_BASE_URL,
      webOrigin: Platform.OS === 'web' ? window.location.origin : undefined,
    });

    try {
      if (Platform.OS === 'web') {
        // The web clipboard stub silently skips copying when unavailable.
        if (!window.navigator?.clipboard?.writeText) {
          throw new Error('Clipboard unavailable');
        }
        await window.navigator.clipboard.writeText(shareUrl);
      } else {
        await Clipboard.setString(shareUrl);
      }

      Toast.show({
        type: 'success',
        text1: t('common.copied'),
        position: 'top',
        visibilityTime: 2000,
      });
    } catch {
      Toast.show({
        type: 'error',
        text1: t('common.anErrorOccurredPleaseTryAgain'),
        position: 'top',
        visibilityTime: 2000,
      });
    }
  };

  const handleCopyGuesthousePhone = useCallback(() => {
    const phone = guesthousePhone?.trim();
    if (!phone) {
      return;
    }

    Clipboard.setString(phone);
    Toast.show({
      type: 'success',
      text1: t('common.iCopiedYourPhoneNumber'),
      position: 'top',
      visibilityTime: 2000,
    });
  }, [guesthousePhone, t]);

  const handlePressGuesthouse = () => {
    const guesthouseId = getPartyGuesthouseId(detail);
    if (!guesthouseId) {
      return;
    }
    navigation.navigate('GuesthouseDetail', {
      id: guesthouseId,
      checkIn: dayjs().format('YYYY-MM-DD'),
      checkOut: dayjs().add(1, 'day').format('YYYY-MM-DD'),
      guestCount: 1,
    });
  };

  const handlePressReservation = () => {
    if (!canApply) {
      return;
    }

    if (
      Platform.OS !== 'web' &&
      openAppOrStoreFromWeb(partyDetailDeeplink(partyId))
    ) {
      return;
    }

    const role = useUserStore.getState().userRole;

    if (role !== 'USER') {
      showErrorModal({
        message: t('meet.pleaseUseTheActivityAfterLoggingIn'),
        buttonText2: t('common.cancel'),
        buttonText: t('common.logIn'),
        onPress: () => navigation.navigate('Login'),
        onPress2: () => {},
      });
      return;
    }

    navigation.navigate('MeetReservation', {
      partyId: selectedPartyDate?.partyId ?? partyId,
      partyTitle,
      partyStartDateTime:
        selectedPartyDate?.partyStartDateTime ?? eventStartDateTime,
      partyStartTime:
        selectedPartyDate?.partyStartTime ??
        selectedPartyDate?.partyStartDateTime ??
        partyStartTime,
      partyEndTime: selectedPartyDate?.partyEndTime ?? partyEndTime,
      applicationType,
      scheduleType,
      partyDateOptions,
      amount,
      maleNonAmount,
      thumbnailUrl: thumbnailSource?.uri,
      partyAnnouncements,
      guesthousePhone,
    });
  };

  const handlePressBack = () => {
    if (Platform.OS === 'web' && route.params?.webBackToHome) {
      navigateWebHome();
      return;
    }

    navigation.goBack();
  };

  // 음료 음식 태그
  const snackTagTexts = toArray(snackTags)
    .map(tag => SNACK_TAG_LABEL[tag])
    .filter(Boolean);

  // 주차 내용
  const parkingContentText = useMemo(() => {
    return parkingPlaceList
      .map(p => {
        if (typeof p === 'string') {
          return p;
        }
        return `• ${p.title ?? ''}\n${p.content ?? ''}`.trim();
      })
      .filter(Boolean)
      .join('\n\n');
  }, [parkingPlaceList]);

  // 주차 태그
  const parkingTagTexts = toArray(parkingTag)
    .map(tag => PARKING_TAG_LABEL[tag])
    .filter(Boolean);
  const eventImageWidth = Math.max(
    (pageWidth || SCREEN_W) - TAB_CONTENT_HORIZONTAL_PADDING * 2,
    0,
  );
  const mapCoordinate = useMemo(() => {
    const lat = Number(latitude);
    const lng = Number(longitude);

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return null;
    }

    return {
      latitude: lat,
      longitude: lng,
    };
  }, [latitude, longitude]);
  const mapCamera = useMemo(() => {
    if (!mapCoordinate) {
      return null;
    }

    return {
      ...mapCoordinate,
      zoom: 16,
    };
  }, [mapCoordinate]);
  const displayLocation = trimJejuPrefix(meetingPlace || location);
  const displayGuesthouseAddress = trimJejuPrefix(
    guesthouseAddress || location,
  );
  const guesthouseId = getPartyGuesthouseId(detail);

  const handlePressLocationMap = () => {
    if (!mapCoordinate) {
      return;
    }

    navigation.navigate('GuesthouseLocationMap', {
      guesthouseName: partyTitle || '오시는 길',
      guesthouseAddress: displayLocation,
      latitude: mapCoordinate.latitude,
      longitude: mapCoordinate.longitude,
    });
  };

  const renderLocationMap = () => {
    if (Platform.OS === 'web' && activeKey !== 'way') {
      return null;
    }

    if (!mapCoordinate || !mapCamera) {
      return null;
    }

    return (
      <View style={styles.locationMapContainer}>
        <NaverMapView
          style={styles.locationMap}
          initialCamera={mapCamera}
          onTapMap={handlePressLocationMap}
          isScrollGesturesEnabled={false}
          isZoomGesturesEnabled={false}
          isRotateGesturesEnabled={false}
          isTiltGesturesEnabled={false}>
          <NaverMapMarkerOverlay
            latitude={mapCoordinate.latitude}
            longitude={mapCoordinate.longitude}
            width={44}
            height={56}
            anchor={{x: 0.5, y: 1}}
            onTap={handlePressLocationMap}>
            <View collapsable={false} style={styles.markerContainer}>
              <View style={styles.homeMarker}>
                <HomeIcon width={24} height={24} />
              </View>
              <View style={styles.markerTail} />
            </View>
          </NaverMapMarkerOverlay>
        </NaverMapView>
      </View>
    );
  };

  const renderGuesthouseLink = () => {
    if (!guesthouseId) {
      return null;
    }

    return (
      <View style={styles.guesthouseLinkCard}>
        <View style={styles.guesthouseLinkTopRow}>
          <View style={styles.guesthouseLinkTitleBox}>
            <Text
              style={styles.guesthouseLinkTitle}
              numberOfLines={1}
              ellipsizeMode="tail">
              {displayGuesthouseName}
            </Text>
          </View>
          <TouchableOpacity
            activeOpacity={0.85}
            style={styles.guesthouseLinkActionButton}
            onPress={handlePressGuesthouse}
            disabled={!guesthouseId}>
            <Text style={styles.guesthouseLinkAction}>
              {t('common.goSeeGuesthouse')}
            </Text>
            <ChevroRight width={14} height={14} />
          </TouchableOpacity>
        </View>
        {!!displayGuesthouseAddress && (
          <Text
            style={styles.guesthouseLinkAddress}
            numberOfLines={1}
            ellipsizeMode="tail">
            {displayGuesthouseAddress}
          </Text>
        )}
      </View>
    );
  };

  // 빈 값일때
  const renderEmptyInfo = () => (
    <View style={styles.emptyContainer}>
      <EmptyIcon style={styles.emptyIcon} />
      <Text style={[FONTS.fs_14_regular, styles.emptyText]}>
        {t('meet.ifYouHaveAnyFurtherQuestionsPleaseContactTheCompany')}
      </Text>
    </View>
  );

  // 오시는길 값 유무
  const isEmptyWayInfo =
    !displayLocation && !(trafficInfoList.length > 0) && !parkingContentText;

  const renderTabContent = tabKey => {
    if (tabKey === 'intro') {
      return (
        <View style={styles.tabContent}>
          {eventList.length === 0
            ? renderEmptyInfo()
            : eventList.map((ev, evIndex) => {
                const images = toArray(ev.partyEventImageUrls);

                return (
                  <View key={ev.id ?? evIndex} style={styles.eventBlock}>
                    {images.length > 0 && (
                      <ScrollView
                        horizontal
                        nestedScrollEnabled
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.eventImageRow}>
                        {images.map((url, idx) => (
                          <PartyEventImage
                            key={`${ev.id ?? evIndex}-${idx}`}
                            uri={url}
                            width={eventImageWidth}
                          />
                        ))}
                      </ScrollView>
                    )}
                    <Text style={[FONTS.fs_18_semibold, styles.eventTitle]}>
                      {ev.eventName}
                    </Text>
                    {!!ev.eventDescription && (
                      <Text style={[FONTS.fs_16_regular, styles.eventBody]}>
                        {ev.eventDescription}
                      </Text>
                    )}
                  </View>
                );
              })}
        </View>
      );
    }

    if (tabKey === 'detail') {
      return (
        <View style={styles.tabContent}>
          <View style={styles.partyInfoSummary}>
            <Text style={[FONTS.fs_20_bold, styles.partyInfoSummaryTitle]}>
              {t('meet.instructions')}
            </Text>
            <Text
              style={[FONTS.fs_14_regular, styles.partyInfoSummarySubTitle]}>
              {t('meet.iLlGiveYouMoreInformation')}
            </Text>
            <View style={styles.partyInfoSummaryList}>
              {detailInfoItems.map(({key, Icon, text}) =>
                key === 'price' && orderedPriceOptions.length > 1 ? (
                  <View key={key} style={[styles.partyInfoSummaryRow, styles.priceOptionsRow]}>
                    <Icon width={16} height={16} />
                    <View style={styles.priceOptionsList}>
                      {orderedPriceOptions.map(option => (
                        <View key={option.id} style={styles.priceOption}>
                          <Text style={[FONTS.fs_14_medium, styles.partyInfoSummaryText, styles.priceOptionName]}>
                            {option.optionName}
                          </Text>
                          <Text style={[FONTS.fs_14_medium, styles.partyInfoSummaryText]}>
                            {option.amount === 0 ? t('common.free') : formatCurrency(option.amount)}
                          </Text>
                        </View>
                      ))}
                    </View>
                  </View>
                ) : (
                <View key={key} style={styles.partyInfoSummaryRow}>
                  <Icon width={16} height={16} />
                  <Text
                    style={[FONTS.fs_14_medium, styles.partyInfoSummaryText]}>
                    {text}
                  </Text>
                </View>
                ),
              )}
              {!!guesthousePhone?.trim() && (
                <View style={styles.partyInfoPhoneRow}>
                  <Text
                    style={[FONTS.fs_14_medium, styles.partyInfoPhoneLabel]}>
                    {t('common.contactUs_531f6a')}
                  </Text>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={handleCopyGuesthousePhone}>
                    <Text
                      style={[FONTS.fs_14_medium, styles.partyInfoPhoneNumber]}>
                      {guesthousePhone}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </View>
          <Text style={[FONTS.fs_18_bold, styles.infoMainTitleText]}>
            {t('meet.schedule')}
          </Text>
          <View style={styles.infoTextContainer}>
            <Text style={[FONTS.fs_16_regular, styles.infoText]}>
              {partySchedule}
            </Text>
          </View>
          {!!snackInfo && (
            <View style={styles.detailInfoContainer}>
              <Text style={[FONTS.fs_18_bold, styles.infoTitleText]}>
                {t('meet.foodDrinks')}
              </Text>
              {snackTagTexts.length > 0 && (
                <View style={styles.tagChipRow}>
                  {snackTagTexts.map((tag, idx) => (
                    <View key={idx} style={styles.tagChip}>
                      <Text style={[FONTS.fs_12_medium, styles.tagChipText]}>
                        {tag}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
              <Text style={[FONTS.fs_14_regular, styles.detailContentText]}>
                {snackInfo}
              </Text>
            </View>
          )}
          {ruleList.length > 0 && (
            <View style={styles.detailInfoContainer}>
              <Text style={[FONTS.fs_18_bold, styles.infoTitleText]}>
                {t('common.rulesOfUse')}
              </Text>
              <View style={styles.ruleList}>
                {ruleList.map((rule, index) => (
                  <View
                    key={rule.id ?? `${rule.title ?? 'rule'}-${index}`}
                    style={styles.ruleItem}>
                    {!!rule.title && (
                      <Text style={[FONTS.fs_14_semibold, styles.ruleTitle]}>
                        {rule.title}
                      </Text>
                    )}
                    {!!rule.content && (
                      <Text style={[FONTS.fs_14_regular, styles.ruleContent]}>
                        {rule.content}
                      </Text>
                    )}
                  </View>
                ))}
              </View>
            </View>
          )}
        </View>
      );
    }

    if (tabKey === 'review') {
      return (
        <View style={styles.tabContent}>
          <PartyReview
            templateId={reviewTemplateId}
            averageRating={reviewSummary?.averageRating}
            totalCount={reviewSummary?.reviewCount}
          />
        </View>
      );
    }

    return (
      <View style={styles.tabContent}>
        {isEmptyWayInfo ? (
          <>
            {renderLocationMap()}
            {renderGuesthouseLink()}
            {renderEmptyInfo()}
          </>
        ) : (
          <>
            <Text style={[FONTS.fs_18_bold, styles.infoMainTitleText]}>
              {t('common.location')}
            </Text>
            {!!displayLocation && (
              <Text style={[FONTS.fs_16_regular, styles.infoText]}>
                {renderMeetingPlaceWithLinks(
                  t('meet.meetingPlaceWithValue', {place: displayLocation}),
                )}
              </Text>
            )}
            {renderLocationMap()}
            {renderGuesthouseLink()}
            {trafficInfoList.length > 0 && (
              <View style={styles.detailInfoContainer}>
                <Text style={[FONTS.fs_18_bold, styles.infoTitleText]}>
                  {t('meet.trafficInformation')}
                </Text>
                <View style={styles.ruleList}>
                  {trafficInfoList.map((item, index) => {
                    if (typeof item === 'string') {
                      return (
                        <Text
                          key={`${item}-${index}`}
                          style={[
                            FONTS.fs_14_regular,
                            styles.detailContentText,
                          ]}>
                          {item}
                        </Text>
                      );
                    }

                    return (
                      <View
                        key={item.id ?? `${item.title ?? 'traffic'}-${index}`}
                        style={styles.ruleItem}>
                        {!!item.title && (
                          <Text
                            style={[FONTS.fs_14_semibold, styles.ruleTitle]}>
                            {item.title}
                          </Text>
                        )}
                        {!!item.content && (
                          <Text
                            style={[FONTS.fs_14_regular, styles.ruleContent]}>
                            {item.content}
                          </Text>
                        )}
                      </View>
                    );
                  })}
                </View>
              </View>
            )}
            {!!parkingContentText && (
              <View style={styles.detailInfoContainer}>
                <Text style={[FONTS.fs_18_bold, styles.infoTitleText]}>
                  {t('meet.parkingInformation')}
                </Text>
                {parkingTagTexts.length > 0 && (
                  <View style={styles.tagChipRow}>
                    {parkingTagTexts.map((tag, idx) => (
                      <View key={idx} style={styles.tagChip}>
                        <Text style={[FONTS.fs_12_medium, styles.tagChipText]}>
                          {tag}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
                <View style={styles.ruleList}>
                  {parkingPlaceList.map((item, index) => {
                    if (typeof item === 'string') {
                      return (
                        <Text
                          key={`${item}-${index}`}
                          style={[
                            FONTS.fs_14_regular,
                            styles.detailContentText,
                          ]}>
                          {item}
                        </Text>
                      );
                    }

                    return (
                      <View
                        key={item.id ?? `${item.title ?? 'parking'}-${index}`}
                        style={styles.ruleItem}>
                        {!!item.title && (
                          <Text
                            style={[FONTS.fs_14_semibold, styles.ruleTitle]}>
                            {item.title}
                          </Text>
                        )}
                        {!!item.content && (
                          <Text
                            style={[FONTS.fs_14_regular, styles.ruleContent]}>
                            {item.content}
                          </Text>
                        )}
                      </View>
                    );
                  })}
                </View>
              </View>
            )}
          </>
        )}
      </View>
    );
  };

  const hasCurrentDetail = detail && loadedDetailKey === detailKey;

  if (!hasCurrentDetail && !detailLoadFailed) {
    return <DetailSkeleton />;
  }

  if (!hasCurrentDetail) {
    return (
      <View style={styles.rootContainer}>
        <EmptyState
          title={t('meet.detailLoadFailed')}
          description={t('share.detailLoadFailedDescription')}
          buttonText={t('common.retry')}
          onPressButton={() => setDetailRetry(value => value + 1)}
        />
        <ButtonWhite
          title={t('common.home')}
          onPress={() => navigation.navigate('MainTabs', {screen: '홈'})}
        />
      </View>
    );
  }

  return (
    <View style={styles.rootContainer}>
      <SharedDetailAppPrompt
        key={String(partyId)}
        deepLinkUrl={partyDetailDeeplink(partyId)}
        directEntry={Boolean(route.params?.webBackToHome)}
      />
      <ScrollView
        style={styles.container}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
        directionalLockEnabled>
        {/* 헤더 */}
        <View style={styles.header}>
          {hasImages && Platform.OS === 'web' ? (
            <TouchableOpacity
              ref={node => {
                if (node) {
                  imageSourceRefs.current.set(imageIndex, node);
                } else {
                  imageSourceRefs.current.delete(imageIndex);
                }
              }}
              style={styles.thumbnail}
              activeOpacity={1}
              onPress={() => openImageModal(imageIndex)}>
              <AppImage
                uri={sortedImages[imageIndex]?.imageUrl}
                style={[styles.thumbnail, imageModalVisible && {opacity: 0}]}
                resizeMode="cover"
              />
            </TouchableOpacity>
          ) : hasImages ? (
            <Carousel
              ref={headerCarouselRef}
              width={SCREEN_W}
              height={IMAGE_H}
              data={sortedImages}
              defaultIndex={thumbnailIndex}
              loop={false}
              autoPlay={false}
              pagingEnabled
              onSnapToItem={idx => setImageIndex(idx)}
              renderItem={({item, index}) => (
                <TouchableOpacity
                  ref={node => {
                    if (node) {
                      imageSourceRefs.current.set(index, node);
                    } else {
                      imageSourceRefs.current.delete(index);
                    }
                  }}
                  style={styles.thumbnail}
                  activeOpacity={1}
                  onPress={() => openImageModal(index)}>
                  <AppImage
                    uri={item.imageUrl}
                    style={[
                      styles.thumbnail,
                      imageModalVisible && imageIndex === index && {opacity: 0},
                    ]}
                    resizeMode="cover"
                  />
                </TouchableOpacity>
              )}
            />
          ) : (
            <View style={styles.thumbnail} />
          )}
          <View style={styles.headerContainer}>
            <TouchableOpacity
              activeOpacity={1}
              style={styles.backButton}
              onPress={handlePressBack}>
              <ChevronLeft width={28} height={28} />
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={1}
              style={styles.shareButton}
              onPress={handleCopyLink}>
              <ShareIcon width={20} height={20} />
            </TouchableOpacity>
            {tagList.length > 0 && (
              <View style={styles.heroTagRow}>
                {tagList.map(tag => (
                  <View key={tag} style={styles.heroTagChip}>
                    <Text style={[FONTS.fs_12_medium, styles.heroTagText]}>
                      {tag}
                    </Text>
                  </View>
                ))}
                <View style={styles.heroTagChip}>
                  <Text style={[FONTS.fs_12_medium, styles.heroTagText]}>
                    #
                  </Text>
                </View>
              </View>
            )}
          </View>
        </View>

        {/* 본문 */}
        <View style={styles.contentContainer}>
          <View style={styles.summaryCard}>
            {!!guesthouseId && (
              <TouchableOpacity
              activeOpacity={0.8}
              onPress={handlePressGuesthouse}
              style={styles.guesthousePressArea}>
              <Avatar
                uri={displayHostImage}
                size={40}
                iconSize={16}
                style={styles.summaryAvatar}
              />

              <Text
                style={[FONTS.fs_16_semibold, styles.summaryGuesthouseName]}>
                {displayGuesthouseName}
              </Text>
              </TouchableOpacity>
            )}
            <Text
              style={[FONTS.fs_20_semibold, styles.titleText]}
              numberOfLines={2}
              ellipsizeMode="tail">
              {partyTitle}
            </Text>
          </View>

          {isNoRecruit && (
            <Text style={[FONTS.fs_14_semibold, styles.noRecruitNotice]}>
              {NO_RECRUIT_NOTICE}
            </Text>
          )}

          {!hasRecognizedPartyStatus && (
            <Text style={[FONTS.fs_14_semibold, styles.unknownStatusNotice]}>
              {UNKNOWN_PARTY_STATUS_NOTICE}
            </Text>
          )}

          <View style={styles.scheduleBar}>
            <CalendarIcon width={18} height={18} />
            <Text style={[FONTS.fs_14_regular, styles.scheduleText]}>
              {scheduleText}
            </Text>
          </View>

          {showPartyDateSelector && (
            <View style={styles.partyDateSection}>
              <View style={styles.partyDateHeader}>
                <Text style={[FONTS.fs_16_semibold, styles.partyDateTitle]}>
                  {t('meet.selectParticipationSchedule')}
                </Text>
                <Text style={[FONTS.fs_12_medium, styles.partyDateGuide]}>
                  {t('meet.availableOnAWeeklyBasis')}
                </Text>
              </View>
              <ScrollView
                horizontal
                nestedScrollEnabled
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.partyDateList}>
                {partyDateOptions.map(option => {
                  const open = isPartyDateOpen(option);
                  const selected = option.id === selectedPartyDate?.id;
                  const date = dayjs(option.partyStartDateTime);

                  return (
                    <TouchableOpacity
                      key={String(option.id)}
                      activeOpacity={0.8}
                      disabled={!open}
                      onPress={() => setSelectedPartyDateId(option.id)}
                      style={[
                        styles.partyDateCard,
                        selected && styles.partyDateCardSelected,
                        !open && styles.partyDateCardDisabled,
                      ]}>
                      <Text
                        style={[
                          FONTS.fs_14_medium,
                          styles.partyDateCardDate,
                          !open && styles.partyDateCardTextDisabled,
                        ]}>
                        {date.isValid() ? date.format('YYYY.MM.DD (ddd)') : '-'}
                      </Text>
                      <Text
                        style={[
                          FONTS.fs_12_medium,
                          styles.partyDateCardStatus,
                          !open && styles.partyDateCardTextDisabled,
                        ]}>
                        {getPartyDateStatusLabel(option)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}

          {/* 설명 */}
          {!!description && (
            <View style={styles.descriptionContainer}>
              <Text style={[FONTS.fs_14_regular, styles.description]}>
                {description}
              </Text>
            </View>
          )}

          {/* 하단 탭 */}
          <ScrollView
            ref={tabMenuRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            onLayout={handleTabMenuLayout}
            style={[
              styles.tabContainer,
              showPartyDateSelector && styles.tabContainerAdvance,
            ]}
            contentContainerStyle={styles.tabContainerContent}>
            {TABS.map((tab, index) => (
              <Pressable
                key={tab.key}
                style={[
                  tabButtonStyle,
                  isActive(tab.key) && styles.tabButtonActive,
                ]}
                onPress={() => onTabPress(index)}>
                <AdaptiveText
                  variant="tab"
                  style={[
                    FONTS.fs_14_medium,
                    styles.tabText,
                    isActive(tab.key) && styles.tabTextActive,
                    isActive(tab.key) && FONTS.fs_14_semibold,
                  ]}>
                  {t(tab.labelKey)}
                </AdaptiveText>
              </Pressable>
            ))}
          </ScrollView>
          <ScrollView
            ref={pagerRef}
            horizontal
            scrollEnabled={swipeEnabled}
            directionalLockEnabled
            pagingEnabled
            nestedScrollEnabled
            decelerationRate="fast"
            bounces={false}
            showsHorizontalScrollIndicator={false}
            onLayout={onPagerLayout}
            onScroll={onScroll}
            onScrollEndDrag={onScrollEndDrag}
            onMomentumScrollEnd={onMomentumScrollEnd}
            scrollEventThrottle={16}
            contentContainerStyle={styles.tabPagerContent}
            {...webSwipeHandlers}
            style={styles.tabPager}>
            {TABS.map(tab => (
              <View
                key={tab.key}
                style={[styles.tabPage, pageWidth > 0 && {width: pageWidth}]}>
                {renderedTabs.has(tab.key) ? renderTabContent(tab.key) : null}
              </View>
            ))}
          </ScrollView>
        </View>
      </ScrollView>

      {canApply && showReservationButton && !!applicationNoticeText && (
        <View style={styles.fixedNotice}>
          <BellIcon width={20} height={20} />
          <Text style={[FONTS.fs_14_medium, styles.fixedNoticeText]}>
            {applicationNoticeText}
          </Text>
        </View>
      )}

      {/* 하단 고정 영역 */}
      <View style={styles.fixedBottomBar}>
        <TouchableOpacity
          activeOpacity={1}
          style={styles.bottomLikeButton}
          onPress={onToggleLike}>
          {liked ? (
            <HeartFilled width={28} height={28} />
          ) : (
            <HeartEmpty width={28} height={28} />
          )}
        </TouchableOpacity>

        {showReservationButton && (
          <TouchableOpacity
            activeOpacity={1}
            style={[
              styles.bottomButton,
              !canApply && styles.bottomButtonDisabled,
            ]}
            disabled={!canApply}
            onPress={handlePressReservation}>
            <Text style={[FONTS.fs_16_semibold, {color: COLORS.grayscale_0}]}>
              {reservationButtonText}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {hasImages && (
        <ImageModal
          visible={imageModalVisible}
          images={modalImages}
          selectedImageIndex={imageIndex}
          sourceRect={imageSourceRect}
          onImageIndexChange={syncHeaderImageIndex}
          onClose={() => setImageModalVisible(false)}
        />
      )}
    </View>
  );
};

export default MeetDetail;
