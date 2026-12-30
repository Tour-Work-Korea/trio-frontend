import {Platform} from 'react-native';

const pathPrefix = '/party/chat/invite/';
const pendingKey = 'trio.partyChat.pendingInvitation';
let pendingInvitation;

export const isPartyChatInvitationToken = token =>
  typeof token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(token);

export function partyChatInvitationPath({partyId, token}) {
  return `${pathPrefix}${encodeURIComponent(partyId)}${isPartyChatInvitationToken(token) ? `#token=${token}` : ''}`;
}

export const isPartyChatInvitationUrl = value =>
  /^(?:https?:\/\/[^/]+\/|ddakji:\/\/|\/)(?:party|contents)\/chat\/invite(?:\/|[?#]|$)/i.test(value);

export function parsePartyChatInvitationLink(value) {
  const match = /^(?:(https:\/\/(?:ddakji\.kr|app-dev\.ddakji\.kr))?\/|ddakji:\/\/)(?:party|contents)\/chat\/invite\/([1-9]\d*)\/?(?:#token=([A-Za-z0-9_-]{43}))?$/i.exec(value);
  return match ? {partyId: match[2], token: match[3]} : null;
}

export function rememberPartyChatInvitation(params) {
  pendingInvitation = params;
  if (Platform.OS === 'web') {
    try {
      window.sessionStorage.setItem(pendingKey, partyChatInvitationPath(params));
    } catch {}
  }
}

export function takePendingPartyChatInvitation() {
  let params = pendingInvitation;
  pendingInvitation = undefined;
  if (Platform.OS === 'web') {
    try {
      const saved = window.sessionStorage.getItem(pendingKey);
      window.sessionStorage.removeItem(pendingKey);
      if (!params && saved) params = parsePartyChatInvitationLink(saved);
    } catch {}
  }
  return params;
}
