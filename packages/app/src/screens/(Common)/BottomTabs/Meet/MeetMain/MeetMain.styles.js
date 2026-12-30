import {StyleSheet} from 'react-native';
import {COLORS} from '@constants/colors';

const REGION_CHIP_SCALE = 0.94;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.grayscale_0,
  },
  body: {
    flex: 1,
    backgroundColor: COLORS.grayscale_0,
  },
  contentInset: {
    paddingHorizontal: 16,
  },
  listContent: {
    paddingBottom: 28,
  },

  // 검색
  topContent: {
    backgroundColor: COLORS.grayscale_0,
    paddingTop: 20,
    paddingBottom: 4,
    paddingHorizontal: 16,
  },
  regionBar: {
    backgroundColor: COLORS.grayscale_0,
    paddingTop: 4,
    paddingHorizontal: 16,
    overflow: 'hidden',
  },
  pinnedRegionBar: {
    paddingTop: 12,
  },
  compactRegionChips: {
    width: `${100 / REGION_CHIP_SCALE}%`,
    marginBottom: -6,
    transformOrigin: 'left top',
    transform: [{scale: REGION_CHIP_SCALE}],
  },
  contentTitle: {
    color: COLORS.grayscale_800,
    marginBottom: 8,
  },
  contentSubTitle: {
    color: COLORS.grayscale_500,
    marginBottom: 16,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.primary_orange,
    borderRadius: 20,
    paddingHorizontal: 8,
    paddingVertical: 10,
    gap: 8,
    backgroundColor: COLORS.grayscale_0,
  },
  searchPlaceholder: {
    color: COLORS.grayscale_600,
  },

  filterHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    paddingHorizontal: 16,
    gap: 4,
  },
  stickyFilters: {
    backgroundColor: COLORS.grayscale_0,
  },
  eventSection: {
    paddingTop: 8,
  },
  eventList: {
    gap: 16,
  },
  eventGroup: {
    gap: 8,
  },
  eventCard: {
    width: '100%',
    minHeight: 0,
    padding: 10,
    gap: 12,
  },
  eventThumb: {
    width: '100%',
    height: 168,
    borderRadius: 10,
    backgroundColor: COLORS.grayscale_200,
  },
  dateEventCard: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  dateEventPhoto: {
    width: '47%',
    maxWidth: 208,
    aspectRatio: 2 / 3,
    alignSelf: 'flex-start',
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: COLORS.grayscale_200,
  },
  dateEventImage: StyleSheet.absoluteFillObject,
  dateEventInfo: {
    flex: 1,
    justifyContent: 'space-between',
    gap: 4,
  },
  dateEventMetaGroup: {
    flexDirection: 'column',
  },
  sectionTitle: {
    color: COLORS.grayscale_900,
    marginBottom: 4,
  },
  sectionDescription: {
    color: COLORS.grayscale_500,
    marginBottom: 16,
  },
  eventHost: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dailySectionHeader: {
    paddingTop: 24,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: COLORS.grayscale_100,
  },
  filterText: {
    marginLeft: 4,
    color: COLORS.grayscale_800,
  },
  filterTextActive: {
    color: COLORS.primary_orange,
  },
  quickTagScroll: {
    paddingHorizontal: 8,
    gap: 5,
  },
  quickTagChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 100,
    backgroundColor: COLORS.grayscale_100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickTagText: {
    fontSize: 13,
    color: COLORS.grayscale_900,
  },
  quickTagChipActive: {
    backgroundColor: COLORS.grayscale_0,
    borderWidth: 1,
    borderColor: COLORS.primary_orange,
  },

  // 게하 카드
  guesthouseSection: {
    paddingTop: 10,
    paddingBottom: 28,
  },
  guesthouseTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  guesthouseName: {
    color: COLORS.grayscale_900,
    flex: 1,
    marginRight: 10,
  },
  moveGuesthouseButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  moveGuesthouseText: {
    color: COLORS.primary_blue,
  },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  countChip: {
    borderRadius: 20,
    paddingHorizontal: 10,
    height: 26,
    backgroundColor: COLORS.grayscale_200,
    alignItems: 'center',
    justifyContent: 'center',
  },
  partyCountChip: {
    backgroundColor: COLORS.primary_orange,
  },
  partyCountText: {
    color: COLORS.grayscale_0,
  },
  eventCountText: {
    color: COLORS.grayscale_700,
  },
  partyList: {
    flexDirection: 'row',
    gap: 12,
    paddingRight: 16,
  },

  // 파티 카드
  partyCard: {
    width: 224,
    minHeight: 264,
    borderWidth: 1,
    borderColor: COLORS.grayscale_200,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: COLORS.grayscale_0,
  },
  partyThumb: {
    width: '100%',
    height: 144,
    backgroundColor: COLORS.grayscale_200,
  },
  partyFavoriteButton: {
    flexShrink: 0,
  },
  partyInfo: {
    flex: 1,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 4,
  },
  partyDetailsButton: {
    alignSelf: 'flex-end',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 'auto',
    minHeight: 44,
  },
  groupedPartyPriceRow: {
    alignSelf: 'flex-end',
    justifyContent: 'center',
    marginTop: 'auto',
    minHeight: 40,
  },
  partyTitleColor: {
    color: COLORS.grayscale_900,
  },
  eventPartyInfo: {
    flex: 0,
    minWidth: 0,
    padding: 0,
    paddingHorizontal: 0,
    paddingTop: 0,
    paddingBottom: 0,
  },
  eventFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    columnGap: 8,
  },
  eventDetailsButton: {
    marginTop: 0,
    marginLeft: 'auto',
  },
  eventPartyTitle: {
    color: COLORS.grayscale_900,
  },
  eventMetaGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 12,
    rowGap: 4,
  },
  eventMetaRow: {
    flexDirection: 'row',
    gap: 4,
    alignItems: 'center',
  },
  eventMetaText: {
    color: COLORS.grayscale_500,
    flexShrink: 1,
  },
  partyTopInfo: {
    gap: 6,
  },
  partyTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    minHeight: 38,
  },
  partyTitle: {
    flex: 1,
    color: COLORS.grayscale_900,
  },
  partyPeopleRow: {
    flexDirection: 'row',
    gap: 4,
    alignItems: 'center',
  },
  partyMetaRow: {
    flexDirection: 'row',
    gap: 4,
    alignItems: 'center',
  },
  partyMetaText: {
    color: COLORS.grayscale_500,
    flexShrink: 1,
  },
  partyPeople: {
    color: COLORS.grayscale_500,
  },
  partyTime: {
    color: COLORS.primary_orange,
    textAlign: 'right',
    alignSelf: 'flex-end',
    marginTop: 'auto',
  },
  eventPrice: {
    color: COLORS.grayscale_900,
  },

  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 56,
  },
  emptyText: {
    color: COLORS.grayscale_500,
  },
});

export default styles;
