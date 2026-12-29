import {chatApi, listPartyChatRooms} from '../companion/api';
import {
  companionNotificationValue,
  isCompanionNotification,
} from '../companion/notificationRouting';
import {isPartyChatNotification} from './api';

export const affectsChatUnreadBadge = data => {
  const type = String(
    companionNotificationValue(data, 'type') || '',
  ).toUpperCase();
  return isCompanionNotification(data) || isPartyChatNotification(type);
};

const sumUnread = data =>
  (Array.isArray(data) ? data : []).reduce((total, room) => {
    const count = Number(room?.unreadCount);
    return total + (Number.isFinite(count) ? Math.max(0, count) : 0);
  }, 0);

export function createChatUnreadLoader() {
  const counts = [0, 0];
  let pending;
  return async () => {
    if (pending) return pending;
    pending = Promise.allSettled([chatApi.list(), listPartyChatRooms()]).then(
      results => {
        let hasResult = false;
        results.forEach((result, index) => {
          if (result.status === 'fulfilled') {
            hasResult = true;
            counts[index] = sumUnread(result.value.data);
          }
        });
        if (!hasResult) throw results[0].reason;
        return counts[0] + counts[1];
      },
    );
    try {
      return await pending;
    } finally {
      pending = null;
    }
  };
}
