import { StyleSheet } from 'react-native';
import { COLORS } from '@constants/colors';

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  body: {
    backgroundColor: COLORS.grayscale_0,
    borderRadius: 10,
    paddingHorizontal: 16,
    marginHorizontal: 12,
    paddingVertical: 24,
    marginTop: 12,
    marginBottom: 40,
  },

  // 콘텐츠 제목, 사진
  card: {
    alignItems: 'center',
  },
  title: {
    marginBottom: 12,
    color: COLORS.grayscale_900,
  },
  image: {
    width: 180,
    height: 180,
    borderRadius: 10,
    marginBottom: 24,
  },

  divide: {
    height: 1,
    backgroundColor: COLORS.grayscale_200,
    marginBottom: 24,
  },
  chatEntry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginBottom: 20,
    borderRadius: 12,
    backgroundColor: COLORS.secondary_orange,
  },
  chatEntryIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.grayscale_0,
  },
  chatEntryLabel: {
    flex: 1,
    minWidth: 0,
    color: COLORS.grayscale_900,
  },

  // 콘텐츠 정보
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  label: {
    color: COLORS.grayscale_800,
  },
  value: {
    color: COLORS.grayscale_800,
  },
  copyableLocation: {
    textDecorationLine: 'underline',
  },
  copyablePhone: {
    textDecorationLine: 'underline',
  },

  // 안내박스
  noticeBox: {
    backgroundColor: COLORS.grayscale_100,
    borderRadius: 10,
    padding: 16,
    marginBottom: 20,
    marginTop: 12,
    gap: 10,
  },
  noticeTitle: {
    color: COLORS.grayscale_900,
  },
  noticeItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  noticeBullet: {
    width: 5,
    height: 5,
    borderRadius: 999,
    backgroundColor: COLORS.primary_orange,
    marginTop: 9,
  },
  noticeText: {
    lineHeight: 22,
    color: COLORS.grayscale_700,
    flex: 1,
  },
  requestBox: {
    borderWidth: 1,
    borderColor: COLORS.grayscale_200,
    borderRadius: 20,
    padding: 12,
    marginBottom: 20,
  },
  requestTitle: {
    color: COLORS.grayscale_700,
    marginBottom: 8,
  },
  requestText: {
    color: COLORS.grayscale_900,
    lineHeight: 20,
  },

  // 결제정보
  paymentBox: {
    marginBottom: 12,
  },
  sectionTitle: {
    marginBottom: 4,
    color: COLORS.grayscale_700,
  },
  subText: {
    color: COLORS.grayscale_400,
    marginBottom: 24,
  },
  priceInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  priceLabel: {
    color: COLORS.grayscale_500,
  },
  priceValue: {
    color: COLORS.grayscale_500,
  },
  priceValueInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  priceValueStrike: {
    color: COLORS.grayscale_400,
    textDecorationLine: 'line-through',
  },

  // 경고 문구
  warningText: {
    marginTop: 12,
    color: COLORS.semantic_red,
    lineHeight: 18,
    marginBottom: 8,
  },
});

export default styles;
