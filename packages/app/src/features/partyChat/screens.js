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
import SkeletonLayout, {Line} from '@screens/_components/SkeletonLayout';
import useUserStore from '@stores/userStore';
import userMeetApi from '@utils/api/userMeetApi';
import {getBackendErrorMessage} from '@utils/localizedError';
import {formatDate, formatNumber} from '@utils/localeFormat';
import {chatApi, listPartyChatRooms, newIntentKey} from '../companion/api';
import {chatGeneration} from '../companion/chatAuth';
import {
  countText,
  displayDate,
  displayTime,
  kstDate,
  mergeMessages,
} from '../companion/model';
import ChatSkeleton from '../companion/chatSkeleton';
import {Txt, styles as chatStyles} from '../companion/ui';
import {isPartyChatId, partyChatApi} from './api';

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

export function PartyChat() {
  const {params} = useRoute();
  return (
    <PartyChatAccess key={String(params?.partyId)} partyId={params?.partyId} />
  );
}

function PartyChatAccess({partyId}) {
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
      setAccess(null);
      setError(null);
      let active = true;
      const session = chatGeneration();
      if (signedIn && isPartyChatId(partyId)) {
        partyChatApi.access(partyId).then(
          ({data}) => {
            if (active && session === chatGeneration())
              setAccess(data ?? {status: 'CLOSED'});
          },
          failure => {
            if (active && session === chatGeneration()) {
              setError(
                getBackendErrorMessage(failure) ||
                  t('companion.chatUnavailable'),
              );
            }
          },
        );
      }
      return () => {
        active = false;
        focused.current = false;
      };
    }, [partyId, retry, signedIn, t]),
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
    return (
      <Room
        key={String(access.roomId)}
        roomId={String(access.roomId)}
        partyId={partyId}
      />
    );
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
  const list = useRef(null);
  const keyboardFrame = useRef(null);
  const [keyboardOffset, setKeyboardOffset] = useState(0);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const historyReader = useRef(null);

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
              outgoing.current.clientMessageId === payload?.clientMessageId
            ) {
              clearTimeout(sendTimeout);
              const sent = outgoing.current;
              outgoing.current = null;
              setSending(false);
              setDraft('');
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
                outgoing.current.clientMessageId === event.clientMessageId)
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
      outgoing.current?.content === content
        ? outgoing.current
        : {
            type: 'SEND_MESSAGE',
            contentKind: 'TEXT',
            content,
            clientMessageId: newIntentKey(),
          };
    outgoing.current = frame;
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
                {countText(
                  t,
                  'companion.chat.groupMembers',
                  room.activeMemberCount,
                )}
              </Txt>
            )}
          </View>
        </View>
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
                          <View
                            style={[styles.message, item.mine && styles.mine]}>
                            <Txt style={styles.messageText}>
                              {item.content || t('companion.photoMessage')}
                            </Txt>
                          </View>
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
                accessibilityLabel={t('companion.messagePlaceholder')}
                placeholder={t('companion.messagePlaceholder')}
                value={draft}
                maxLength={2000}
                multiline
                editable={connected && !sending}
                onChangeText={setDraft}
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
