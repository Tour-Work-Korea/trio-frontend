import React, {useState} from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import Clipboard from '@react-native-clipboard/clipboard';
import {useTranslation} from 'react-i18next';
import Toast from 'react-native-toast-message';
import Modal from '@components/modals/AdaptiveModal';
import CopyIcon from '@assets/images/copy_fill_black.svg';
import {COLORS} from '@constants/colors';
import {styles as chatStyles, Txt} from './ui';

function CopyButton({onPress, style, ...props}) {
  if (Platform.OS === 'web') {
    return (
      <View
        {...props}
        accessibilityRole="button"
        onClick={onPress}
        style={[style, styles.webButton]}
      />
    );
  }
  return (
    <Pressable
      {...props}
      accessibilityRole="button"
      onPress={onPress}
      style={({pressed}) => [style, pressed && styles.pressed]}
    />
  );
}

function MenuRow({label, onPress, children, divided = false}) {
  return (
    <CopyButton onPress={onPress} style={[styles.row, divided && styles.divider]}>
      <Txt style={styles.rowLabel}>{label}</Txt>
      {children}
    </CopyButton>
  );
}

export default function CopyableChatText({text, style, bubbleStyle}) {
  const {t} = useTranslation();
  const [mode, setMode] = useState(null);
  const [copyFailed, setCopyFailed] = useState(false);
  const open = () => {
    setCopyFailed(false);
    setMode('menu');
  };
  const close = () => setMode(null);
  const copyAll = async () => {
    try {
      if (Platform.OS === 'web') {
        await navigator.clipboard.writeText(text);
      } else {
        Clipboard.setString(text);
      }
      close();
      Toast.show({type: 'success', text1: t('common.copied')});
    } catch {
      setCopyFailed(true);
    }
  };

  if (!text || mode === 'selection') {
    return (
      <View style={bubbleStyle}>
        {mode === 'selection' && Platform.OS === 'ios' ? (
          <TextInput
            accessibilityHint={t('companion.chat.selectTextHint')}
            multiline
            readOnly
            scrollEnabled={false}
            value={text}
            style={[chatStyles.text, styles.inlineInput, style]}
          />
        ) : (
          <Txt
            selectable={mode === 'selection'}
            accessibilityHint={mode === 'selection' ? t('companion.chat.selectTextHint') : undefined}
            style={style}>
            {text}
          </Txt>
        )}
        {mode === 'selection' && (
          <CopyButton onPress={close} style={styles.done}>
            <Txt style={styles.hint}>{t('common.close')}</Txt>
          </CopyButton>
        )}
      </View>
    );
  }

  return (
    <>
      <CopyButton
        accessibilityLabel={text}
        accessibilityHint={t('companion.chat.copyOptions')}
        accessibilityActions={[{name: 'activate'}]}
        onAccessibilityAction={({nativeEvent}) => {
          if (nativeEvent.actionName === 'activate') open();
        }}
        {...(Platform.OS === 'web' ? {
          onPress: open,
          onContextMenu: event => {
            event.preventDefault();
            open();
          },
        } : {onLongPress: open})}
        style={bubbleStyle}>
        <Txt style={style}>{text}</Txt>
      </CopyButton>
      {mode === 'menu' && (
        <Modal visible transparent useNativeModalOnAndroid onRequestClose={close}>
          <View style={styles.overlay}>
            <Pressable
              accessible={false}
              importantForAccessibility="no"
              onPress={close}
              style={styles.backdrop}
            />
            <View
              accessibilityViewIsModal
              onAccessibilityEscape={close}
              style={styles.panel}>
              <MenuRow label={t('companion.chat.copyAll')} onPress={copyAll}>
                <CopyIcon width={16} height={16} />
              </MenuRow>
              <MenuRow
                divided
                label={t('companion.chat.copySelection')}
                onPress={() => setMode('selection')}
              />
              {copyFailed && (
                <Txt accessibilityRole="alert" style={styles.hint}>
                  {t('errors.generic')}
                </Txt>
              )}
            </View>
          </View>
        </Modal>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: COLORS.modal_background,
    opacity: 0.4,
  },
  panel: {
    width: '100%',
    maxWidth: 208,
    maxHeight: '100%',
    backgroundColor: COLORS.grayscale_0,
    borderRadius: 12,
    overflow: 'hidden',
  },
  row: {
    minHeight: 44,
    paddingVertical: 10,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  webButton: {cursor: 'pointer'},
  rowLabel: {flexShrink: 1, fontSize: 14},
  divider: {borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.grayscale_200},
  pressed: {backgroundColor: COLORS.grayscale_100},
  inlineInput: {padding: 0},
  done: {alignSelf: 'flex-end', minHeight: 32, justifyContent: 'center'},
  hint: {marginHorizontal: 14, marginBottom: 6, fontSize: 13},
});
