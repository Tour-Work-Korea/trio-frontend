import React, {useEffect} from 'react';
import {InteractionManager} from 'react-native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {NavigationContainer} from '@react-navigation/native';
import {navigationRef} from '@utils/navigationService';
import useAmenityStore from '@stores/amenityStore';
import useUserStore from '@stores/userStore';
import {takePendingInvitation} from '../features/companion/invitationLink';
import {takePendingPartyChatInvitation} from '../features/partyChat/invitationLink';
import {PartyChatInvitation} from '../features/partyChat/screens';

import UndefinedStack from './undefinedStack';
import BottomTabs from '@screens/(Common)/BottomTabs';

import {
  EmployDetail,
  ApplicantInfo,
  ApplicantForm,
  ResumeDetail,
  AgreeDetail,
  ApplySuccess,
  MeetDetail,
  MeetReservation,
  MeetPaymentSuccess,
  GuesthouseDetail,
  GuesthouseMap,
  RoomDetail,
  GuesthouseReservationEntry,
  GuesthouseReservation,
  CouponSelectScreen,
  GuesthousePayment,
  GuesthousePaymentSuccess,
  RecentGuesthouseList,
  Login,
  SocialLogin,
  RegisterIntro,
  RegisterAgree,
  SocialOriginSelect,
  ForeignRegisterProfile,
  ForeignSignupComplete,
  PhoneCertificate,
  EmailCertificate,
  UserRegisterProfile,
  Result,
  UserGuesthouseReviewForm,
  MyLikeRecruitList,
  MyApplicantList,
  MyResumeList,
  MyCouponList,
  MyCouponRegister,
  MyPoint,
  MyCommunityPostList,
  MyCommunityCommentList,
  UserEditProfile,
  UserEditInfo,
  Setting,
  Terms,
  OpenSourceLicenses,
  Language,
  ProfileUpdate,
  UserReservationCheck,
  UserFavoriteGuesthouse,
  UserGuesthouseReview,
  UserMeetReservationCheck,
  UserFavoriteMeet,
  MeetPayment,
  FindPassword,
  VerifyPhone,
  FindIntro,
  GuesthousePost,
  GuesthousePaymentReceipt,
  GuesthouseCancelledReceipt,
  GuesthouseCancelConfirm,
  GuesthouseCancelSuccess,
  GuesthouseCheckInGuide,
  UserMeetReservationCancelled,
  MeetPaymentReceipt,
  MeetCancelledReceipt,
  MeetCancelConfirm,
  MeetCancelSuccess,
  NotificationCenter,
  PartyChat,
  PartyChatInvitations,
  NotificationSettings,
  CommunityDetail,
  CommunityWrite,
  CommunityPlaceSearch,
  CommunityLocationMap,
  CommunityStaffDetail,
  EmployIntro,
  EmploySearchList,
  EmployMap,
} from '@screens';

import {
  CompanionDetail,
  CompanionWrite,
  MyCompanions,
  CompanionManage,
  CompanionInvitation,
  CompanionChatAccess,
} from '../features/companion/screens';
import {
  CompanionInbox,
  CompanionChat,
  CompanionChatInfo,
  CompanionChatNotice,
  CompanionChatSearch,
  CompanionChatPlace,
  CompanionChatShared,
  CompanionChatReport,
} from '../features/companion/chatScreens';

const Stack = createNativeStackNavigator();

function MainTabsWithInvitation(props) {
  const accessToken = useUserStore(state => state.accessToken);
  const {navigation} = props;
  useEffect(() => {
    if (accessToken) {
      const partyInvitation = takePendingPartyChatInvitation();
      if (partyInvitation?.token) {
        navigation.navigate('PartyChatInvitation', partyInvitation);
        return;
      }
      const invitation = takePendingInvitation();
      if (invitation?.token) {
        navigation.navigate('CompanionInvitation', invitation);
      }
    }
  }, [accessToken, navigation]);
  return <BottomTabs {...props} />;
}

const RootNavigation = ({onReady} = {}) => {
  const fetchAmenities = useAmenityStore(state => state.fetchAmenities);

  useEffect(() => {
    const handle = InteractionManager.runAfterInteractions(() => {
      fetchAmenities();
    });

    return () => {
      handle.cancel?.();
    };
  }, [fetchAmenities]);

  return (
    <NavigationContainer ref={navigationRef} onReady={onReady}>
      <Stack.Navigator screenOptions={{headerShown: false}}>
        <Stack.Screen name="MainTabs" component={MainTabsWithInvitation} />
        <Stack.Screen name="Login" component={Login} />
        <Stack.Screen name="SocialLogin" component={SocialLogin} />
        <Stack.Screen name="undefined" component={UndefinedStack} />
        <Stack.Screen name="Setting" component={Setting} />
        <Stack.Screen name="Terms" component={Terms} />
        <Stack.Screen
          name="OpenSourceLicenses"
          component={OpenSourceLicenses}
        />
        <Stack.Screen name="Language" component={Language} />

        <Stack.Screen name="RoomDetail" component={RoomDetail} />
        <Stack.Screen name="GuesthouseDetail" component={GuesthouseDetail} />
        <Stack.Screen name="GuesthouseLocationMap" component={GuesthouseMap} />
        <Stack.Screen
          name="GuesthouseReservationEntry"
          component={GuesthouseReservationEntry}
        />
        <Stack.Screen
          name="GuesthouseReservation"
          component={GuesthouseReservation}
        />
        <Stack.Screen
          name="RecentGuesthouseList"
          component={RecentGuesthouseList}
        />
        <Stack.Screen name="CouponSelect" component={CouponSelectScreen} />
        <Stack.Screen name="GuesthousePayment" component={GuesthousePayment} />
        <Stack.Screen
          name="GuesthousePaymentSuccess"
          component={GuesthousePaymentSuccess}
        />
        <Stack.Screen
          name="GuesthousePaymentReceipt"
          component={GuesthousePaymentReceipt}
        />
        <Stack.Screen
          name="GuesthouseCancelledReceipt"
          component={GuesthouseCancelledReceipt}
        />
        <Stack.Screen
          name="GuesthouseCancelConfirm"
          component={GuesthouseCancelConfirm}
        />
        <Stack.Screen
          name="GuesthouseCancelSuccess"
          component={GuesthouseCancelSuccess}
        />
        <Stack.Screen
          name="GuesthouseCheckInGuide"
          component={GuesthouseCheckInGuide}
        />

        <Stack.Screen name="EmployDetail" component={EmployDetail} />
        <Stack.Screen name="EmployIntro" component={EmployIntro} />
        <Stack.Screen name="EmploySearchList" component={EmploySearchList} />
        <Stack.Screen name="EmployMap" component={EmployMap} />
        <Stack.Screen name="ApplicantInfo" component={ApplicantInfo} />
        <Stack.Screen name="ApplicantForm" component={ApplicantForm} />
        <Stack.Screen name="ResumeDetail" component={ResumeDetail} />
        <Stack.Screen name="ApplySuccess" component={ApplySuccess} />
        <Stack.Screen name="AgreeDetail" component={AgreeDetail} />
        <Stack.Screen name="ProfileUpdate" component={ProfileUpdate} />

        <Stack.Screen name="RegisterIntro" component={RegisterIntro} />
        <Stack.Screen name="RegisterAgree" component={RegisterAgree} />
        <Stack.Screen
          name="SocialOriginSelect"
          component={SocialOriginSelect}
        />
        <Stack.Screen
          name="ForeignRegisterProfile"
          component={ForeignRegisterProfile}
        />
        <Stack.Screen
          name="ForeignSignupComplete"
          component={ForeignSignupComplete}
        />
        <Stack.Screen name="PhoneCertificate" component={PhoneCertificate} />
        <Stack.Screen name="EmailCertificate" component={EmailCertificate} />
        <Stack.Screen
          name="UserRegisterProfile"
          component={UserRegisterProfile}
        />
        <Stack.Screen name="Result" component={Result} />
        <Stack.Screen name="FindIntro" component={FindIntro} />
        <Stack.Screen name="VerifyPhone" component={VerifyPhone} />
        <Stack.Screen name="FindPassword" component={FindPassword} />

        <Stack.Screen name="UserEditProfile" component={UserEditProfile} />
        <Stack.Screen
          name="NotificationCenter"
          component={NotificationCenter}
        />
        <Stack.Screen name="PartyChat" component={PartyChat} />
        <Stack.Screen name="PartyChatInvitation" component={PartyChatInvitation} />
        <Stack.Screen name="PartyChatInvitations" component={PartyChatInvitations} />
        <Stack.Screen
          name="NotificationSettings"
          component={NotificationSettings}
        />
        <Stack.Screen name="UserEditInfo" component={UserEditInfo} />
        <Stack.Screen
          name="UserReservationCheck"
          component={UserReservationCheck}
        />
        <Stack.Screen
          name="UserFavoriteGuesthouse"
          component={UserFavoriteGuesthouse}
        />
        <Stack.Screen
          name="UserGuesthouseReview"
          component={UserGuesthouseReview}
        />
        <Stack.Screen
          name="UserGuesthouseReviewForm"
          component={UserGuesthouseReviewForm}
        />
        <Stack.Screen
          name="UserPartyReviewForm"
          component={UserGuesthouseReviewForm}
        />
        <Stack.Screen name="MyCouponList" component={MyCouponList} />
        <Stack.Screen name="MyCouponRegister" component={MyCouponRegister} />
        <Stack.Screen name="MyPoint" component={MyPoint} />
        <Stack.Screen
          name="MyCommunityPostList"
          component={MyCommunityPostList}
        />
        <Stack.Screen
          name="MyCommunityCommentList"
          component={MyCommunityCommentList}
        />
        <Stack.Screen name="MyLikeRecruitList" component={MyLikeRecruitList} />
        <Stack.Screen name="MyApplicantList" component={MyApplicantList} />
        <Stack.Screen name="MyResumeList" component={MyResumeList} />
        <Stack.Screen name="UserFavoriteMeet" component={UserFavoriteMeet} />
        <Stack.Screen
          name="UserMeetReservationCheck"
          component={UserMeetReservationCheck}
        />
        <Stack.Screen
          name="UserMeetReservationCancelled"
          component={UserMeetReservationCancelled}
        />
        <Stack.Screen
          name="MeetPaymentReceipt"
          component={MeetPaymentReceipt}
        />
        <Stack.Screen
          name="MeetCancelledReceipt"
          component={MeetCancelledReceipt}
        />
        <Stack.Screen name="MeetCancelConfirm" component={MeetCancelConfirm} />
        <Stack.Screen name="MeetCancelSuccess" component={MeetCancelSuccess} />

        <Stack.Screen name="MeetDetail" component={MeetDetail} />
        <Stack.Screen name="MeetReservation" component={MeetReservation} />
        <Stack.Screen
          name="MeetPaymentSuccess"
          component={MeetPaymentSuccess}
        />
        <Stack.Screen name="MeetPayment" component={MeetPayment} />

        <Stack.Screen name="GuesthousePost" component={GuesthousePost} />
        <Stack.Screen name="CompanionDetail" component={CompanionDetail} />
        <Stack.Screen name="CompanionWrite" component={CompanionWrite} />
        <Stack.Screen name="MyCompanions" component={MyCompanions} />
        <Stack.Screen name="CompanionManage" component={CompanionManage} />
        <Stack.Screen
          name="CompanionInvitation"
          component={CompanionInvitation}
        />
        <Stack.Screen
          name="CompanionChatAccess"
          component={CompanionChatAccess}
        />
        <Stack.Screen name="CompanionInbox" component={CompanionInbox} />
        <Stack.Screen name="CompanionChat" component={CompanionChat} />
        <Stack.Screen name="CompanionChatInfo" component={CompanionChatInfo} />
        <Stack.Screen
          name="CompanionChatNotice"
          component={CompanionChatNotice}
        />
        <Stack.Screen
          name="CompanionChatSearch"
          component={CompanionChatSearch}
        />
        <Stack.Screen
          name="CompanionChatPlace"
          component={CompanionChatPlace}
        />
        <Stack.Screen
          name="CompanionChatShared"
          component={CompanionChatShared}
        />
        <Stack.Screen
          name="CompanionChatReport"
          component={CompanionChatReport}
        />
        <Stack.Screen name="CommunityDetail" component={CommunityDetail} />
        <Stack.Screen name="CommunityWrite" component={CommunityWrite} />
        <Stack.Screen
          name="CommunityPlaceSearch"
          component={CommunityPlaceSearch}
        />
        <Stack.Screen
          name="CommunityLocationMap"
          component={CommunityLocationMap}
        />
        <Stack.Screen
          name="CommunityStaffDetail"
          component={CommunityStaffDetail}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default RootNavigation;
