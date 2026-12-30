import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  useFocusEffect,
  useNavigation,
  useRoute,
} from '@react-navigation/native';
import {useTranslation} from 'react-i18next';
import Header from '@components/Header';
import ButtonScarlet from '@components/ButtonScarlet';
import Avatar from '@components/Avatar';
import BackIcon from '@assets/images/chevron_left_gray.svg';
import {COLORS} from '@constants/colors';
import {FONTS} from '@constants/fonts';
import ContentImage from '@screens/_components/ContentImage';
import SkeletonLayout, {Line} from '@screens/_components/SkeletonLayout';
import useUserStore from '@stores/userStore';
import userMeetApi from '@utils/api/userMeetApi';
import {getBackendErrorMessage} from '@utils/localizedError';
import {formatDate, formatNumber} from '@utils/localeFormat';
import {getWebDeviceType} from '@utils/webOpenApp';
import {chatApi, listPartyChatRooms, newIntentKey} from '../companion/api';
import {chatGeneration} from '../companion/chatAuth';
import {getChatProfile} from '../companion/chatProfileCache';
import {
  countText,
  displayDate,
  displayTime,
  kstDate,
  mergeMessages,
} from '../companion/model';
import ChatSkeleton from '../companion/chatSkeleton';
import CopyableChatText from '../companion/CopyableChatText';
import {Txt, styles as chatStyles, useResource} from '../companion/ui';
import {acceptPartyChatInvitationLink, isPartyChatId, partyChatApi} from './api';
import {
  isPartyChatInvitationToken,
  partyChatInvitationPath,
  rememberPartyChatInvitation,
} from './invitationLink';
import {trackActivePartyRoom} from './messageNotifications';

const STATUS_KEYS = {
  SCHEDULED: 'partyChat.scheduled',
  PENDING: 'partyChat.pending',
  FAILED: 'partyChat.failed',
  CLOSED: 'partyChat.closed',
};

function Loading() {
  return (
    <SkeletonLayout>
      <View style={styles.body}>
        <Line width="65%" height={22} />
        <Line width="100%" height={48} />
        <Line width="80%" height={48} />
      </View>
    </SkeletonLayout>
  );
}

function Action({label, onPress, disabled, style}) {
  return (
    <ButtonScarlet
      title={label}
      onPress={onPress}
      disabled={disabled}
      style={style}
    />
  );
}

export function PartyChatInvitationRow({partyId, onPress, roomTitle}) {
  const {t} = useTranslation();
  const [title, setTitle] = useState(roomTitle ?? null);
  useFocusEffect(
    useCallback(() => {
      if (roomTitle) return;
      let active = true;
      userMeetApi.getPartyDetail(partyId).then(
        ({data}) => {
          if (active) setTitle(data?.partyTitle ?? '');
        },
        () => {
          if (active) setTitle('');
        },
      );
      return () => {
        active = false;
      };
    }, [partyId, roomTitle]),
  );
  return (
    <TouchableOpacity
      accessibilityRole="button"
      style={styles.invitation}
      onPress={onPress}>
      {title === null ? (
        <SkeletonLayout>
          <Line width="65%" height={18} />
        </SkeletonLayout>
      ) : (
        <Text style={FONTS.fs_16_semibold}>
          {roomTitle ||
            title ||
            t('partyChat.occurrence', {id: formatNumber(partyId)})}
        </Text>
      )}
    </TouchableOpacity>
  );
}

export function PartyChatInvitations() {
  const {t} = useTranslation();
  const navigation = useNavigation();
  const signedIn = useUserStore(state =>
    Boolean(state.accessToken && state.userRole === 'USER'),
  );
  const [ids, setIds] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [roomsLoading, setRoomsLoading] = useState(true);
  const [roomsError, setRoomsError] = useState(null);
  const [error, setError] = useState(null);
  const [retry, setRetry] = useState(0);
  useFocusEffect(
    useCallback(() => {
      if (!signedIn) {
        setIds(null);
        setRooms([]);
        setError(null);
        return;
      }
      let active = true;
      const session = chatGeneration();
      setError(null);
      setRoomsError(null);
      setRoomsLoading(true);
      partyChatApi.invitations().then(
        ({data}) => {
          if (active && session === chatGeneration()) {
            setIds(
              Array.isArray(data)
                ? [...new Set(data.filter(isPartyChatId).map(String))]
                : [],
            );
          }
        },
        failure => {
          if (active && session === chatGeneration()) {
            setError(getBackendErrorMessage(failure) || t('errors.generic'));
          }
        },
      );
      listPartyChatRooms().then(
        ({data}) => {
          if (active && session === chatGeneration()) {
            const items = Array.isArray(data) ? data : data?.rooms;
            setRooms(
              Array.isArray(items)
                ? items.filter(room => isPartyChatId(room.partyId))
                : [],
            );
            setRoomsLoading(false);
          }
        },
        failure => {
          if (active && session === chatGeneration()) {
            setRooms([]);
            setRoomsLoading(false);
            setRoomsError(
              getBackendErrorMessage(failure) || t('errors.generic'),
            );
          }
        },
      );
      return () => {
        active = false;
      };
    }, [retry, signedIn, t]),
  );

  return (
    <View style={styles.screen}>
      <Header title={t('partyChat.title')} />
      {!signedIn ? (
        <View style={styles.body}>
          <Action
            label={t('common.loginRequired')}
            onPress={() => navigation.navigate('Login')}
          />
        </View>
      ) : error ? (
        <View style={styles.body}>
          <Text>{error}</Text>
          <Action
            label={t('common.retry')}
            onPress={() => setRetry(value => value + 1)}
          />
        </View>
      ) : ids === null ? (
        <Loading />
      ) : (
        <FlatList
          data={ids}
          keyExtractor={id => id}
          contentContainerStyle={styles.body}
          ListHeaderComponent={
            <View style={styles.inboxHeader}>
              {roomsLoading && rooms.length === 0 && (
                <Line width="100%" height={48} />
              )}
              {!!roomsError && (
                <>
                  <Text>{roomsError}</Text>
                  <Action
                    label={t('common.retry')}
                    onPress={() => setRetry(value => value + 1)}
                  />
                </>
              )}
              {rooms.map(room => (
                <PartyChatInvitationRow
                  key={String(room.partyId)}
                  partyId={room.partyId}
                  roomTitle={room.title}
                  onPress={() =>
                    navigation.navigate('PartyChat', {
                      partyId: String(room.partyId),
                    })
                  }
                />
              ))}
              <Text style={FONTS.fs_16_semibold}>
                {t('partyChat.invitations')}
              </Text>
            </View>
          }
          ListEmptyComponent={<Text>{t('partyChat.noInvitations')}</Text>}
          renderItem={({item}) => (
            <PartyChatInvitationRow
              partyId={item}
              onPress={() => navigation.navigate('PartyChat', {partyId: item})}
            />
          )}
        />
      )}
    </View>
  );
}

export function PartyChatInvitation({route, navigation}) {
  const {t} = useTranslation();
  const {partyId, token} = route.params ?? {};
  const signedIn = useUserStore(state => Boolean(state.accessToken && state.userRole === 'USER'));
  const valid = isPartyChatId(partyId) && isPartyChatInvitationToken(token);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const request = useRef(null);
  const attemptedAppLink = useRef(null);
  const appLink = valid && Platform.OS === 'web' && getWebDeviceType() !== 'desktop'
    ? `ddakji://${partyChatInvitationPath({partyId, token}).slice(1)}`
    : null;

  useEffect(() => {
    if (!appLink || attemptedAppLink.current === appLink || window.location.hash !== `#token=${token}`) return;
    attemptedAppLink.current = appLink;
    try {
      window.location.assign(appLink);
    } catch {}
  }, [appLink, token]);

  useFocusEffect(useCallback(() => {
    setSubmitting(false);
    setError(null);
    return () => {
      request.current = null;
    };
  }, [partyId, token]));

  const login = () => {
    rememberPartyChatInvitation({partyId, token});
    navigation.navigate('Login');
  };

  const join = async () => {
    if (!valid || !signedIn || request.current) return;
    const attempt = {};
    const session = chatGeneration();
    request.current = attempt;
    setSubmitting(true);
    setError(null);
    try {
      await acceptPartyChatInvitationLink(partyId, token);
      if (request.current === attempt && session === chatGeneration()) {
        navigation.replace('PartyChat', {partyId, fromInvitationLink: true});
      }
    } catch (failure) {
      if (request.current === attempt && session === chatGeneration()) {
        setError(getBackendErrorMessage(failure) || t('errors.generic'));
      }
    } finally {
      if (request.current === attempt) {
        request.current = null;
        setSubmitting(false);
      }
    }
  };

  return (
    <View style={styles.screen}>
      <Header title={t('partyChat.linkTitle')} />
      <View style={styles.body}>
        {!valid ? (
          <Text>{t('companion.invitation.invalid')}</Text>
        ) : (
          <>
            {error && <Text accessibilityRole="alert">{error}</Text>}
            <Action
              label={signedIn ? t('partyChat.joinWithLink') : t('common.loginRequired')}
              onPress={signedIn ? join : login}
              disabled={submitting}
            />
            {appLink && (
              <Action label={t('events.openAppTitle')} onPress={() => window.location.assign(appLink)} />
            )}
          </>
        )}
      </View>
    </View>
  );
}

export function PartyChat() {
  const {params} = useRoute();
  const userId = useUserStore(state => state.userProfile?.userId);
  return (
    <PartyChatAccess
      key={`${params?.partyId}:${params?.roomId}:${params?.view}:${userId}`}
      partyId={params?.partyId}
      expectedRoomId={params?.roomId}
      view={params?.view}
      fromInvitationLink={params?.fromInvitationLink === true}
    />
  );
}

function PartyChatAccess({partyId, expectedRoomId, view, fromInvitationLink}) {
  const {t} = useTranslation();
  const navigation = useNavigation();
  const signedIn = useUserStore(state =>
    Boolean(state.accessToken && state.userRole === 'USER'),
  );
  const [access, setAccess] = useState(null);
  const [error, setError] = useState(null);
  const [retry, setRetry] = useState(0);
  const [accepting, setAccepting] = useState(false);
  const acceptance = useRef(false);
  const focused = useRef(false);

  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      setError(null);
      let active = true;
      let timer;
      let retries = 12;
      const session = chatGeneration();
      const load = async () => {
        try {
          const {data} = await partyChatApi.access(partyId);
          if (!active || session !== chatGeneration()) return;
          if (
            data?.status === 'READY' &&
            expectedRoomId != null &&
            String(data.roomId) !== String(expectedRoomId)
          ) {
            setAccess(null);
            setError(t('companion.chatUnavailable'));
            return;
          }
          setAccess(data ?? {status: 'CLOSED'});
          if (fromInvitationLink && data?.status === 'PENDING' && retries > 0) {
            retries -= 1;
            timer = setTimeout(load, 5000);
          }
        } catch (failure) {
          if (active && session === chatGeneration()) {
            setAccess(null);
            setError(getBackendErrorMessage(failure) || t('companion.chatUnavailable'));
          }
        }
      };
      if (signedIn && isPartyChatId(partyId)) load();
      return () => {
        active = false;
        clearTimeout(timer);
        focused.current = false;
      };
    }, [partyId, expectedRoomId, retry, signedIn, fromInvitationLink, t]),
  );

  const accept = async () => {
    if (acceptance.current || access?.status !== 'INVITED') return;
    acceptance.current = true;
    setAccepting(true);
    setError(null);
    const session = chatGeneration();
    try {
      await partyChatApi.accept(partyId);
      if (focused.current && session === chatGeneration()) {
        setAccess(null);
        setRetry(value => value + 1);
      }
    } catch (failure) {
      if (focused.current && session === chatGeneration()) {
        setAccess(null);
        setError(getBackendErrorMessage(failure) || t('errors.generic'));
      }
    } finally {
      acceptance.current = false;
      setAccepting(false);
    }
  };

  if (signedIn && access?.status === 'READY' && isPartyChatId(access.roomId)) {
    const roomId = String(access.roomId);
    if (view === 'members' || view === 'search') {
      const Panel = view === 'members' ? PartyRoomMembers : PartyRoomSearch;
      const back = () => {
        if (navigation.canGoBack()) {
          navigation.goBack();
        } else {
          navigation.replace('PartyChat', {partyId, roomId});
        }
      };
      return <Panel key={roomId} roomId={roomId} onBack={back} />;
    }
    return <Room key={roomId} roomId={roomId} partyId={partyId} />;
  }

  const opensAt =
    access?.status === 'SCHEDULED' && typeof access.opensAt === 'string'
      ? kstDate(access.opensAt)
      : null;
  const openingTime =
    opensAt &&
    Number.isFinite(opensAt.getTime()) &&
    opensAt.getTime() > Date.now()
      ? formatDate(opensAt, {
          timeZone: 'Asia/Seoul',
          year: 'numeric',
          month: 'long',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        })
      : null;

  return (
    <View style={styles.screen}>
      <Header title={t('partyChat.title')} />
      {!signedIn ? (
        <View style={styles.body}>
          <Action
            label={t('common.loginRequired')}
            onPress={() => navigation.navigate('Login')}
          />
        </View>
      ) : !isPartyChatId(partyId) ? (
        <View style={styles.body}>
          <Text>{t('companion.chatUnavailable')}</Text>
        </View>
      ) : !access && !error ? (
        <Loading />
      ) : (
        <View style={styles.body}>
          <Text>
            {error ||
              (access?.status === 'INVITED'
                ? t('partyChat.invited')
                : t(
                    STATUS_KEYS[access?.status] || 'companion.chatUnavailable',
                  ))}
          </Text>
          {!error && openingTime && (
            <Text style={[FONTS.fs_14_medium, styles.openingTime]}>
              {t('partyChat.opensAt', {dateTime: openingTime})}
            </Text>
          )}
          {access?.status === 'INVITED' ? (
            <Action
              label={t('companion.accept')}
              disabled={accepting}
              onPress={accept}
            />
          ) : (
            <Action
              label={t('common.retry')}
              onPress={() => setRetry(value => value + 1)}
            />
          )}
        </View>
      )}
    </View>
  );
}

function PartyRoomResults({resource, empty, rows, footer, memberRows = false}) {
  const {t} = useTranslation();
  if (resource.loading && rows.length === 0) {
    return (
      <SkeletonLayout>
        <View style={styles.body}>
          {[0, 1, 2].map(row => (
            <View key={row} style={[chatStyles.row, styles.resultRow]}>
              {memberRows && <Line width={36} height={36} style={styles.memberAvatar} />}
              <View style={[chatStyles.grow, styles.messageItem]}>
                <Line width="55%" height={16} />
                {!memberRows && <Line width="90%" height={16} />}
              </View>
            </View>
          ))}
        </View>
      </SkeletonLayout>
    );
  }
  const error = resource.error && (
    <View style={styles.body}>
      <Txt accessibilityRole="alert">
        {getBackendErrorMessage(resource.error) || t('errors.generic')}
      </Txt>
      <Action label={t('common.retry')} onPress={resource.reload} />
    </View>
  );
  return (
    <FlatList
      data={rows}
      keyExtractor={row => row.key}
      contentContainerStyle={styles.body}
      keyboardShouldPersistTaps="handled"
      renderItem={({item}) => item.content}
      ListEmptyComponent={!error && empty ? <Txt>{empty}</Txt> : null}
      ListFooterComponent={error || footer || null}
    />
  );
}

function PartyRoomMembers({roomId, onBack}) {
  const {t} = useTranslation();
  const userId = useUserStore(state => state.userProfile?.userId);
  const resource = useResource(async () => {
    const {data} = await chatApi.members(roomId);
    return Promise.all(
      data.filter(member => member.membershipStatus === 'ACTIVE').map(async member => {
        const profile = await getChatProfile(member.userId).catch(() => null);
        return {...member, profile};
      }),
    );
  }, [roomId]);
  const members = resource.data ?? [];
  return (
    <View style={styles.screen}>
      <Header title={t('partyChat.members')} onPress={onBack} />
      <PartyRoomResults
        resource={resource}
        memberRows
        empty={t('partyChat.noMembers')}
        rows={members.map(member => {
          const name = member.displayName ||
            (member.role === 'OWNER'
              ? t('partyChat.host')
              : member.profile?.displayName) ||
            t('companion.memberId', {id: member.userId});
          return {
            key: String(member.userId),
            content: (
              <View style={[chatStyles.row, styles.resultRow]}>
                {member.profile?.profileImageUrl ? (
                  <ContentImage uri={member.profile.profileImageUrl} style={styles.memberAvatar} />
                ) : (
                  <Avatar size={36} />
                )}
                <Txt style={chatStyles.grow}>
                  {userId != null && String(userId) === String(member.userId)
                    ? t('companion.group.me', {name})
                    : name}
                </Txt>
              </View>
            ),
          };
        })}
      />
    </View>
  );
}

function PartyRoomSearch({roomId, onBack}) {
  const {t} = useTranslation();
  const [query, setQuery] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [results, setResults] = useState([]);
  const [cursor, setCursor] = useState(null);
  const resource = useResource(async isCurrent => {
    if (!submitted) return [];
    const {data} = await chatApi.search(roomId, submitted, cursor);
    if (isCurrent()) {
      setResults(previous => cursor ? mergeMessages(previous, data).reverse() : data);
    }
    return data;
  }, [roomId, submitted, cursor]);
  const submit = () => {
    const next = query.trim();
    if (next === submitted && cursor == null) {
      if (next) resource.reload();
      return;
    }
    setResults([]);
    setCursor(null);
    setSubmitted(next);
  };
  const page = resource.data;
  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header title={t('companion.search')} onPress={onBack} />
      <View style={styles.body}>
        <TextInput
          accessibilityLabel={t('companion.searchLabel')}
          placeholder={t('companion.searchLabel')}
          returnKeyType="search"
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={submit}
          style={styles.input}
        />
        <Action label={t('common.search')} onPress={submit} />
      </View>
      {submitted ? (
        <PartyRoomResults
          resource={resource}
          empty={t('companion.noResults')}
          rows={results.map(message => ({
            key: String(message.messageId),
            content: (
              <View style={styles.messageItem}>
                <Txt style={chatStyles.small}>
                  {t('companion.group.searchSender', {
                    name: message.senderName ||
                      t('companion.memberId', {id: message.senderUserId}),
                    time: displayTime(message.sentAt),
                  })}
                </Txt>
                <Txt>{message.content}</Txt>
              </View>
            ),
          }))}
          footer={page?.length === 20 && (
            <Action
              label={t('companion.loadMore')}
              disabled={resource.loading}
              onPress={() => setCursor(page[page.length - 1].messageId)}
            />
          )}
        />
      ) : null}
    </KeyboardAvoidingView>
  );
}

function Room({roomId, partyId}) {
  const {t} = useTranslation();
  const navigation = useNavigation();
  const userId = useUserStore(state => state.userProfile?.userId);
  const [room, setRoom] = useState(null);
  const [messages, setMessages] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [olderCursor, setOlderCursor] = useState(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [retry, setRetry] = useState(0);
  const socket = useRef(null);
  const outgoing = useRef(null);
  const draftRevision = useRef(0);
  const input = useRef(null);
  const list = useRef(null);
  const keyboardFrame = useRef(null);
  const [keyboardOffset, setKeyboardOffset] = useState(0);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const historyReader = useRef(null);
  const hasRoom = Boolean(room);

  useFocusEffect(
    useCallback(() => {
      if (hasRoom) return trackActivePartyRoom(roomId);
    }, [hasRoom, roomId]),
  );

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const show = Keyboard.addListener('keyboardWillShow', () =>
      setKeyboardVisible(true),
    );
    const hide = Keyboard.addListener('keyboardWillHide', () =>
      setKeyboardVisible(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      let connection;
      let heartbeat;
      let sendTimeout;
      let failed = false;
      const generation = chatGeneration();
      const current = () =>
        active && !failed && generation === chatGeneration();
      setError(null);
      setConnected(false);
      setRoom(null);
      setMessages([]);
      setHistoryLoading(true);
      setOlderCursor(null);
      setLoadingOlder(false);

      const stop = failure => {
        if (!current()) return;
        failed = true;
        clearInterval(heartbeat);
        clearTimeout(sendTimeout);
        connection?.close();
        setRoom(null);
        setMessages([]);
        setConnected(false);
        setSending(false);
        setError(
          getBackendErrorMessage(failure) || t('companion.chatUnavailable'),
        );
      };
      const refreshHistory = async (cursor, initial = false) => {
        const {data} = await chatApi.messages(roomId, cursor);
        if (!current()) return;
        const history = mergeMessages([], data?.messages ?? []);
        setMessages(previous => mergeMessages(previous, history));
        if (initial || cursor != null) {
          setOlderCursor(data?.hasNext ? data.nextCursorMessageId : null);
        }
        if (cursor == null) {
          const latest = history[history.length - 1]?.messageId;
          if (latest) chatApi.read(roomId, latest).catch(() => {});
          setHistoryLoading(false);
        }
      };
      historyReader.current = async cursor => {
        setLoadingOlder(true);
        try {
          await refreshHistory(cursor);
        } catch (failure) {
          if ([401, 403, 404].includes(failure?.response?.status)) {
            stop(failure);
          } else if (current()) {
            setError(getBackendErrorMessage(failure) || t('errors.generic'));
          }
        } finally {
          if (current()) setLoadingOlder(false);
        }
      };

      const open = async () => {
        const {data: access} = await partyChatApi.access(partyId);
        if (!current()) return;
        if (access?.status !== 'READY' || String(access.roomId) !== roomId) {
          stop();
          return;
        }
        const {data: detail} = await chatApi.detail(roomId);
        if (!current()) return;
        if (String(detail?.partyId) !== String(partyId)) {
          stop();
          return;
        }

        connection = await chatApi.connect(
          roomId,
          event => {
            const {type, payload} = event;
            if (type === 'MESSAGE' && payload?.messageId) {
              const mine =
                userId != null &&
                String(payload.senderUserId) === String(userId);
              setMessages(previous =>
                mergeMessages(previous, [{...payload, mine}]),
              );
              chatApi.read(roomId, payload.messageId).catch(() => {});
            }
            if (
              type === 'ACK' &&
              outgoing.current &&
              outgoing.current.frame.clientMessageId === payload?.clientMessageId
            ) {
              clearTimeout(sendTimeout);
              const {frame: sent, revision} = outgoing.current;
              outgoing.current = null;
              setSending(false);
              if (draftRevision.current === revision) setDraft('');
              setMessages(previous =>
                mergeMessages(previous, [
                  {
                    ...sent,
                    messageId: payload.messageId,
                    sentAt: payload.acceptedAt,
                    mine: true,
                  },
                ]),
              );
              refreshHistory().catch(stop);
            }
            if (
              type === 'ERROR' &&
              outgoing.current &&
              (!event.clientMessageId ||
                outgoing.current.frame.clientMessageId === event.clientMessageId)
            ) {
              clearTimeout(sendTimeout);
              setSending(false);
              setError(payload?.message || t('errors.generic'));
            }
          },
          () => {
            clearInterval(heartbeat);
            clearTimeout(sendTimeout);
            stop();
          },
          () => {
            setRoom(detail);
            setConnected(true);
            refreshHistory(undefined, true).catch(stop);
            heartbeat = setInterval(() => {
              if (connection?.readyState === 1) {
                connection.send(
                  JSON.stringify({
                    type: 'PING',
                    clientMessageId: newIntentKey(),
                  }),
                );
              }
            }, 25000);
          },
          current,
        );
        if (!current()) {
          connection?.close();
          return;
        }
        socket.current = {
          connection,
          waitForAck: () => {
            clearTimeout(sendTimeout);
            sendTimeout = setTimeout(() => {
              if (current()) {
                setSending(false);
                setError(t('companion.sendPending'));
              }
            }, 10000);
          },
        };
      };
      open().catch(stop);
      return () => {
        active = false;
        historyReader.current = null;
        socket.current = null;
        clearInterval(heartbeat);
        clearTimeout(sendTimeout);
        connection?.close();
        setSending(false);
      };
    }, [partyId, retry, roomId, t, userId]),
  );

  const send = () => {
    const content = draft.trim();
    const transport = socket.current;
    if (!content || sending || transport?.connection?.readyState !== 1) return;
    const frame =
      outgoing.current?.frame.content === content
        ? outgoing.current.frame
        : {
            type: 'SEND_MESSAGE',
            contentKind: 'TEXT',
            content,
            clientMessageId: newIntentKey(),
          };
    outgoing.current = {frame, revision: draftRevision.current};
    input.current?.focus();
    setSending(true);
    setError(null);
    try {
      transport.connection.send(JSON.stringify(frame));
      transport.waitForAck();
    } catch {
      setSending(false);
      setError(t('companion.disconnected'));
    }
  };

  const newestFirst = [...messages].reverse();
  const canSend = connected && !sending && Boolean(draft.trim());
  return (
    <View
      ref={keyboardFrame}
      collapsable={false}
      style={styles.screen}
      onLayout={() => {
        if (Platform.OS === 'ios') {
          keyboardFrame.current?.measureInWindow((_, y) =>
            setKeyboardOffset(y),
          );
        }
      }}>
      <KeyboardAvoidingView
        style={styles.historyLoading}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={keyboardOffset}>
        <View style={[chatStyles.row, styles.roomHeader]}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={t('companion.chat.back')}
            style={styles.roomBack}
            onPress={() => navigation.goBack()}>
            <BackIcon width={24} height={24} />
          </TouchableOpacity>
          <View style={chatStyles.grow}>
            <Txt numberOfLines={1} style={styles.roomTitle}>
              {room?.title || t('partyChat.title')}
            </Txt>
            {room?.activeMemberCount != null && (
              <Txt style={chatStyles.small}>
                {countText(t, 'companion.chat.groupMembers', room.activeMemberCount)}
              </Txt>
            )}
          </View>
        </View>
        {room && (
          <View style={[chatStyles.row, styles.roomActions]}>
            {['members', 'search'].map(view => (
              <TouchableOpacity
                key={view}
                accessibilityRole="button"
                style={styles.roomAction}
                onPress={() => navigation.push('PartyChat', {partyId, roomId, view})}>
                <Txt style={chatStyles.orange}>
                  {t(view === 'members' ? 'partyChat.members' : 'companion.search')}
                </Txt>
              </TouchableOpacity>
            ))}
          </View>
        )}
        {!room ? (
          error ? (
            <View style={styles.body}>
              <Text>{error}</Text>
              <Action
                label={t('common.retry')}
                onPress={() => setRetry(value => value + 1)}
              />
            </View>
          ) : (
            <ChatSkeleton />
          )
        ) : (
          <>
            {historyLoading ? (
              <View style={styles.historyLoading}>
                <ChatSkeleton />
              </View>
            ) : newestFirst.length === 0 ? (
              <View style={[styles.historyLoading, styles.messageList]}>
                <Txt style={[chatStyles.small, styles.dayLabel]}>
                  {t('partyChat.startConversation')}
                </Txt>
              </View>
            ) : (
              <FlatList
                ref={list}
                inverted
                data={newestFirst}
                keyExtractor={message => String(message.messageId)}
                contentContainerStyle={styles.messageList}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                ListFooterComponent={
                  olderCursor != null ? (
                    <Action
                      label={t('companion.olderMessages')}
                      disabled={loadingOlder}
                      onPress={() => historyReader.current?.(olderCursor)}
                    />
                  ) : null
                }
                renderItem={({item, index}) => {
                  const day = displayDate(item.sentAt);
                  const older = newestFirst[index + 1];
                  const time = (
                    <View style={styles.messageMeta}>
                      {item.unreadMemberCount > 0 && (
                        <Txt
                          accessibilityLabel={countText(
                            t,
                            'companion.unread',
                            item.unreadMemberCount,
                          )}
                          style={[styles.messageTime, chatStyles.orange]}>
                          {formatNumber(item.unreadMemberCount)}
                        </Txt>
                      )}
                      <Txt style={styles.messageTime}>
                        {displayTime(item.sentAt)}
                      </Txt>
                    </View>
                  );
                  return (
                    <View style={styles.messageItem}>
                      {!!day && day !== displayDate(older?.sentAt) && (
                        <Txt style={[chatStyles.small, styles.dayLabel]}>
                          {day}
                        </Txt>
                      )}
                      <View
                        style={[
                          styles.messageRow,
                          item.mine && styles.outgoingRow,
                        ]}>
                        {!item.mine && (
                          <Avatar size={28} style={styles.messageAvatar} />
                        )}
                        {item.mine && time}
                        <View style={styles.messageContent}>
                          {!item.mine && !!item.senderName && (
                            <Txt style={chatStyles.small}>
                              {item.senderName}
                            </Txt>
                          )}
                          {item.content && (!item.contentKind || item.contentKind === 'TEXT') ? (
                            <CopyableChatText
                              text={item.content}
                              style={styles.messageText}
                              bubbleStyle={[styles.message, item.mine && styles.mine]}
                            />
                          ) : (
                            <View style={[styles.message, item.mine && styles.mine]}>
                              <Txt style={styles.messageText}>
                                {item.content || t('companion.photoMessage')}
                              </Txt>
                            </View>
                          )}
                        </View>
                        {!item.mine && time}
                      </View>
                    </View>
                  );
                }}
              />
            )}
            <View
              style={[
                chatStyles.row,
                styles.composer,
                Platform.OS === 'ios' && {
                  paddingBottom: keyboardVisible ? 10 : 30,
                },
              ]}>
              <TextInput
                ref={input}
                accessibilityLabel={t('companion.messagePlaceholder')}
                placeholder={t('companion.messagePlaceholder')}
                value={draft}
                maxLength={2000}
                multiline
                editable={connected}
                onChangeText={text => {
                  draftRevision.current += 1;
                  setDraft(text);
                }}
                placeholderTextColor={COLORS.grayscale_400}
                onFocus={() =>
                  list.current?.scrollToOffset({offset: 0, animated: false})
                }
                style={[chatStyles.grow, styles.input]}
              />
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={t('companion.send')}
                style={[styles.sendButton, !canSend && styles.disabledSend]}
                disabled={!canSend}
                onPress={send}>
                <Txt style={[chatStyles.small, chatStyles.orange]}>
                  {t('companion.send')}
                </Txt>
              </TouchableOpacity>
            </View>
            {!!error && (
              <Text accessibilityLiveRegion="polite" style={styles.feedback}>
                {error}
              </Text>
            )}
          </>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  openingTime: {color: COLORS.grayscale_700},
  screen: {flex: 1, backgroundColor: COLORS.grayscale_0},
  body: {padding: 20, gap: 12},
  invitation: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: COLORS.grayscale_100,
  },
  inboxHeader: {gap: 12},
  historyLoading: {flex: 1},
  roomHeader: {paddingHorizontal: 16, paddingVertical: 12},
  roomBack: {padding: 4},
  roomActions: {paddingHorizontal: 16, flexWrap: 'wrap'},
  roomAction: {paddingHorizontal: 4, paddingVertical: 10},
  resultRow: {minHeight: 40},
  memberAvatar: {width: 36, height: 36, borderRadius: 18},
  roomTitle: {fontWeight: '600'},
  messageList: {paddingHorizontal: 20, paddingVertical: 12, gap: 12},
  dayLabel: {textAlign: 'center'},
  messageItem: {gap: 8},
  messageRow: {flexDirection: 'row', alignItems: 'flex-end', gap: 8},
  outgoingRow: {justifyContent: 'flex-end'},
  messageAvatar: {alignSelf: 'flex-start'},
  messageContent: {maxWidth: '78%', minWidth: 0, flexShrink: 1, gap: 4},
  messageMeta: {gap: 2, paddingBottom: 2, flexShrink: 0},
  messageTime: {fontSize: 10, lineHeight: 14, color: COLORS.grayscale_500},
  messageText: {...Platform.select({web: {overflowWrap: 'anywhere'}})},
  sendButton: {padding: 4, borderRadius: 12},
  disabledSend: {opacity: 0.4},
  message: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: COLORS.grayscale_100,
  },
  mine: {backgroundColor: COLORS.secondary_orange},
  composer: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderColor: COLORS.grayscale_100,
  },
  input: {
    minHeight: 40,
    maxHeight: 100,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: COLORS.grayscale_200,
    borderRadius: 24,
    color: COLORS.grayscale_800,
    backgroundColor: COLORS.grayscale_0,
  },
  feedback: {paddingHorizontal: 16, paddingBottom: 12},
});
