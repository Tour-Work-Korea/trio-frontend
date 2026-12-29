import api from '@utils/api/axiosInstance';

export const isPartyChatId = value => /^[1-9]\d*$/.test(String(value ?? ''));
export const isPartyChatNotification = type =>
  type === 'PARTY_CHAT_READY' || type === 'PARTY_CHAT_MESSAGE';

export const partyChatApi = {
  invitations: () => api.get('/user/party-chat-invitations'),
  access: partyId => api.get(`/user/parties/${partyId}/chat`),
  accept: partyId =>
    api.post(`/user/parties/${partyId}/chat/invitations/me/accept`),
};
