import {formatNumber} from './localeFormat';

export const formatPartyListPrice = (party, t) => {
  if (party.chargeType === 'FREE') {
    return t('common.free');
  }

  return t('meet.listPriceFrom', {value1: formatNumber(party.amount)});
};
