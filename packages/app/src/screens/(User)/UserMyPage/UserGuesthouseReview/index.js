import {useTranslation} from 'react-i18next';
import React, {useEffect, useState} from 'react';
import {View, Text, TouchableOpacity} from 'react-native';
import {useRoute} from '@react-navigation/native';

import Header from '@components/Header';
import styles from './UserGuesthouseReview.styles';
import {FONTS} from '@constants/fonts';

import UserGuesthouseReviewWrite from './UserGuesthouseReviewWrite';
import UserGuesthouseReviewList from './UserGuesthouseReviewList';
import UserPartyReviewWrite from './UserPartyReviewWrite';
import UserPartyReviewList from './UserPartyReviewList';

const REVIEW_TYPES = [
  {key: 'guesthouse', labelKey: 'common.guesthouse'},
  {key: 'party', labelKey: 'common.activity'},
];

const TABS = [
  {key: 'write', labelKey: 'guesthouse.writeAReview_324296'},
  {key: 'written', labelKey: 'guesthouse.writtenReview'},
];

const UserGuesthouseReview = () => {
  const {t} = useTranslation();
  const route = useRoute();
  const requestedReviewType = route.params?.reviewType;
  const requestedActiveTab = route.params?.activeTab;
  const targetReviewId = route.params?.reviewId;
  const [reviewType, setReviewType] = useState(
    requestedReviewType === 'party' ? 'party' : 'guesthouse',
  );
  const [activeTab, setActiveTab] = useState(
    requestedActiveTab === 'written' ? 'written' : 'write',
  );

  useEffect(() => {
    if (requestedReviewType === 'guesthouse' || requestedReviewType === 'party') {
      setReviewType(requestedReviewType);
    }
    if (requestedActiveTab === 'write' || requestedActiveTab === 'written') {
      setActiveTab(requestedActiveTab);
    }
  }, [requestedActiveTab, requestedReviewType, targetReviewId]);

  const renderTabContent = () => {
    if (activeTab === 'write') {
      return reviewType === 'guesthouse' ? (
        <UserGuesthouseReviewWrite />
      ) : (
        <UserPartyReviewWrite />
      );
    } else if (activeTab === 'written') {
      return reviewType === 'guesthouse' ? (
        <UserGuesthouseReviewList targetReviewId={targetReviewId} />
      ) : (
        <UserPartyReviewList targetReviewId={targetReviewId} />
      );
    }
  };

  return (
    <View style={styles.container}>
      <Header title={t('common.myReview')} />

      <View style={styles.reviewTypeContainer}>
        {REVIEW_TYPES.map(type => (
          <TouchableOpacity
            key={type.key}
            activeOpacity={1}
            style={[
              styles.reviewTypeButton,
              reviewType === type.key && styles.activeReviewTypeButton,
            ]}
            onPress={() => setReviewType(type.key)}>
            <Text
              style={[
                FONTS.fs_14_medium,
                styles.reviewTypeText,
                reviewType === type.key && styles.activeReviewTypeText,
              ]}>
              {t(type.labelKey)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* 탭 버튼 */}
      <View style={styles.tabContainer}>
        {TABS.map(tab => (
          <TouchableOpacity
            key={tab.key}
            style={styles.tabButton}
            onPress={() => setActiveTab(tab.key)}>
            <Text
              style={[
                styles.tabText,
                FONTS.fs_14_regular,
                activeTab === tab.key && styles.activeTabText,
                activeTab === tab.key && FONTS.fs_14_semibold,
              ]}>
              {t(tab.labelKey)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* 탭 내용 */}
      <View style={styles.tabContentContainer}>{renderTabContent()}</View>
    </View>
  );
};

export default UserGuesthouseReview;
