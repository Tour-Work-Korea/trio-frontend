import {companionNotificationValue} from '../companion/notificationRouting';

export const isPartyChatMessageType = type =>
  type === 'PARTY_CHAT_MESSAGE' || type === 'PARTY_CHAT_HOST_MESSAGE';

export const chatNotificationType = notification =>
  String(companionNotificationValue(notification, 'type') || '').toUpperCase();

export const isChatMessageNotification = notification => {
  const type = chatNotificationType(notification);
  return type === 'COMPANION_CHAT_MESSAGE' || isPartyChatMessageType(type);
};

let activePartyRoom;

export function trackActivePartyRoom(roomId) {
  const room = {roomId};
  activePartyRoom = room;
  return () => {
    if (activePartyRoom === room) activePartyRoom = undefined;
  };
}

export const isActivePartyRoom = roomId =>
  roomId != null && String(activePartyRoom?.roomId) === String(roomId);
