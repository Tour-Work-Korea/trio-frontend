import {
  parsePartyChatInvitationLink,
  partyChatInvitationPath,
  rememberPartyChatInvitation,
  takePendingPartyChatInvitation,
} from '../../../packages/app/src/features/partyChat/invitationLink';

const invitation = {partyId: '321', token: 'a'.repeat(43)};
const path = partyChatInvitationPath(invitation);

test.each([
  `https://ddakji.kr${path}`,
  `https://app-dev.ddakji.kr${path}`,
  `ddakji://${path.slice(1)}`,
  path,
])('decodes the same invitation on app and web: %s', value => {
  expect(parsePartyChatInvitationLink(value)).toEqual(invitation);
});

test('rejects unrelated origins and malformed tokens', () => {
  expect(parsePartyChatInvitationLink(`https://example.com${path}`)).toBeNull();
  expect(parsePartyChatInvitationLink('/contents/chat/invite/321#token=bad')).toBeNull();
});

test('resumes the pending invitation exactly once after login', () => {
  rememberPartyChatInvitation(invitation);
  expect(takePendingPartyChatInvitation()).toEqual(invitation);
  expect(takePendingPartyChatInvitation()).toBeUndefined();
});
