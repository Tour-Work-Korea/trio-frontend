import React, {useCallback, useState} from 'react';
import {useFocusEffect} from '@react-navigation/native';
import adminApi from '@utils/api/adminApi';
import Banner, {getBannerImageUrl} from '../../Home/HomeMain/Banner';
import BannerSkeleton from '../../Home/HomeMain/LoadingSkeleton';
import styles from '../../Home/HomeMain/Home.styles';

export default function PartyBanners() {
  const [banners, setBanners] = useState(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const load = async () => {
        try {
          const {data} = await adminApi.getMeetAdminBanners();
          if (active) {
            setBanners(Array.isArray(data) ? data.filter(getBannerImageUrl) : []);
          }
        } catch (error) {
          if (!active) return;
          console.warn('콘텐츠 배너 조회 실패', error);
          setBanners(current => current ?? []);
        }
      };
      load();
      return () => {
        active = false;
      };
    }, []),
  );

  if (!banners) return <BannerSkeleton layout={styles} section="banner" />;
  return banners.length ? <Banner banners={banners} isPartyBanner /> : null;
}
