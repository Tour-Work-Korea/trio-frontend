import {useTranslation} from 'react-i18next';
import React, {useState, useRef, useEffect, useMemo} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
  KeyboardAvoidingView,
  Platform,
  PanResponder,
} from 'react-native';
import {useRoute, useNavigation} from '@react-navigation/native';

import Header from '@components/Header';
import {COLORS} from '@constants/colors';
import {FONTS} from '@constants/fonts';
import styles from './UserGuesthouseReviewForm.styles';
import ButtonScarlet from '@components/ButtonScarlet';
import {uploadMultiImage} from '@utils/imageUploadHandler';
import ReviewConfirmModal from '@components/modals/UserMy/Guesthouse/ReviewConfirmModal';
import ReviewSuccessModal from '@components/modals/UserMy/Guesthouse/ReviewSuccessModal';
import AppImage from '@components/AppImage';
import userMyApi from '@utils/api/userMyApi';
import {finishReviewPromptVisit} from '@utils/reviewPromptReturn';
import useUserStore from '@stores/userStore';
import {
  getReviewDraftKey,
  loadReviewDraft,
  removeReviewDraft,
  saveReviewDraft,
} from '@utils/reviewDraft';

import StarFilled from '@assets/images/star_filled.svg';
import StarHalf from '@assets/images/star_half.svg';
import StarEmpty from '@assets/images/star_empty.svg';
import PlusImg from '@assets/images/add_image_gray.svg';
import XBtn from '@assets/images/x_gray.svg';
import ReviewPointIcon from '@assets/images/review_point_orange.svg';

const MIN_REVIEW_LENGTH = 10;

const hasSubmittedReservation = (payload, reservationId) => {
  const items = Array.isArray(payload?.reviews)
    ? payload.reviews
    : Array.isArray(payload)
      ? payload
      : [];

  return items.some(
    item =>
      String(item?.reservationId ?? item?.partyReservationId ?? '') ===
        String(reservationId) &&
      (item?.reviewed === true ||
        item?.isReviewed === true ||
        item?.reviewId != null),
  );
};

const UserGuesthouseReviewForm = () => {
  const {t} = useTranslation();
  const noticeList = [
    t('guesthouse.anyoneCanViewYourReviewAlongWithYourNicknameAnd'),
    t('guesthouse.honestReviewsAreOfGreatHelpToGuesthouseGuestsHowever'),
    t('guesthouse.responsibilityForTheReviewLiesWithTheAuthorAndWalkaway'),
  ];

  const route = useRoute();
  const navigation = useNavigation();

  const {
    reviewType,
    guesthouseId,
    reservationId,
    guesthouseName,
    roomName,
    guesthouseAddress,
    checkInFormatted,
    checkOutFormatted,
    partyId,
    partyReservationId,
    partyTitle,
    initialRating = 0,
    promptVisitId,
  } = route.params ?? {};
  const isPartyReview =
    reviewType === 'party' || route.name === 'UserPartyReviewForm';
  const userId = useUserStore(
    state => state.userProfile?.userId ?? state.userProfile?.email,
  );
  const [images, setImages] = useState([]);
  const [reviewText, setReviewText] = useState('');
  const [rating, setRating] = useState(initialRating);
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [modalVisible, setModalVisible] = useState(false); // 확인 모달
  const [successModalVisible, setSuccessModalVisible] = useState(false); // 성공 모달
  const trimmedReviewLength = reviewText.trim().length;
  const isReviewTooShort =
    trimmedReviewLength > 0 && trimmedReviewLength < MIN_REVIEW_LENGTH;
  const isPhotoTextMissing =
    images.length > 0 && trimmedReviewLength < MIN_REVIEW_LENGTH;
  const isSubmitDisabled =
    rating === 0 || isReviewTooShort || isPhotoTextMissing;

  const activeReservationId = isPartyReview
    ? partyReservationId
    : reservationId;
  const draftKey = useMemo(
    () =>
      getReviewDraftKey({
        userId,
        type: isPartyReview ? 'PARTY' : 'GUESTHOUSE',
        reservationId: activeReservationId,
      }),
    [activeReservationId, isPartyReview, userId],
  );
  const scrollViewRef = useRef(null);
  const submittedRef = useRef(false);

  useEffect(() => () => {
    finishReviewPromptVisit(promptVisitId, submittedRef.current);
  }, [promptVisitId]);

  useEffect(() => {
    let cancelled = false;
    setDraftLoaded(false);

    loadReviewDraft(draftKey).then(draft => {
      if (cancelled) return;
      if (draft) {
        setRating(initialRating || Number(draft.rating) || 0);
        setReviewText(
          typeof draft.reviewText === 'string' ? draft.reviewText : '',
        );
        setImages(Array.isArray(draft.images) ? draft.images.slice(0, 5) : []);
      }
      setDraftLoaded(true);
    });

    return () => {
      cancelled = true;
    };
  }, [draftKey, initialRating]);

  useEffect(() => {
    if (!draftLoaded || !draftKey) return undefined;

    const timeoutId = setTimeout(() => {
      if (submittedRef.current) return;
      if (rating === 0 && !reviewText && images.length === 0) {
        removeReviewDraft(draftKey).catch(() => {});
      } else {
        saveReviewDraft(draftKey, {rating, reviewText, images}).catch(() => {});
      }
    }, 250);

    return () => clearTimeout(timeoutId);
  }, [draftKey, draftLoaded, images, rating, reviewText]);

  const ratingRowRef = useRef(null);
  const ratingDragRef = useRef({active: false, left: null, pageX: 0});
  const ratingDrag = useMemo(() => {
    const updateRating = () => {
      const {active, left, pageX} = ratingDragRef.current;
      if (!active || left == null) return;
      const offset = Math.max(0, pageX - left);
      const star = Math.min(4, Math.floor(offset / 48));
      const half = offset - star * 48 < 20;
      setRating(star + (half ? 0.5 : 1));
    };

    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, {dx, dy}) =>
        Math.abs(dx) > 4 && Math.abs(dx) > Math.abs(dy),
      onPanResponderGrant: (event, gesture) => {
        const drag = {active: true, left: null, pageX: gesture.moveX || event.nativeEvent.pageX};
        ratingDragRef.current = drag;
        ratingRowRef.current?.measure((x, y, width, height, pageX) => {
          drag.left = pageX;
          if (ratingDragRef.current === drag) updateRating();
        });
      },
      onPanResponderMove: (_, {moveX}) => {
        ratingDragRef.current.pageX = moveX;
        updateRating();
      },
      onPanResponderRelease: () => {
        ratingDragRef.current.active = false;
      },
      onPanResponderTerminate: () => {
        ratingDragRef.current.active = false;
      },
    });
  }, []);

  const renderStars = () =>
    [1, 2, 3, 4, 5].map(star => {
      const Icon =
        rating >= star ? StarFilled : rating === star - 0.5 ? StarHalf : StarEmpty;
      return (
        <View key={star} style={styles.ratingStar}>
          <View pointerEvents="none">
            <Icon width={40} height={40} />
          </View>
          <View style={styles.ratingTargets}>
            {[star - 0.5, star].map(value => (
              <TouchableOpacity
                key={value}
                accessibilityRole="button"
                accessibilityLabel={String(value)}
                accessibilityState={{selected: rating === value}}
                style={styles.ratingTarget}
                onPress={() => setRating(value)}
              />
            ))}
          </View>
        </View>
      );
    });

  // 사진 업로드
  const handleAddImage = async () => {
    if (images.length >= 5) {
      Alert.alert(t('guesthouse.youCanUploadUpTo5Photos'));
      return;
    }

    // 남은 슬롯 수 계산
    const remainingSlots = 5 - images.length;
    if (remainingSlots <= 0) return; // 안전 처리

    // 여러 장 업로드
    const uploadedUrls = await uploadMultiImage(remainingSlots);
    if (uploadedUrls.length > 0) {
      setImages(prev => [...prev, ...uploadedUrls]);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{flex: 1}}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 80 : 0}>
      <View style={styles.container}>
        <Header title={t('guesthouse.writeAReview')} />

        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={styles.infoContainer}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          nestedScrollEnabled>
          {/* 숙소 또는 콘텐츠 정보 */}
          <View style={styles.infoBox}>
            <Text style={[FONTS.fs_16_semibold, styles.nameText]}>
              {isPartyReview ? partyTitle : guesthouseName}
            </Text>
            {!isPartyReview && (
              <>
                <Text style={[FONTS.fs_14_medium, styles.roomText]}>
                  {roomName}
                </Text>
                <Text style={[FONTS.fs_12_medium, styles.adressText]}>
                  {guesthouseAddress}
                </Text>
              </>
            )}
            {checkInFormatted || checkOutFormatted ? (
              <View style={styles.dateContent}>
                {checkInFormatted ? (
                  <View style={styles.dateContainer}>
                    <Text style={[FONTS.fs_14_semibold, styles.dateText]}>
                      {checkInFormatted.date}
                    </Text>
                    <Text style={[FONTS.fs_12_medium, styles.timeText]}>
                      {checkInFormatted.time}
                    </Text>
                  </View>
                ) : null}
                {checkInFormatted && checkOutFormatted ? (
                  <Text style={[FONTS.fs_14_medium, styles.devideText]}>~</Text>
                ) : null}
                {checkOutFormatted ? (
                  <View style={styles.dateContainer}>
                    <Text style={[FONTS.fs_14_semibold, styles.dateText]}>
                      {checkOutFormatted.date}
                    </Text>
                    <Text style={[FONTS.fs_12_medium, styles.timeText]}>
                      {checkOutFormatted.time}
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>

          {/* 콘텐츠 리뷰 포인트 정책 확정 전까지 게하 리뷰에만 노출 */}
          {!isPartyReview && (
            <View style={styles.pointNoticeRow}>
              <ReviewPointIcon width={28} height={28} />
              <View style={styles.pointNoticeTextRow}>
                <Text style={[FONTS.fs_14_medium, styles.pointNoticeText1]}>
                  {t('guesthouse.earn1000pForPhotoReviewsAnd300pForArticle')}
                </Text>
                <Text style={[FONTS.fs_12_medium, styles.pointNoticeText2]}>
                  {t('guesthouse.getPointsWithVividReviews')}
                </Text>
              </View>
            </View>
          )}

          {/* 별점 */}
          <View style={styles.reviewRow}>
            <Text style={[FONTS.fs_14_medium, styles.rowTitle]}>
              {isPartyReview
                ? t('guesthouse.satisfactionWithActivity')
                : t('guesthouse.satisfactionWithTheGuesthouse')}
            </Text>
            <View
              ref={ratingRowRef}
              collapsable={false}
              style={styles.ratingContainer}
              {...ratingDrag.panHandlers}>
              {renderStars()}
            </View>
          </View>

          {/* 사진 업로드 */}
          <View style={styles.reviewRow}>
            <View style={styles.rowTitleContainer}>
              <Text style={[FONTS.fs_14_medium, styles.rowTitle]}>
                {t('guesthouse.uploadPhoto')}
              </Text>
              <Text style={[FONTS.fs_12_light, styles.imageText]}>
                <Text style={[{color: COLORS.primary_orange}]}>
                  {images.length}
                </Text>
                /5
              </Text>
            </View>
            <ScrollView
              horizontal
              nestedScrollEnabled
              showsHorizontalScrollIndicator={false}
              style={styles.imageContainer}
              directionalLockEnabled>
              {images.length < 5 && (
                <TouchableOpacity
                  activeOpacity={1}
                  style={styles.uploadBtn}
                  onPress={handleAddImage}>
                  <PlusImg width={28} height={28} />
                </TouchableOpacity>
              )}
              {images.map((img, idx) => (
                <View key={idx} pointerEvents="box-none">
                  <AppImage
                    pointerEvents="none"
                    uri={img}
                    style={styles.reviewImage}
                  />

                  <TouchableOpacity
                    activeOpacity={1}
                    style={styles.xbutton}
                    onPress={() => {
                      setImages(prev => prev.filter((_, i) => i !== idx));
                    }}>
                    <XBtn width={18} height={18} />
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
          </View>

          {/* 리뷰 입력 */}
          <View style={styles.reviewRow}>
            <View style={styles.rowTitleContainer}>
              <Text style={[FONTS.fs_14_medium, styles.rowTitle]}>
                {isPartyReview
                  ? t('guesthouse.aboutActivity')
                  : t('guesthouse.aboutTheGuesthouse')}
              </Text>
              <Text style={[FONTS.fs_12_light, styles.imageText]}>
                <Text style={[{color: COLORS.primary_orange}]}>
                  {reviewText.length}
                </Text>
                /1,000
              </Text>
            </View>
            <TextInput
              style={[
                FONTS.fs_14_regular,
                styles.textArea,
                isReviewTooShort && styles.textAreaError,
              ]}
              placeholder={t('guesthouse.pleaseWriteAReviewAboutValue', {
                value1: isPartyReview
                  ? t('common.activity')
                  : t('common.guestHouse'),
              })}
              placeholderTextColor={COLORS.grayscale_400}
              multiline
              maxLength={1000}
              value={reviewText}
              onChangeText={setReviewText}
              onFocus={() =>
                setTimeout(
                  () => scrollViewRef.current?.scrollToEnd({animated: true}),
                  100,
                )
              }
            />

            <TouchableOpacity
              activeOpacity={1}
              onPress={() => setReviewText('')}>
              <Text style={[FONTS.fs_12_medium, styles.rewriteText]}>
                {t('common.rewrite')}
              </Text>
            </TouchableOpacity>
            {trimmedReviewLength > 0 || images.length > 0 ? (
              <Text
                style={[
                  FONTS.fs_12_light,
                  styles.reviewLengthGuide,
                  (isReviewTooShort || isPhotoTextMissing) &&
                    styles.reviewLengthGuideError,
                ]}>
                {t('guesthouse.minimum')}
                {MIN_REVIEW_LENGTH}
                {t('guesthouse.pleaseWriteAtLeastTwoCharacters')}
              </Text>
            ) : null}
          </View>

          {/* 안내 문구 */}
          <View style={styles.noticeWrapper}>
            {noticeList.map((text, idx) => (
              <Text key={idx} style={[FONTS.fs_12_light, styles.noticeText]}>
                {'\u2022'}{' '}
                {isPartyReview
                  ? text.replaceAll(
                      t('common.guestHouse'),
                      t('common.activity'),
                    )
                  : text}
              </Text>
            ))}
          </View>

          {/* 버튼 */}
          <View style={styles.submitBtn}>
            <ButtonScarlet
              disabled={isSubmitDisabled}
              title={t('guesthouse.registerAReview')}
              onPress={() => setModalVisible(true)}
            />
          </View>

          {/* 리뷰 등록 확인 모달 */}
          <ReviewConfirmModal
            visible={modalVisible}
            onCancel={() => setModalVisible(false)}
            guesthouseId={guesthouseId}
            onConfirm={
              isPartyReview
                ? () =>
                    userMyApi.createPartyReview(partyId, {
                      rating,
                      detail: reviewText.trim(),
                      imageUrls: images,
                      partyReservationId,
                    })
                : undefined
            }
            data={{
              rating,
              detail: reviewText.trim(),
              imageUrls: images,
              isJobReview: false,
              reservationId,
            }}
            verifySubmitted={async () => {
              const response = isPartyReview
                ? await userMyApi.getMyPartyReviews()
                : await userMyApi.getMyReviews();
              return hasSubmittedReservation(
                response.data,
                activeReservationId,
              );
            }}
            onSuccess={() => {
              submittedRef.current = true;
              finishReviewPromptVisit(promptVisitId, true);
              removeReviewDraft(draftKey).catch(() => {});
              setModalVisible(false);
              setSuccessModalVisible(true);
            }}
          />

          {/* 리뷰 등록 성공 모달 */}
          <ReviewSuccessModal
            visible={successModalVisible}
            hasPhotoReview={images.length > 0}
            showPointReward={!isPartyReview && trimmedReviewLength > 0}
            onClose={() => {
              setSuccessModalVisible(false);
              navigation.goBack();
            }}
          />
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
};

export default UserGuesthouseReviewForm;
