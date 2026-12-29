import axios from 'axios';
import {Platform} from 'react-native';
import {API_BASE_URL} from '@env';
import useUserStore from '@stores/userStore';
import useLocaleStore from '@stores/localeStore';
import {tryRefresh} from '@utils/auth/login';
import {isWebSessionToken} from '@utils/auth/webSession';
import api from '@utils/api/axiosInstance';
import {isPartyChatMessageType} from './messageNotifications';
import {toAcceptLanguage} from '../../i18n';

export const isPartyChatId = value => /^[1-9]\d*$/.test(String(value ?? ''));
export const isPartyChatNotification = type =>
  type === 'PARTY_CHAT_READY' || isPartyChatMessageType(type);

export const partyChatApi = {
  invitations: () => api.get('/user/party-chat-invitations'),
  access: partyId => api.get(`/user/parties/${partyId}/chat`),
  accept: partyId =>
    api.post(`/user/parties/${partyId}/chat/invitations/me/accept`),
};


// The normal client logs request bodies in development.
export async function acceptPartyChatInvitationLink(partyId, token) {
  const request = () => {
    const accessToken = useUserStore.getState().accessToken;
    const bearer = accessToken && !(Platform.OS === 'web' && isWebSessionToken(accessToken));
    return axios.post(`/user/parties/${partyId}/chat/invitation-links/accept`, {token}, {
      baseURL: API_BASE_URL,
      withCredentials: true,
      timeout: 12000,
      headers: {
        'Accept-Language': toAcceptLanguage(useLocaleStore.getState().language),
        ...(bearer ? {Authorization: `Bearer ${accessToken}`} : {}),
      },
    });
  };
  try {
    await request();
  } catch (error) {
    if (error.response?.status !== 401 || !(await tryRefresh())) throw error;
    await request();
  }
}
