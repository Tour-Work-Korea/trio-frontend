import React, {useRef, useState} from 'react';
import {ScrollView, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {useTranslation} from 'react-i18next';

import Modal from '@components/modals/AdaptiveModal';
import AdaptiveText from '@components/AdaptiveText';
import ButtonScarlet from '@components/ButtonScarlet';
import ContentImage from '@screens/_components/ContentImage';
import {getLocalizedErrorMessage} from '@utils/localizedError';
import {COLORS} from '@constants/colors';
import {FONTS} from '@constants/fonts';
import {formatLocalDateTimeToDotAndTimeWithDay} from '@utils/formatDate';

import XBtn from '@assets/images/x_gray.svg';
import StarEmpty from '@assets/images/star_empty.svg';
import StarFilled from '@assets/images/star_filled.svg';
import StarHalf from '@assets/images/star_half.svg';

const ReviewPromptModal = ({candidate, visible, onDismiss, onWrite, onSubmit, initialRating = 0}) => {
  const {t} = useTranslation();
  const [rating, setRating] = useState(initialRating);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState(null);
  const pending = useRef(false);
  const photo = [candidate.imageUrl, candidate.photoUrl, candidate.imageUrls?.[0]]
    .find(value => typeof value === 'string' && value.trim());
  const isParty = candidate.type === 'PARTY';

  const usedUntil = candidate?.usedUntil
    ? formatLocalDateTimeToDotAndTimeWithDay(candidate.usedUntil)
    : null;

  const run = async action => {
    if (pending.current) return;

    pending.current = true;
    setBusy(true);
    setFailure(null);
    try {
      await (action === 'dismiss' ? onDismiss() : onSubmit(rating));
    } catch (error) {
      const data = error?.response?.data;
      const serverMessage = [data?.originalMessage, data?.error, data].find(
        value => typeof value === 'string' && value.trim(),
      );
      setFailure({action, message: serverMessage || getLocalizedErrorMessage(error)});
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.overlay}>
        <ScrollView style={styles.container} contentContainerStyle={styles.content} bounces={false}>
          <TouchableOpacity
            activeOpacity={1}
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
            disabled={busy}
            style={styles.closeButton}
            onPress={() => run('dismiss')}>
            <XBtn width={24} height={24} />
          </TouchableOpacity>

          {photo ? <ContentImage uri={photo} style={styles.photo} /> : null}
          <Text
            style={[FONTS.fs_18_semibold, styles.title, photo && styles.titleAfterPhoto]}
            numberOfLines={2}>
            {candidate?.title}
          </Text>
          {candidate?.roomName ? (
            <Text style={[FONTS.fs_14_medium, styles.meta]} numberOfLines={1}>
              {candidate.roomName}
            </Text>
          ) : null}
          {usedUntil ? (
            <Text style={[FONTS.fs_14_medium, styles.meta]}>
              {usedUntil.date} {usedUntil.time}
            </Text>
          ) : null}

          <AdaptiveText style={styles.heading}>
            {t(isParty ? 'reviewPrompt.activityQuestion' : 'reviewPrompt.guesthouseQuestion')}
          </AdaptiveText>
          <View style={styles.stars}>
            {[1, 2, 3, 4, 5].map(star => {
              const Icon = rating >= star ? StarFilled : rating === star - 0.5 ? StarHalf : StarEmpty;
              return (
                <View key={star} style={styles.star}>
                  <View pointerEvents="none">
                    <Icon width={36} height={36} />
                  </View>
                  <View style={styles.starTargets}>
                    {[star - 0.5, star].map(value => (
                      <TouchableOpacity
                        key={value}
                        accessibilityRole="button"
                        accessibilityLabel={String(value)}
                        accessibilityState={{selected: rating === value}}
                        disabled={busy}
                        style={styles.starTarget}
                        onPress={() => {
                          setRating(value);
                          if (failure?.action === 'submit') setFailure(null);
                        }}
                      />
                    ))}
                  </View>
                </View>
              );
            })}
          </View>
          <TouchableOpacity
            accessibilityRole="button"
            disabled={busy}
            style={styles.writeField}
            onPress={() => onWrite(rating)}>
            <AdaptiveText style={[styles.fieldText, !isParty && styles.rewardText]}>
              {t(isParty
                ? 'reviewPrompt.addDetails'
                : 'guesthouse.earn1000pForPhotoReviewsAnd300pForArticle')}
            </AdaptiveText>
          </TouchableOpacity>

          {failure ? (
            <View style={styles.errorBox}>
              <Text style={[FONTS.fs_12_medium, styles.errorText]}>
                {failure.message}
              </Text>
              <TouchableOpacity
                activeOpacity={1}
                disabled={busy}
                onPress={() => run(failure.action)}>
                <Text style={[FONTS.fs_14_semibold, styles.retryText]}>
                  {t('common.retry')}
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}

          <ButtonScarlet
            title={t('guesthouse.registerAReview')}
            disabled={busy || !rating}
            style={styles.writeButton}
            onPress={() => run('submit')}
          />
        </ScrollView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    backgroundColor: COLORS.modal_background,
  },
  container: {
    width: '100%',
    maxWidth: 380,
    maxHeight: '90%',
    flexGrow: 0,
    borderRadius: 20,
    backgroundColor: COLORS.grayscale_0,
  },
  content: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 24,
  },
  photo: {
    width: '100%',
    height: 144,
    borderRadius: 12,
  },
  closeButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    zIndex: 1,
    padding: 4,
  },
  heading: {
    ...FONTS.fs_14_semibold,
    marginTop: 20,
    color: COLORS.grayscale_900,
    textAlign: 'center',
  },
  stars: {
    flexDirection: 'row',
    marginTop: 8,
  },
  star: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  starTargets: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: 'row',
  },
  starTarget: {
    width: '50%',
    height: '100%',
  },
  writeField: {
    alignSelf: 'stretch',
    minHeight: 64,
    marginTop: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.grayscale_200,
    borderRadius: 10,
  },
  fieldText: {
    ...FONTS.fs_14_medium,
    color: COLORS.grayscale_500,
  },
  rewardText: {
    color: COLORS.primary_orange,
  },
  title: {
    paddingHorizontal: 28,
    color: COLORS.grayscale_900,
    textAlign: 'center',
  },
  titleAfterPhoto: {
    marginTop: 12,
  },
  meta: {
    marginTop: 4,
    color: COLORS.grayscale_500,
    textAlign: 'center',
  },
  errorBox: {
    width: '100%',
    marginTop: 16,
    padding: 12,
    alignItems: 'center',
    gap: 8,
    borderRadius: 8,
    backgroundColor: COLORS.grayscale_100,
  },
  errorText: {
    color: COLORS.semantic_red,
    textAlign: 'center',
  },
  retryText: {
    color: COLORS.primary_orange,
  },
  writeButton: {
    marginTop: 20,
  },
});

export default ReviewPromptModal;
