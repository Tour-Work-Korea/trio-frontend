import i18n from '@trio/app/src/i18n';
import {create} from 'zustand';
import useLocaleStore from '@stores/localeStore';
import {regionGuesthouseApi} from './api';

const regionsByLanguage = new Map();
let requestVersion = 0;

export const useGuesthouseRegionStore = create((set, get) => ({
  region: 'ALL',
  regions: [
    {
      code: 'ALL',
      get displayName() {
        return i18n.t('common.all');
      },
      mapBounds: null,
    },
  ],
  requestedLanguage: null,
  loading: false,
  setRegion: region => set({region}),
  loadRegions: async () => {
    const {language} = useLocaleStore.getState();
    const cached = regionsByLanguage.get(language);
    if (cached) {
      requestVersion += 1;
      set({regions: cached, requestedLanguage: language, loading: false});
      return;
    }
    if (get().loading && get().requestedLanguage === language) {
      return;
    }
    const version = ++requestVersion;
    set({loading: true, requestedLanguage: language});
    try {
      const {data} = await regionGuesthouseApi.getServiceRegions();
      if (!Array.isArray(data) || !data.some(item => item.code === 'ALL')) {
        throw new Error('서비스 지역 응답 형식 오류');
      }
      if (version === requestVersion && useLocaleStore.getState().language === language) {
        regionsByLanguage.set(language, data);
        set({regions: data});
      }
    } catch (error) {
      console.warn('서비스 지역 조회 실패', error);
    } finally {
      if (version === requestVersion) {
        set({loading: false});
      }
    }
  },
}));

useLocaleStore.subscribe((state, previous) => {
  if (
    state.language !== previous.language &&
    useGuesthouseRegionStore.getState().requestedLanguage !== null
  ) {
    useGuesthouseRegionStore.getState().loadRegions();
  }
});
