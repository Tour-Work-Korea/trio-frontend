import {isUserNotification} from '@utils/notifications';
import {isChatMessageNotification} from '../../../../features/partyChat/messageNotifications';

export const isNotificationCenterItem = notification =>
  !isChatMessageNotification(notification) && isUserNotification(notification);
