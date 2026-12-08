import {Platform, StyleSheet} from 'react-native';
import {COLORS} from '@constants/colors';
import {FONTS} from '@constants/fonts';

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: COLORS.grayscale_0,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.grayscale_0,
  },
  // 헤더
  header: {
    height: 280,
    backgroundColor: COLORS.grayscale_100,
  },
  // 메인 이미지
  thumbnail: {
    width: '100%',
    height: '100%',
  },
  headerContainer: {
    position: 'absolute',
    top: 18,
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 14,
    width: '100%',
  },
  backButton: {
    position: 'absolute',
    left: 12,
    top: 0,
    backgroundColor: COLORS.modal_background,
    alignItems: 'center',
    justifyContent: 'center',
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  shareButton: {
    backgroundColor: COLORS.modal_background,
    position: 'absolute',
    right: 12,
    top: 0,
    alignItems: 'center',
    justifyContent: 'center',
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  heroTagRow: {
    position: 'absolute',
    flexDirection: 'row',
    left: 20,
    top: 40,
    gap: 4,
  },
  heroTagChip: {
    backgroundColor: COLORS.grayscale_100,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 100,
  },
  heroTagText: {
    color: COLORS.primary_blue,
  },

  // 본문
  contentContainer: {
    paddingHorizontal: 0,
    backgroundColor: COLORS.grayscale_100,
  },
  // 제목
  summaryCard: {
    marginHorizontal: 16,
    marginTop: -32,
    paddingVertical: 18,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: COLORS.grayscale_0,
    alignItems: 'center',
  },
  guesthousePressArea: {
    alignItems: 'center',
    width: '100%',
    marginTop: -18,
    paddingTop: 18,
  },
  summaryAvatar: {
    position: 'absolute',
    top: -24,
    borderWidth: 2,
    borderColor: COLORS.grayscale_0,
  },
  summaryGuesthouseName: {
    marginTop: 2,
    marginBottom: 8,
    color: COLORS.grayscale_500,
    textAlign: 'center',
  },
  titleText: {
    color: COLORS.grayscale_900,
    textAlign: 'center',
  },
  shareHeartContainer: {
    flexDirection: 'row',
  },
  scheduleBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    gap: 8,
  },
  scheduleText: {
    color: COLORS.grayscale_700,
  },
  partyDateSection: {
    marginTop: 12,
    paddingVertical: 16,
    backgroundColor: COLORS.grayscale_0,
  },
  partyDateHeader: {
    paddingHorizontal: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  partyDateTitle: {
    color: COLORS.grayscale_900,
  },
  partyDateGuide: {
    color: COLORS.primary_orange,
    flexShrink: 1,
    textAlign: 'right',
  },
  partyDateList: {
    paddingHorizontal: 16,
    paddingBottom: 2,
    gap: 10,
  },
  partyDateCard: {
    width: 138,
    minHeight: 78,
    paddingHorizontal: 10,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: COLORS.grayscale_300,
    borderRadius: 14,
    backgroundColor: COLORS.grayscale_0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  partyDateCardSelected: {
    borderWidth: 2,
    borderColor: COLORS.primary_orange,
    paddingHorizontal: 9,
    paddingVertical: 13,
  },
  partyDateCardDisabled: {
    borderColor: COLORS.grayscale_200,
    backgroundColor: COLORS.grayscale_100,
  },
  partyDateCardDate: {
    color: COLORS.grayscale_800,
  },
  partyDateCardStatus: {
    color: COLORS.primary_orange,
  },
  partyDateCardTextDisabled: {
    color: COLORS.grayscale_400,
  },
  unknownStatusNotice: {
    marginTop: 12,
    paddingHorizontal: 20,
    color: COLORS.semantic_red,
    textAlign: 'center',
  },
  noRecruitNotice: {
    marginTop: 12,
    paddingHorizontal: 20,
    color: COLORS.grayscale_500,
    textAlign: 'center',
  },
  // 설명
  descriptionContainer: {
    backgroundColor: COLORS.grayscale_0,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginHorizontal: 16,
    // marginTop: 12,
    marginBottom: 4,
  },
  description: {
    color: COLORS.grayscale_700,
  },

  // 하단탭
  tabContainer: {
    ...Platform.select({
      web: {
        // A horizontal ScrollView grows by default, creating a tall empty tab bar.
        flexGrow: 0,
        flexShrink: 0,
      },
    }),
    marginTop: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.grayscale_200,
    backgroundColor: COLORS.grayscale_0,
    paddingTop: 20,
  },
  tabContainerContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tabContainerAdvance: {
    marginTop: 4,
  },
  tabButton: {
    paddingBottom: 10,
    flexGrow: 0,
    flexShrink: 0,
    alignItems: 'center',
  },
  tabButtonActive: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.primary_blue,
    paddingBottom: 9,
  },
  tabText: {
    color: COLORS.grayscale_800,
    textAlign: 'center',
  },
  tabTextActive: {
    color: COLORS.primary_blue,
  },
  tabPager: {
    flex: 1,
    ...Platform.select({
      web: {
        touchAction: 'pan-y',
      },
    }),
  },
  tabPagerContent: {
    ...Platform.select({
      web: {
        touchAction: 'pan-y',
      },
    }),
  },
  tabPage: {
    flexShrink: 0,
  },

  tabContent: {
    gap: 12,
    paddingHorizontal: 20,
    backgroundColor: COLORS.grayscale_0,
    flex: 1,
    paddingTop: 12,
    paddingBottom: 180,
  },
  // 상세 안내
  partyInfoSummary: {
    gap: 8,
    marginBottom: 18,
  },
  partyInfoSummaryTitle: {
    color: COLORS.grayscale_900,
  },
  partyInfoSummarySubTitle: {
    color: COLORS.grayscale_600,
    marginBottom: 8,
  },
  partyInfoSummaryList: {
    gap: 10,
  },
  partyInfoSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  partyInfoSummaryText: {
    color: COLORS.grayscale_600,
  },
  priceOptionsRow: {
    alignItems: 'flex-start',
  },
  priceOptionsList: {
    flex: 1,
    minWidth: 0,
    gap: 6,
  },
  priceOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  priceOptionName: {
    flex: 1,
  },
  partyInfoPhoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 4,
  },
  partyInfoPhoneLabel: {
    color: COLORS.grayscale_600,
  },
  partyInfoPhoneNumber: {
    color: COLORS.grayscale_800,
    textDecorationLine: 'underline',
  },
  infoTextContainer: {
    borderRadius: 8,
    marginBottom: 20,
  },
  infoMainTitleText: {
  },
  infoText: {
    lineHeight: 22,
  },
  meetingPlaceLink: {
    color: COLORS.primary_blue,
    textDecorationLine: 'underline',
  },
  // 상세 안내 밑부분
  detailInfoContainer: {
    backgroundColor: COLORS.grayscale_100,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 8,
    overflow: 'hidden',
  },
  infoTitleText: {
    marginBottom: 8,
  },
  tagChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  tagChip: {
    backgroundColor: COLORS.secondary_blue,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  tagChipText: {
    color: COLORS.primary_blue,
  },
  detailContentText: {
    color: COLORS.grayscale_800,
    lineHeight: 20,
  },
  ruleList: {
    gap: 14,
  },
  ruleItem: {
    gap: 4,
  },
  ruleTitle: {
    color: COLORS.primary_blue,
    lineHeight: 20,
  },
  ruleContent: {
    color: COLORS.grayscale_900,
    lineHeight: 20,
  },
  detailInfoText: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    overflow: 'hidden',
  },
  tagWrapper: {
    flex: 1,
    flexBasis: 0,
    flexShrink: 1,
    minWidth: 0,
    overflow: 'hidden',
  },
  tagText: {
    color: COLORS.primary_blue,
    flexShrink: 1,
    width: '100%',
  },
  detailInfoBtn: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 4,
    width: 112,
    flexShrink: 0,
    minWidth: 0,
  },
  detailInfoBtnText: {
    color: COLORS.grayscale_400,
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
  },
  locationMapContainer: {
    height: 180,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: COLORS.grayscale_100,
  },
  locationMap: {
    flex: 1,
  },
  guesthouseLinkCard: {
    gap: 6,
    paddingTop: 2,
  },
  guesthouseLinkTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 0,
  },
  guesthouseLinkTitleBox: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    overflow: 'hidden',
  },
  guesthouseLinkTitle: {
    ...FONTS.fs_16_semibold,
    color: COLORS.grayscale_900,
  },
  guesthouseLinkAddress: {
    ...FONTS.fs_14_regular,
    color: COLORS.grayscale_500,
  },
  guesthouseLinkActionButton: {
    width: 112,
    flexShrink: 0,
    marginLeft: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 2,
  },
  guesthouseLinkAction: {
    ...FONTS.fs_14_medium,
    color: COLORS.primary_blue,
    textAlign: 'right',
  },
  markerContainer: {
    alignItems: 'center',
  },
  homeMarker: {
    width: 44,
    height: 44,
    borderRadius: 100,
    backgroundColor: COLORS.primary_orange,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: COLORS.grayscale_0,
  },
  markerTail: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.primary_orange,
    marginTop: 4,
  },

  // 콘텐츠 소개
  eventItem: {
    backgroundColor: COLORS.grayscale_100,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    flexDirection: 'row',
  },
  eventDesc: {},
  eventBlock: {
    marginBottom: 20,
  },
  eventImageRow: {
    paddingBottom: 10,
    alignItems: 'center',
    gap: 8,
  },
  eventImageBlog: {
    borderRadius: 8,
    backgroundColor: COLORS.grayscale_100,
  },
  eventTitle: {
    marginTop: 4,
  },
  eventBody: {
    marginTop: 6,
    lineHeight: 24,
    color: COLORS.grayscale_700,
  },


  // 콘텐츠 사진
  mainImageContainer: {
    width: 280,
    height: 280,
    borderRadius: 20,
    resizeMode: 'cover',
    alignSelf: 'center',
  },
  imageScroll: {
    alignSelf: 'center',
  },
  image: {
    width: 60,
    height: 60,
    borderRadius: 4,
    marginRight: 4,
  },
  selectedImage: {
    borderWidth: 2,
    borderColor: COLORS.primary_orange,
  },

  // 사장님 계정
  profileBox: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    marginBottom: 16,
  },
  profileImage: {
    width: 36,
    height: 36,
    borderRadius: 100,
    backgroundColor: COLORS.grayscale_200,
  },
  profileAddr: {
    color: COLORS.grayscale_500,
  },
  profileTextBox: {
    gap: 4,
  },

  fixedNotice: {
    position: 'absolute',
    left: 9,
    right: 9,
    bottom: 80,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: COLORS.secondary_red,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fixedNoticeText: {
    flex: 1,
    color: COLORS.grayscale_700,
  },

  // 하단 고정영역
  fixedBottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 24,
    paddingTop: 10,
    paddingBottom: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    backgroundColor: COLORS.grayscale_0,
  },
  bottomLikeButton: {
    width: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomButton: {
    flex: 1,
    backgroundColor: COLORS.primary_orange,
    minHeight: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomButtonDisabled: {
    backgroundColor: COLORS.grayscale_300,
  },

  // 탭 내용 비었을 때
  emptyContainer: {
    paddingTop: 40,
    paddingBottom: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },

  emptyIcon: {
    width: 64,
    height: 64,
    marginBottom: 16,
    resizeMode: 'contain',
  },

  emptyText: {
    textAlign: 'center',
    color: COLORS.grayscale_600,
    lineHeight: 20,
    marginBottom: 8,
  },

  emptySubText: {
    textAlign: 'center',
    color: COLORS.grayscale_800,
    lineHeight: 20,
  },

});

export default styles;
