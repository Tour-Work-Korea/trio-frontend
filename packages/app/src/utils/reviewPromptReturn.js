let activeVisit;
let visitId = 0;

export const startReviewPromptVisit = onReturn => {
  const id = String(++visitId);
  activeVisit = {id, onReturn};
  return id;
};

export const finishReviewPromptVisit = (id, submitted) => {
  if (!id || activeVisit?.id !== id) return;
  const {onReturn} = activeVisit;
  activeVisit = undefined;
  onReturn(submitted);
};
