import AsyncStorage from '@react-native-async-storage/async-storage';

const REVIEW_DRAFT_PREFIX = 'review-draft:v1';

export const getReviewDraftKey = ({userId, type, reservationId}) => {
  if (userId == null || !type || reservationId == null) return null;

  return [REVIEW_DRAFT_PREFIX, userId, type, reservationId].join(':');
};

export const loadReviewDraft = async key => {
  if (!key) return null;

  try {
    const value = await AsyncStorage.getItem(key);
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
};

export const saveReviewDraft = async (key, draft) => {
  if (!key) return;
  await AsyncStorage.setItem(key, JSON.stringify(draft));
};

export const removeReviewDraft = async key => {
  if (!key) return;
  await AsyncStorage.removeItem(key);
};
