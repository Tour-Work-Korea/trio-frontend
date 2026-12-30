import {formatCurrency, formatNumber} from '@utils/localeFormat';
import {getBackendErrorMessage} from '@utils/localizedError';
import SkeletonLayout, {Line} from '@screens/_components/SkeletonLayout';
import {SkeletonPulse, SkeletonBlock} from '@screens/_components/ContentSkeleton';
import PaymentChannelSelector from '../../PaymentChannelSelector';
import i18n from '@trio/app/src/i18n';
import {Trans, useTranslation} from 'react-i18next';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  Platform,
} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import Toast from 'react-native-toast-message';
import dayjs from 'dayjs';
import 'dayjs/locale/ko';

import Header from '@components/Header';
import styles from './MeetReservation.styles';
import {FONTS} from '@constants/fonts';
import ButtonScarlet from '@components/ButtonScarlet';
import TermsModal from '@components/modals/TermsModal';
import AlertModal from '@components/modals/AlertModal';
import userMeetApi from '@utils/api/userMeetApi';
import api from '@utils/api/axiosInstance';
import {AGREEMENT_CONTENT} from '@data/agreeContents';
import useKeyboardAwareScrollView from '@hooks/useKeyboardAwareScrollView';
import AppImage from '@components/AppImage';
import {prepareWebPaymentWindow} from '@web/webPaymentWindow';

import Checked from '@assets/images/check_orange.svg';
import Unchecked from '@assets/images/check_white.svg';
import WarningAlarm from '@assets/images/notice_bubble_orange.svg';
import ChevronDown from '@assets/images/chevron_down_gray.svg';
import ChevronUp from '@assets/images/chevron_up_gray.svg';
import RadioChecked from '@assets/images/radio_button_enabled.svg';
import RadioUnchecked from '@assets/images/radio_button_disabled.svg';
import {COLORS} from '@constants/colors';

const TERM_DOCUMENT_MAP = {
  personalInfo: 'GUESTHOUSE_RESERVATION_PRIVACY_POLICY',
};

const formatPhoneNumber = phone => {
  if (String(phone || '').startsWith('FOREIGN-')) return '-';
  if (!phone || phone.length !== 11) {
    return phone;
  }
  return `${phone.slice(0, 3)}-${phone.slice(3, 7)}-${phone.slice(7)}`;
};

const isDateOptionClosed = option =>
  option?.isClosed === true ||
  option?.isApplyOpen === false ||
  (option?.partyStatus && option.partyStatus !== 'RECRUIT') ||
  !dayjs(option?.partyStartDateTime).isAfter(dayjs());

const isGuestOnlyPriceOption = option =>
  String(option?.optionName ?? '').includes(i18n.t('meet.guest'));

const getDateOptionStatusLabel = option => {
  if (!isDateOptionClosed(option)) {
    return i18n.t('common.applicationAvailable');
  }

  const statusLabel = {
    CANCELED: i18n.t('common.cancel'),
    DELETED: i18n.t('common.delete'),
    NO_RECRUIT: i18n.t('common.contactUs'),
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

  if (option?.isClosed === true || option?.isApplyOpen === false) {
    return i18n.t('common.deadline');
  }

  return i18n.t('common.applicationNotPossible');
};

const MeetReservation = () => {
  const {t, i18n: translationI18n} = useTranslation();
  const isEnglish = (translationI18n.resolvedLanguage || translationI18n.language || '').startsWith('en');
  const navigation = useNavigation();
  const [paymentChannel, setPaymentChannel] = useState('DOMESTIC');
  const route = useRoute();
  const {
    partyId,
    partyTitle: routePartyTitle,
    partyStartDateTime: routePartyStartDateTime,
    partyStartTime: routePartyStartTime,
    partyEndTime: routePartyEndTime,
    applicationType: routeApplicationType,
    scheduleType: routeScheduleType,
    partyDateOptions: routePartyDateOptions,
    thumbnailUrl: routeThumbnailUrl,
    partyAnnouncements,
    selectedCoupon,
  } = route.params ?? {};
  const announcementItems = Array.isArray(partyAnnouncements)
    ? partyAnnouncements
        .map(item => (typeof item === 'string' ? item : item?.announcement))
        .filter(Boolean)
    : [];
  const hasAnnouncementGuide = announcementItems.length > 0;
  const [step, setStep] = useState(
    selectedCoupon || !hasAnnouncementGuide ? 2 : 1,
  );
  const [guideAgreed, setGuideAgreed] = useState(false);
  const [reservationInfo, setReservationInfo] = useState(null);
  const [loadedThumbnail, setLoadedThumbnail] = useState(null);
  const [selectedPriceOptionId, setSelectedPriceOptionId] = useState(null);
  const [isDateDropdownOpen, setIsDateDropdownOpen] = useState(false);

  useEffect(() => {
    if (selectedCoupon) {
      setStep(2);
    }
  }, [selectedCoupon]);

  // 예약 정보
  useEffect(() => {
    if (!partyId) {
      return;
    }
    const run = async () => {
      try {
        const {data} = await userMeetApi.joinParty(partyId);
        setReservationInfo(data);
      } catch (e) {
        const msg = e?.response?.data?.message || e?.message;
        const status = e?.response?.status;
        // 숙박객 전용 접근 제한
        if (
          typeof msg === 'string' &&
          msg.includes(t('common.accommodation'))
        ) {
          Toast.show({
            type: 'error',
            text1: t('meet.onlyHotelGuestsCanParticipate'),
            position: 'top',
            visibilityTime: 3000,
          });
          // 디테일 페이지로 이동
          // navigation.replace('MeetDetail', { partyId });
          navigation.goBack();
          return;
        }
        if (status === 403) {
          const forbiddenMessage =
            typeof msg === 'string' &&
            msg.includes(t('meet.sameDayApplicationOnly'))
              ? t('meet.youCannotApplyAfterTheMeetingStartTime')
              : typeof msg === 'string' && msg.trim()
              ? msg
              : t('meet.thisActivityIsCurrentlyUnavailableForRequest');

          Toast.show({
            type: 'error',
            text1: forbiddenMessage,
            position: 'top',
            visibilityTime: 3000,
          });
          navigation.goBack();
          return;
        }
        Toast.show({
          type: 'error',
          text1: t('meet.failedToLoadActivityParticipationInformation'),
          position: 'top',
        });
        navigation.goBack();
      }
    };
    run();
  }, [partyId, navigation, t]);

  const normalizeDateOptions = useCallback(
    source => {
      const sourceApplicationType =
        source?.applicationType ?? routeApplicationType ?? 'SAME_DAY';
      const list =
        sourceApplicationType === 'ADVANCE'
          ? Array.isArray(source?.applicationStatuses)
            ? source.applicationStatuses
            : Array.isArray(routePartyDateOptions)
            ? routePartyDateOptions
            : []
          : [source].filter(Boolean);

      return list
        .map((item, index) => {
          if (typeof item === 'string') {
            return {
              id: `${item}-${index}`,
              partyId,
              partyStartDateTime: item,
              partyStartTime: item,
              partyEndTime: routePartyEndTime,
              partyEndDateTime: routePartyEndTime,
              isApplyOpen: true,
              isClosed: false,
            };
          }

          return {
            id:
              item?.partyId ??
              item?.id ??
              `${item?.partyStartDateTime ?? index}`,
            partyId: item?.partyId ?? item?.id ?? partyId,
            partyStartDateTime:
              item?.partyStartDateTime ??
              item?.startDateTime ??
              item?.dateTime ??
              item?.date ??
              source?.partyStartDateTime ??
              (source?.eventDate && source?.partyStartTime
                ? `${source.eventDate}T${source.partyStartTime}`
                : source?.eventDate) ??
              routePartyStartDateTime,
            partyStartTime:
              item?.partyStartTime ??
              item?.startTime ??
              item?.partyStartDateTime ??
              source?.partyStartTime ??
              source?.partyStartDateTime ??
              routePartyStartTime ??
              routePartyStartDateTime,
            partyEndTime:
              item?.partyEndTime ??
              item?.endTime ??
              item?.partyEndDateTime ??
              source?.partyEndTime ??
              source?.partyEndDateTime ??
              routePartyEndTime,
            partyEndDateTime:
              item?.partyEndDateTime ??
              item?.endDateTime ??
              item?.partyEndTime ??
              source?.partyEndDateTime ??
              source?.partyEndTime ??
              routePartyEndTime,
            partyStatus: item?.partyStatus ?? item?.status,
            isApplyOpen: item?.isApplyOpen ?? source?.isApplyOpen ?? true,
            isClosed: item?.isClosed ?? false,
          };
        })
        .filter(item => !!item.partyStartDateTime);
    },
    [
      partyId,
      routeApplicationType,
      routePartyDateOptions,
      routePartyEndTime,
      routePartyStartDateTime,
      routePartyStartTime,
    ],
  );

  const dateOptions = useMemo(
    () => normalizeDateOptions(reservationInfo),
    [normalizeDateOptions, reservationInfo],
  );
  const [selectedDateIndex, setSelectedDateIndex] = useState(0);

  useEffect(() => {
    if (dateOptions.length === 0) {
      return;
    }

    const routeDateIndex = dateOptions.findIndex(
      option => String(option?.partyId) === String(partyId),
    );
    const firstOpenDateIndex = dateOptions.findIndex(
      option => !isDateOptionClosed(option),
    );

    setSelectedDateIndex(
      routeDateIndex >= 0
        ? routeDateIndex
        : firstOpenDateIndex >= 0
        ? firstOpenDateIndex
        : 0,
    );
  }, [dateOptions, partyId]);

  const selectedDateOption = dateOptions[selectedDateIndex] ?? dateOptions[0];
  const reservationPartyId = selectedDateOption?.partyId ?? partyId;
  const [roundPricing, setRoundPricing] = useState(null);
  const [pricingRetry, setPricingRetry] = useState(0);
  const usesInitialPricing = String(reservationPartyId) === String(partyId);
  const currentRoundPricing =
    roundPricing?.partyId === reservationPartyId &&
    roundPricing?.retry === pricingRetry
      ? roundPricing
      : null;
  const pricingInfo = usesInitialPricing ? reservationInfo : currentRoundPricing?.data;
  const pricingError = usesInitialPricing ? null : currentRoundPricing?.error;

  useEffect(() => {
    if (!reservationPartyId || usesInitialPricing) {
      return;
    }

    let active = true;
    userMeetApi.joinParty(reservationPartyId).then(
      ({data}) => {
        if (active) {
          setRoundPricing({partyId: reservationPartyId, retry: pricingRetry, data});
        }
      },
      error => {
        if (active) {
          setRoundPricing({
            partyId: reservationPartyId,
            retry: pricingRetry,
            error: getBackendErrorMessage(error) ||
              t('meet.failedToLoadActivityParticipationInformation'),
          });
        }
      },
    );
    return () => {
      active = false;
    };
  }, [pricingRetry, reservationPartyId, t, usesInitialPricing]);
  const applicationType =
    reservationInfo?.applicationType ?? routeApplicationType ?? 'SAME_DAY';
  const scheduleType =
    reservationInfo?.scheduleType ?? routeScheduleType ?? 'DAILY';
  const isDateEvent = scheduleType === 'DATE_EVENT';
  const shouldShowDateSelector =
    scheduleType !== 'DATE_EVENT' &&
    applicationType !== 'SAME_DAY' &&
    dateOptions.length > 0;
  const title = reservationInfo?.partyTitle ?? routePartyTitle ?? '';
  const checkInDate =
    selectedDateOption?.partyStartDateTime ??
    reservationInfo?.partyStartDateTime ??
    routePartyStartDateTime ??
    null;
  const checkInTime =
    selectedDateOption?.partyStartTime ??
    selectedDateOption?.partyStartDateTime ??
    reservationInfo?.partyStartDateTime ??
    routePartyStartTime ??
    routePartyStartDateTime ??
    null;
  const checkOutTime =
    selectedDateOption?.partyEndDateTime ??
    selectedDateOption?.partyEndTime ??
    reservationInfo?.partyEndDateTime ??
    routePartyEndTime ??
    null;
  const name = reservationInfo?.name;
  const phone = reservationInfo?.phoneNumber;
  const isReservationGuest =
    pricingInfo?.guest ?? pricingInfo?.isGuest ?? false;
  const priceOptions = useMemo(
    () =>
      Array.isArray(pricingInfo?.priceOptions)
        ? [...pricingInfo.priceOptions].sort(
            (a, b) =>
              Number(a?.displayOrder ?? 0) - Number(b?.displayOrder ?? 0),
          )
        : [],
    [pricingInfo?.priceOptions],
  );
  const selectedPriceOption = priceOptions.find(
    option => String(option?.id) === String(selectedPriceOptionId),
  );
  const reservationAmount = Number(
    selectedPriceOption?.amount ?? pricingInfo?.amount ?? 0,
  );

  useEffect(() => {
    if (priceOptions.length === 0) {
      setSelectedPriceOptionId(null);
      return;
    }

    const currentOption = priceOptions.find(
      option => String(option?.id) === String(selectedPriceOptionId),
    );
    if (currentOption) {
      return;
    }

    const defaultOption = isReservationGuest
      ? priceOptions.find(isGuestOnlyPriceOption) ?? priceOptions[0]
      : priceOptions[0];
    setSelectedPriceOptionId(defaultOption?.id ?? null);
  }, [isReservationGuest, priceOptions, selectedPriceOptionId]);

  useEffect(() => {
    if (selectedDateIndex >= dateOptions.length) {
      setSelectedDateIndex(0);
      return;
    }

    if (isDateOptionClosed(dateOptions[selectedDateIndex])) {
      const firstOpenIndex = dateOptions.findIndex(
        option => !isDateOptionClosed(option),
      );

      if (firstOpenIndex >= 0 && firstOpenIndex !== selectedDateIndex) {
        setSelectedDateIndex(firstOpenIndex);
      }
    }
  }, [dateOptions, selectedDateIndex]);
  const [requestMessage, setRequestMessage] = useState('');
  const {
    scrollRef,
    keyboardHeight,
    contentContainerStyle: keyboardAwareContentStyle,
  } = useKeyboardAwareScrollView({
    basePaddingBottom: 120,
    extraScrollOffset: 80,
    scrollDelay: 160,
    iosOnly: false,
  });
  const requestInputRef = useRef(null);
  const keyboardHeightRef = useRef(0);
  const scrollYRef = useRef(0);
  const isKeyboardVisible = keyboardHeight > 0;

  useEffect(() => {
    keyboardHeightRef.current = keyboardHeight;
  }, [keyboardHeight]);

  const scrollRequestAboveKeyboard = useCallback(() => {
    const keyboardOffset = keyboardHeightRef.current;

    if (!requestInputRef.current || !keyboardOffset) {
      return;
    }

    requestInputRef.current.measureInWindow((x, y, width, height) => {
      const keyboardTop = Dimensions.get('window').height - keyboardOffset;
      const fieldBottom = y + height;
      const overlap = fieldBottom + 20 - keyboardTop;

      if (overlap <= 0) {
        return;
      }

      scrollRef.current?.scrollTo?.({
        y: Math.max(0, scrollYRef.current + overlap),
        animated: true,
      });
    });
  }, [scrollRef]);

  const handleFocusRequest = useCallback(() => {
    requestAnimationFrame(scrollRequestAboveKeyboard);
    setTimeout(scrollRequestAboveKeyboard, 320);
    setTimeout(scrollRequestAboveKeyboard, 520);
  }, [scrollRequestAboveKeyboard]);

  const formatTime = timeStr => {
    if (!timeStr) {
      return t('common.noTime');
    }
    const date = dayjs(timeStr);
    return date.isValid() ? date.format('HH:mm') : timeStr.slice(0, 5);
  };
  const formatDateWithDay = dateStr => {
    if (!dateStr) {
      return '-';
    }
    const date = dayjs(dateStr);
    if (!date.isValid()) {
      return '-';
    }
    return `${date.format('YY.MM.DD')} (${date.format('ddd')})`;
  };
  const formatReservationOption = option => {
    const date = dayjs(option?.partyStartDateTime);
    const dateText = date.isValid() ? date.format('YYYY.MM.DD (ddd)') : '-';
    return `${dateText} ${formatTime(
      option?.partyStartTime ?? option?.partyStartDateTime,
    )}`;
  };

  const eventDateText = formatDateWithDay(checkInDate);
  const eventTimeText = `${formatTime(checkInTime)}~${formatTime(
    checkOutTime,
  )}`;
  const eventDateTimeText =
    eventDateText === '-' ? eventTimeText : `${eventDateText} ${eventTimeText}`;
  const eventThumbnailSource = routeThumbnailUrl
    ? {uri: routeThumbnailUrl}
    : null;
  const [agreements, setAgreements] = useState({
    personalInfo: false,
  });

  // 유효성 검사
  const isAllRequiredAgreed = agreements.personalInfo;
  const selectedStartDateTime = dayjs(
    selectedDateOption?.partyStartDateTime ?? checkInDate,
  );
  const eventStatus = reservationInfo?.eventStatus;
  const canApplySelectedDate = isDateEvent
    ? eventStatus !== 'ENDED' &&
      selectedStartDateTime.isValid() &&
      selectedStartDateTime.isAfter(dayjs())
    : !isDateOptionClosed(selectedDateOption);

  const toggleAgreement = key => {
    setAgreements(prev => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const [isModalVisible, setModalVisible] = useState(false);
  const [reservationError, setReservationError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);
  const [selectedTerm, setSelectedTerm] = useState(null);
  const selectedAgreementDoc =
    selectedTerm && TERM_DOCUMENT_MAP[selectedTerm]
      ? AGREEMENT_CONTENT.USER?.[TERM_DOCUMENT_MAP[selectedTerm]]
      : null;

  const openTermModal = key => {
    setSelectedTerm(key);
    setModalVisible(true);
  };

  const handleAgreeModal = () => {
    if (selectedTerm) {
      setAgreements(prev => ({
        ...prev,
        [selectedTerm]: true,
      }));
    }
    setModalVisible(false);
  };

  // 예약 생성
  const handleCreateReservation = async () => {
    if (
      isSubmittingRef.current ||
      !reservationPartyId ||
      !pricingInfo ||
      (priceOptions.length > 0 && !selectedPriceOption)
    ) {
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setReservationError(null);
    let paymentWindowRef = null;

    try {
      const requestText = requestMessage?.trim() || '';
      const amount = reservationAmount;
      const preparedPaymentWindow =
        Platform.OS === 'web' && amount > 0
          ? prepareWebPaymentWindow()
          : {name: null, windowRef: null};
      paymentWindowRef = preparedPaymentWindow.windowRef;
      const {data} = await api.post(
        `/payments/toss/reservation/party/${reservationPartyId}`,
        {
          amount,
          request: requestText,
          ...(selectedPriceOption?.id != null
            ? {
                selectedPriceOptionId: selectedPriceOption.id,
                selectedPriceOptionName: selectedPriceOption.optionName,
              }
            : {}),
        },
        {timeout: 30000},
      );

      const reservationId =
        typeof data === 'number'
          ? data
          : data?.reservationId ?? data?.id ?? Number.NaN;

      if (!reservationId) {
        throw new Error(t('meet.thereIsNoReservationId'));
      }

      if (data?.requiresPayment === false ||
          (data?.requiresPayment == null && amount === 0)) {
        paymentWindowRef?.close();
        // 0원 결제인 경우 결제창(웹뷰) 및 requestPayment 호출을 거치지 않고 바로 성공 화면으로 이동
        navigation.replace('MeetPaymentSuccess', {
          reservationId,
          partyTitle: title,
          partyStartDateTime: checkInDate,
          partyStartTime: checkInTime,
          partyEndTime: checkOutTime,
          thumbnailUrl: routeThumbnailUrl,
        });
      } else {
        // 유료 결제인 경우 결제 웹뷰로 이동
        navigation.navigate('MeetPayment', {
          amount,
          reservationId,
          partyTitle: title,
          partyStartDateTime: checkInDate,
          partyStartTime: checkInTime,
          partyEndTime: checkOutTime,
          thumbnailUrl: routeThumbnailUrl,
          pointUsed: 0,
          paymentWindowName: preparedPaymentWindow.name,
          paymentChannel,
        });
      }
    } catch (e) {
      paymentWindowRef?.close();
      console.log('createPartyReservation error', e);
      const message = getBackendErrorMessage(e);
      const normalizedMessage =
        typeof message === 'string'
          ? message.trim().replace(/[.!。]+$/, '').trim()
          : '';
      const isDuplicate =
        e?.response?.data?.code === 'DUPLICATE_RESOURCE' ||
        ['ko', 'en'].some(
          language =>
            normalizedMessage ===
            i18n
              .getFixedT(language)('meet.alreadyApplied')
              .replace(/[.!。]+$/, '')
              .trim(),
        );
      if (isDuplicate) {
        setReservationError({isDuplicate: true});
      } else {
        Toast.show({
          type: 'error',
          text1:
            normalizedMessage
              ? message
              : t('meet.anErrorOccurredWhileCreatingTheReservation'),
          position: 'top',
          visibilityTime: 4000,
        });
      }
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleConfirmReservationError = () => {
    const isDuplicate = reservationError?.isDuplicate;
    setReservationError(null);

    if (!isDuplicate) {
      return;
    }

    const navigationState = navigation.getState();
    const previousRoute = navigationState.routes[navigationState.index - 1];

    if (previousRoute?.name === 'MeetDetail') {
      navigation.goBack();
      return;
    }

    navigation.replace('MeetDetail', {
      partyId: selectedDateOption?.partyId ?? partyId,
    });
  };

  const handleBackPress = () => {
    if (step > 1) {
      setStep(prev => prev - 1);
      return;
    }
    navigation.goBack();
  };

  const handleToggleGuideAgreement = () => {
    setGuideAgreed(prev => !prev);
  };

  const handlePressGuideNext = () => {
    if (!guideAgreed) {
      return;
    }

    setStep(2);
  };

  const handleSelectDate = index => {
    if (String(dateOptions[index]?.partyId ?? partyId) !== String(reservationPartyId)) {
      setRoundPricing(null);
      setSelectedPriceOptionId(null);
    }
    setSelectedDateIndex(index);
    setIsDateDropdownOpen(false);
  };

  const renderGuideStep = () => {
    const checked = guideAgreed;

    return (
      <View style={styles.guideContainer}>
        <Header title={t('common.apply_739bc7')} onPress={handleBackPress} />
        <View style={styles.guideProgressTrack}>
          <View style={[styles.guideProgressFill, {width: '50%'}]} />
        </View>

        <View style={styles.guideContent}>
          <WarningAlarm width={36} height={36} />
          <Text style={[FONTS.fs_20_medium, styles.guideTitle]}>
            {t('meet.soThatEveryoneCanHaveAGoodTime')}
            {'\n'}
            {t('meet.beSureToCheckItOut')}
          </Text>

          <ScrollView
            style={styles.guideRuleScroll}
            contentContainerStyle={styles.guideRuleList}
            showsVerticalScrollIndicator={false}
            nestedScrollEnabled>
            {announcementItems.map((item, index) => (
              <View key={`${step}-${index}`} style={styles.guideRuleRow}>
                <View style={styles.guideRuleNumber}>
                  <Text
                    style={[FONTS.fs_16_semibold, styles.guideRuleNumberText]}>
                    {index + 1}
                  </Text>
                </View>
                <Text style={[FONTS.fs_18_medium, styles.guideRuleText]}>
                  {item}
                </Text>
              </View>
            ))}

            <TouchableOpacity
              style={[
                styles.guideAgreeBox,
                checked && styles.guideAgreeBoxActive,
              ]}
              activeOpacity={1}
              onPress={handleToggleGuideAgreement}>
              {checked ? (
                <View style={styles.guideCheckedCircle}>
                  <Unchecked width={20} height={20} />
                </View>
              ) : (
                <View style={styles.guideUncheckedCircle}>
                  <Unchecked width={20} height={20} />
                </View>
              )}
              <Text
                style={[
                  FONTS.fs_16_medium,
                  styles.guideAgreeText,
                  isEnglish && {flex: 1, minWidth: 0},
                  checked && styles.guideAgreeTextActive,
                ]}>
                {t('meet.iCheckedTheUsageRules')}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>

        <View style={styles.guideBottomButtonWrap}>
          <ButtonScarlet
            title={t('common.next')}
            style={styles.guideNextButton}
            disabled={!checked}
            onPress={handlePressGuideNext}
          />
        </View>
      </View>
    );
  };

  if (step === 1 && hasAnnouncementGuide) {
    return renderGuideStep();
  }

  if (!reservationInfo) {
    return (
      <View style={styles.container}>
        <Header title={t('common.reservation')} onPress={handleBackPress} />
        <SkeletonLayout style={{padding: 20, gap: 20}}>
          <View style={styles.eventInfoRow}>
            {eventThumbnailSource ? <Line width={80} height={80} /> : null}
            <View style={{flex: 1, gap: 12}}>
              <Line width="85%" height={20} /><Line width="70%" />
            </View>
          </View>
          <Line width="40%" /><Line width="100%" height={48} />
          <Line width="40%" /><Line width="100%" height={48} />
          <Line width="40%" /><Line width="100%" height={80} />
          <Line width="100%" height={24} />
          <Line width="40%" /><Line width="100%" height={112} style={{borderRadius: 12}} />
        </SkeletonLayout>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Header title={t('common.reservation')} onPress={handleBackPress} />
      <ScrollView
        ref={scrollRef}
        onScroll={e => {
          scrollYRef.current = e?.nativeEvent?.contentOffset?.y ?? 0;
        }}
        scrollEventThrottle={16}
        contentContainerStyle={[
          styles.scrollContent,
          keyboardAwareContentStyle,
        ]}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled">
        {/* 콘텐츠 정보 */}
        <View style={styles.eventInfoRow}>
          {eventThumbnailSource && (
            <View style={styles.eventThumbnail}>
              <AppImage
                source={eventThumbnailSource}
                style={{width: '100%', height: '100%', borderRadius: 4}}
                resizeMode="cover"
                onLoadEnd={() => setLoadedThumbnail(routeThumbnailUrl)}
              />
              {loadedThumbnail !== routeThumbnailUrl ? (
                <SkeletonPulse decorative style={{position: 'absolute', top: 0, left: 0, right: 0, bottom: 0}}>
                  <SkeletonBlock style={{width: 80, height: 80, borderRadius: 4}} />
                </SkeletonPulse>
              ) : null}
            </View>
          )}
          <View style={styles.eventTextRow}>
            <Text style={[FONTS.fs_18_medium]}>{title}</Text>
            <Text style={[FONTS.fs_14_medium]}>{eventDateTimeText}</Text>
          </View>
        </View>

        <View style={styles.devide} />

        {shouldShowDateSelector && (
          <>
            <View style={styles.section}>
              <Text style={[FONTS.fs_16_medium, styles.sectionTitle]}>
                {t('meet.participationSchedule')}
              </Text>
              <TouchableOpacity
                activeOpacity={1}
                style={[
                  styles.dateSelector,
                  isDateDropdownOpen && styles.dateSelectorOpen,
                ]}
                onPress={() => setIsDateDropdownOpen(prev => !prev)}>
                <Text style={[FONTS.fs_14_medium, styles.dateSelectorText]}>
                  {formatReservationOption(selectedDateOption)}
                </Text>
                {isDateDropdownOpen ? (
                  <ChevronUp width={16} height={16} />
                ) : (
                  <ChevronDown width={16} height={16} />
                )}
              </TouchableOpacity>
              {isDateDropdownOpen && (
                <View style={styles.dateDropdownList}>
                  {dateOptions.map((option, index) => {
                    const disabled = isDateOptionClosed(option);
                    const selected = index === selectedDateIndex;
                    const statusLabel = getDateOptionStatusLabel(option);

                    return (
                      <TouchableOpacity
                        activeOpacity={1}
                        key={option.id}
                        style={[
                          styles.dateDropdownItem,
                          selected && styles.dateDropdownItemSelected,
                          disabled && styles.dateDropdownItemDisabled,
                        ]}
                        disabled={disabled}
                        onPress={() => handleSelectDate(index)}>
                        <Text
                          style={[
                            FONTS.fs_14_medium,
                            styles.dateDropdownText,
                            disabled && styles.dateDropdownTextDisabled,
                          ]}>
                          {formatReservationOption(option)}
                        </Text>
                        <Text
                          style={[
                            FONTS.fs_12_medium,
                            styles.dateDropdownStatusText,
                            disabled && styles.dateDropdownClosedText,
                          ]}>
                          {statusLabel}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </View>

            <View style={styles.devide} />
          </>
        )}

        {!pricingInfo && (
          <View style={styles.section}>
            {pricingError ? (
              <>
                <Text>{pricingError}</Text>
                <TouchableOpacity onPress={() => setPricingRetry(value => value + 1)}>
                  <Text>{t('common.retry')}</Text>
                </TouchableOpacity>
              </>
            ) : (
              <Line width="100%" height={48} />
            )}
          </View>
        )}

        {priceOptions.length > 0 && (
          <>
            <View style={styles.section}>
              <Text style={[FONTS.fs_16_medium, styles.sectionTitle]}>
                {t('meet.participationOptions')}
              </Text>
              <View style={styles.priceOptionList}>
                {priceOptions.map(option => {
                  const selected =
                    String(option?.id) === String(selectedPriceOptionId);
                  const guestOnly = isGuestOnlyPriceOption(option);

                  return (
                    <TouchableOpacity
                      key={option?.id ?? option?.optionName}
                      activeOpacity={1}
                      onPress={() => setSelectedPriceOptionId(option.id)}
                      style={[
                        styles.priceOption,
                        isEnglish && {paddingVertical: 12},
                        selected && styles.priceOptionSelected,
                      ]}>
                      <View style={[styles.priceOptionNameRow, isEnglish && {flexWrap: 'wrap', minWidth: 0}]}>
                        {selected ? (
                          <RadioChecked width={20} height={20} />
                        ) : (
                          <RadioUnchecked width={20} height={20} />
                        )}
                        <Text
                          numberOfLines={isEnglish ? undefined : 1}
                          ellipsizeMode="tail"
                          style={[FONTS.fs_14_medium, styles.priceOptionName]}>
                          {option?.optionName}
                        </Text>
                        {guestOnly ? (
                          <View
                            style={[
                              styles.guestOnlyBadge,
                              selected && styles.guestOnlyBadgeSelected,
                            ]}>
                            <Text
                              style={[
                                FONTS.fs_12_medium,
                                styles.guestOnlyBadgeText,
                              ]}>
                              {t('common.forHotelGuestsOnly')}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      <Text
                        style={[
                          FONTS.fs_16_semibold,
                          styles.priceOptionAmount,
                        ]}>
                        {Number(option?.amount ?? 0).toLocaleString('ko-KR')}
                        {t('common.won')}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View style={styles.devide} />
          </>
        )}

        {/* 예약자 정보 */}
        <View style={styles.section}>
          <Text style={[FONTS.fs_16_medium, styles.sectionTitle]}>
            {t('common.reservationInformation_206122')}
          </Text>
          <View style={styles.userInfo}>
            <Text style={[FONTS.fs_14_medium, styles.userInfoTitle]}>
              {t('common.name')}
            </Text>
            <Text style={FONTS.fs_14_medium}>{name}</Text>
          </View>
          <View style={styles.userInfo}>
            <Text style={[FONTS.fs_14_medium, styles.userInfoTitle]}>
              {t('common.phoneNumber')}
            </Text>
            <Text style={FONTS.fs_14_medium}>{formatPhoneNumber(phone)}</Text>
          </View>
        </View>

        <View style={styles.devide} />

        {/* 요청사항 */}
        <View style={styles.section} ref={requestInputRef}>
          <Text style={[FONTS.fs_16_medium, styles.sectionTitle]}>
            {t('common.requestOptional')}
          </Text>
          <View style={styles.inputWrapper}>
            <TextInput
              style={[FONTS.fs_14_regular, styles.requestInput]}
              placeholder={t('common.pleaseConveyYourRequestToTheHost')}
              placeholderTextColor={COLORS.grayscale_400}
              value={requestMessage}
              onChangeText={setRequestMessage}
              onFocus={handleFocusRequest}
            />
          </View>
        </View>

        <View style={styles.devide} />

        <View style={styles.section}>
          <View style={[styles.userInfo, {flexWrap: 'wrap', gap: 12}]}>
            <Text style={[FONTS.fs_16_semibold, {flexShrink: 1}]}>
              {t('common.totalPaymentAmount')}
            </Text>
            <Text style={[FONTS.fs_18_semibold, {flexShrink: 1, marginLeft: 'auto'}]}>
              {pricingInfo ? formatCurrency(reservationAmount) : null}
            </Text>
          </View>
        </View>

        <PaymentChannelSelector
          value={paymentChannel}
          onChange={setPaymentChannel}
          disabled={isSubmitting}
          style={{marginTop: 24}}
        />

        {/* 약관 동의 */}
        <View style={styles.agreeRowContainer}>
          <View style={styles.agreeRowConent}>
            <View style={[styles.agreeRow, isEnglish && {alignItems: 'flex-start'}]}>
              <TouchableOpacity
                activeOpacity={1}
                onPress={() => toggleAgreement('personalInfo')}
                style={[styles.agreeRow, isEnglish && {alignItems: 'flex-start'}]}>
                {agreements.personalInfo ? (
                  <View style={styles.checkedBox}>
                    <Checked width={24} height={24} />
                  </View>
                ) : (
                  <View style={styles.uncheckedBox}>
                    <Unchecked width={24} height={24} />
                  </View>
                )}
              </TouchableOpacity>
              <Text style={[FONTS.fs_14_regular, styles.agreeText, isEnglish && {flex: 1, minWidth: 0, lineHeight: 20}]}>
                <Trans
                  i18nKey="meet.personalInformationConsent"
                  components={{
                    required: (
                      <Text
                        style={[FONTS.fs_14_semibold, styles.nessesaryText]}
                      />
                    ),
                  }}
                />
              </Text>
              <TouchableOpacity
                activeOpacity={1}
                style={[styles.seeMore, isEnglish && {position: 'relative', flexShrink: 0, alignSelf: 'flex-start', paddingVertical: 2}]}
                onPress={() => openTermModal('personalInfo')}>
                <Text style={[FONTS.fs_12_medium, styles.seeMoreText]}>
                  {t('common.view')}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </ScrollView>

      {!isKeyboardVisible ? (
        <View style={styles.fixedButton}>
          <ButtonScarlet
            title={reservationAmount > 0
              ? t('guesthouse.payValueWon', {value1: formatNumber(reservationAmount)})
              : t('common.apply_15e2a7')}
            disabled={
              isSubmitting ||
              !pricingInfo ||
              !isAllRequiredAgreed ||
              !canApplySelectedDate ||
              (priceOptions.length > 0 && !selectedPriceOption)
            }
            onPress={handleCreateReservation}
          />
        </View>
      ) : null}

      {/* 약관동의 모달 */}
      <TermsModal
        visible={isModalVisible}
        onClose={() => setModalVisible(false)}
        title={selectedAgreementDoc?.title || ''}
        content={selectedAgreementDoc?.detail || ''}
        contentHtml={selectedAgreementDoc?.detailHtml || ''}
        onAgree={handleAgreeModal}
      />
      <AlertModal
        visible={Boolean(reservationError?.isDuplicate)}
        title={t('meet.alreadyApplied')}
        buttonText={t('common.confirm')}
        onPress={handleConfirmReservationError}
        onRequestClose={() => setReservationError(null)}
      />
    </View>
  );
};

export default MeetReservation;
