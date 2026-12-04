import React, {useEffect, useRef, useState} from 'react';

import ReviewPromptModal from '@components/modals/ReviewPromptModal';
import useUserStore from '@stores/userStore';
import userMyApi from '@utils/api/userMyApi';
import {navigationRef} from '@utils/navigationService';
import {formatLocalDateTimeToDotAndTimeWithDay} from '@utils/formatDate';
import {startReviewPromptVisit} from '@utils/reviewPromptReturn';
import {getReviewDraftKey, loadReviewDraft, removeReviewDraft} from '@utils/reviewDraft';

const navigateToCandidate = (candidate, initialRating, promptVisitId) => {
  if (!candidate || !navigationRef.isReady()) return false;

  const isParty = candidate.type === 'PARTY';
  const usedUntil = candidate.usedUntil
    ? formatLocalDateTimeToDotAndTimeWithDay(candidate.usedUntil)
    : undefined;

  navigationRef.navigate(
    isParty ? 'UserPartyReviewForm' : 'UserGuesthouseReviewForm',
    {
      reviewType: isParty ? 'party' : 'guesthouse',
      guesthouseId: isParty ? undefined : candidate.targetId,
      partyId: isParty ? candidate.targetId : undefined,
      reservationId: isParty ? undefined : candidate.reservationId,
      partyReservationId: isParty ? candidate.reservationId : undefined,
      guesthouseName: isParty ? undefined : candidate.title,
      partyTitle: isParty ? candidate.title : undefined,
      roomName: candidate.roomName,
      checkOutFormatted: usedUntil,
      fromReviewPrompt: true,
      initialRating,
      promptVisitId,
    },
  );
  return true;
};

const ReviewPromptGate = () => {
  const accessToken = useUserStore(state => state.accessToken);
  const userRole = useUserStore(state => state.userRole);
  const userId = useUserStore(
    state => state.userProfile?.userId ?? state.userProfile?.email,
  );
  const [candidate, setCandidate] = useState(null);
  const [writing, setWriting] = useState(false);
  const [promptRating, setPromptRating] = useState(0);
  const checkedAccounts = useRef(new Set());

  const accountKey = userId == null ? null : String(userId);

  useEffect(() => {
    if (!accessToken || userRole !== 'USER' || !accountKey) {
      setCandidate(null);
      setWriting(false);
      return undefined;
    }

    if (checkedAccounts.current.has(accountKey)) return undefined;
    checkedAccounts.current.add(accountKey);

    let cancelled = false;
    userMyApi
      .getReviewPrompt()
      .then(async ({data}) => {
        const candidateType = data?.candidate?.type;
        if (
          !cancelled &&
          data?.dismissed === false &&
          data.candidate?.reservationId != null &&
          data.candidate?.targetId != null &&
          ['GUESTHOUSE', 'PARTY'].includes(candidateType)
        ) {
          const nextCandidate = data.candidate;
          const draft = await loadReviewDraft(
            getReviewDraftKey({
              userId: accountKey,
              type: candidateType,
              reservationId: nextCandidate.reservationId,
            }),
          );

          if (cancelled) return;
          if (!draft || !navigateToCandidate(nextCandidate)) {
            setCandidate(nextCandidate);
          }
        }
      })
      .catch(() => {
        // 실패를 후보 없음으로 고정하지 않는다. 다음 인증 진입에서 다시 조회한다.
        checkedAccounts.current.delete(accountKey);
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken, accountKey, userRole]);

  const handleDismiss = async () => {
    await userMyApi.dismissReviewPrompt();
    setCandidate(current => current === candidate ? null : current);
  };

  const handleWrite = rating => {
    if (!navigationRef.isReady()) return;
    const visitId = startReviewPromptVisit(submitted => {
      const {accessToken: token, userRole: role, userProfile} = useUserStore.getState();
      const currentId = userProfile?.userId ?? userProfile?.email;
      if (!token || role !== 'USER' || String(currentId) !== accountKey) return;
      setCandidate(submitted ? null : candidate);
      setWriting(false);
    });
    setPromptRating(rating);
    setWriting(true);
    navigateToCandidate(candidate, rating, visitId);
  };

  const handleSubmit = async rating => {
    const {type, targetId, reservationId} = candidate;
    const isParty = type === 'PARTY';
    try {
      if (isParty) {
        await userMyApi.createPartyReview(targetId, {partyReservationId: reservationId, rating});
      } else {
        await userMyApi.createReview(targetId, {reservationId, rating});
      }
    } catch (error) {
      const saved = await (isParty ? userMyApi.getMyPartyReviews() : userMyApi.getMyReviews())
        .then(({data}) => {
          const items = Array.isArray(data) ? data : data?.reviews;
          return Array.isArray(items) && items.some(item =>
            String(item.reservationId ?? item.partyReservationId) === String(reservationId) &&
            (item.reviewed === true || item.isReviewed === true || item.reviewId != null)
          );
        })
        .catch(() => false);
      if (!saved) throw error;
    }
    removeReviewDraft(getReviewDraftKey({userId: accountKey, type, reservationId})).catch(() => {});
    setCandidate(current => current === candidate ? null : current);
  };

  return (
    candidate && !writing && <ReviewPromptModal
      key={`${accountKey}:${candidate.type}:${candidate.reservationId}`}
      candidate={candidate}
      initialRating={promptRating}
      visible={Boolean(candidate)}
      onDismiss={handleDismiss}
      onWrite={handleWrite}
      onSubmit={handleSubmit}
    />
  );
};

export default ReviewPromptGate;
