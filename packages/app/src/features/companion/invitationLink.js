import {Platform} from 'react-native';
import {API_BASE_URL} from '@env';

const origins = ['https://ddakji.kr', 'https://app-dev.ddakji.kr'];
const pathPrefix = '/companion/invite/';
const pendingKey = 'trio.companion.pendingInvitation';
let pendingInvitation;

export function invitationPath({companionId, token}) {
  return `${pathPrefix}${encodeURIComponent(companionId)}${token ? `#token=${encodeURIComponent(token)}` : ''}`;
}

export function invitationUrl(params) {
  if (
    Platform.OS === 'web' &&
    ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)
  ) {
    return window.location.origin + invitationPath(params);
  }
  const origin = /^https:\/\/dev\.ddakji\.kr(?:\/|$)/i.test(API_BASE_URL || '')
    ? origins[1]
    : origins[0];
  return origin + invitationPath(params);
}

export function parseInvitationLink(value) {
  const match = /^(?:(https:\/\/[^/]+))?\/companion\/invite\/(\d+)\/?(?:#token=([A-Za-z0-9_-]{43}))?$/.exec(value);
  if (!match || (match[1] && !origins.includes(match[1]))) {
    return null;
  }
  return {companionId: match[2], token: match[3]};
}

export function rememberInvitation(params) {
  pendingInvitation = params;
  if (Platform.OS === 'web') {
    try {
      window.sessionStorage.setItem(pendingKey, JSON.stringify(params));
    } catch {}
  }
}

export function takePendingInvitation() {
  let params = pendingInvitation;
  pendingInvitation = undefined;
  if (Platform.OS === 'web') {
    try {
      const saved = window.sessionStorage.getItem(pendingKey);
      window.sessionStorage.removeItem(pendingKey);
      params ??= JSON.parse(saved);
    } catch {}
  }
  return params;
}
