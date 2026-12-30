import {
  isPartyChatInvitationUrl,
  parsePartyChatInvitationLink,
  partyChatInvitationPath,
  rememberPartyChatInvitation,
  takePendingPartyChatInvitation,
} from '../../../packages/app/src/features/partyChat/invitationLink';

const invitation = {partyId: '321', token: 'a'.repeat(43)};
const path = `/party/chat/invite/321#token=${invitation.token}`;

test('builds the canonical shared path', () => {
  expect(partyChatInvitationPath(invitation)).toBe(path);
});

test.each([
  `https://ddakji.kr${path}`,
  `https://app-dev.ddakji.kr${path}`,
  `ddakji://${path.slice(1)}`,
  path,
  `https://ddakji.kr/contents/chat/invite/321#token=${invitation.token}`,
])('decodes the same invitation on app and web: %s', value => {
  expect(isPartyChatInvitationUrl(value)).toBe(true);
  expect(parsePartyChatInvitationLink(value)).toEqual(invitation);
});

test('rejects unrelated origins and malformed tokens', () => {
  expect(parsePartyChatInvitationLink(`https://example.com${path}`)).toBeNull();
  expect(parsePartyChatInvitationLink('/party/chat/invite/321#token=bad')).toBeNull();
  expect(parsePartyChatInvitationLink(`/party/chat/invite/321?token=${invitation.token}`)).toBeNull();
  expect(isPartyChatInvitationUrl('ddakji://party/chat/invite/321#token=bad')).toBe(true);
});

test('resumes the pending invitation exactly once after login', () => {
  rememberPartyChatInvitation(invitation);
  expect(takePendingPartyChatInvitation()).toEqual(invitation);
  expect(takePendingPartyChatInvitation()).toBeUndefined();
});
