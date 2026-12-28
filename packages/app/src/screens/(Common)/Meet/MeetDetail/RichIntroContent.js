import React, {useEffect, useState} from 'react';
import {
  Image,
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import {FONTS} from '@constants/fonts';
import {COLORS} from '@constants/colors';
import ContentImage from '@screens/_components/ContentImage';

export const MAX_INTRO_CONTENT_DEPTH = 10;
const DEFAULT_IMAGE_ASPECT_RATIO = 3 / 2;
const MIN_IMAGE_WIDTH_PERCENT = 30;
const MAX_IMAGE_WIDTH_PERCENT = 100;
const LIST_MARKER_WIDTH = 26;
const QUOTE_INDENT = 15;
const CONTENT_HORIZONTAL_PADDING = 40;

const headingStyles = {
  1: {...FONTS.fs_22_bold, lineHeight: 32},
  2: {...FONTS.fs_20_bold, lineHeight: 30},
  3: {...FONTS.fs_18_bold, lineHeight: 28},
  4: {...FONTS.fs_18_semibold, lineHeight: 28},
  5: {...FONTS.fs_16_semibold, lineHeight: 25},
  6: {...FONTS.fs_16_semibold, lineHeight: 25},
};

const toNodeArray = value => (Array.isArray(value) ? value : []);

export const isSupportedIntroContent = value =>
  value?.schemaVersion === 1 && value?.document?.type === 'doc';

export const getIntroContentMode = (introContent, events) => {
  if (isSupportedIntroContent(introContent)) {
    return 'introContent';
  }
  return Array.isArray(events) && events.length > 0 ? 'events' : 'empty';
};

export const getOrderedListStart = value => {
  const start = Number(value);
  return Number.isInteger(start) && start > 0 ? start : 1;
};

export const getImageWidthPercent = value => {
  if (value == null || value === '') {
    return MAX_IMAGE_WIDTH_PERCENT;
  }
  const width = Number(value);
  if (!Number.isFinite(width)) {
    return MAX_IMAGE_WIDTH_PERCENT;
  }
  return Math.min(
    MAX_IMAGE_WIDTH_PERCENT,
    Math.max(MIN_IMAGE_WIDTH_PERCENT, width),
  );
};

export const isSupportedImageUrl = value =>
  typeof value === 'string' && /^https:\/\/[^\s]+$/i.test(value.trim());

const getTextMarkStyle = marks => {
  const supportedMarks = toNodeArray(marks);
  return [
    supportedMarks.some(mark => mark?.type === 'bold') && styles.bold,
    supportedMarks.some(mark => mark?.type === 'underline') && styles.underline,
  ];
};

const InlineContent = ({nodes, style, availableWidth}) => {
  const content = toNodeArray(nodes);
  const hasVisibleNode = content.some(
    node => node?.type === 'hardBreak' || node?.type === 'text',
  );

  return (
    <Text
      numberOfLines={0}
      lineBreakMode="wordWrapping"
      lineBreakStrategyIOS="standard"
      style={[
        styles.body,
        Number.isFinite(availableWidth) && {width: availableWidth},
        style,
      ]}>
      {hasVisibleNode
        ? content.map((node, index) => {
            if (node?.type === 'hardBreak') {
              return '\n';
            }
            if (node?.type !== 'text' || typeof node.text !== 'string') {
              return null;
            }
            const markStyle = getTextMarkStyle(node.marks);
            if (!markStyle.some(Boolean)) {
              return node.text;
            }
            return (
              <Text key={index} style={markStyle}>
                {node.text}
              </Text>
            );
          })
        : '\u200B'}
    </Text>
  );
};

const RichImage = ({attrs}) => {
  const source = typeof attrs?.src === 'string' ? attrs.src.trim() : '';
  const [aspectRatio, setAspectRatio] = useState(DEFAULT_IMAGE_ASPECT_RATIO);
  const [failed, setFailed] = useState(false);
  const validSource = isSupportedImageUrl(source);

  useEffect(() => {
    setAspectRatio(DEFAULT_IMAGE_ASPECT_RATIO);
    setFailed(false);
    if (!validSource) {
      return undefined;
    }

    let active = true;
    Image.getSize(
      source,
      (width, height) => {
        if (active && width > 0 && height > 0) {
          setAspectRatio(width / height);
        }
      },
      () => {
        if (active) {
          setFailed(true);
        }
      },
    );

    return () => {
      active = false;
    };
  }, [source, validSource]);

  if (!validSource || failed) {
    return null;
  }

  const widthPercent = getImageWidthPercent(attrs?.widthPercent);
  const accessibilityLabel =
    typeof attrs?.alt === 'string' && attrs.alt.trim()
      ? attrs.alt.trim()
      : typeof attrs?.title === 'string' && attrs.title.trim()
      ? attrs.title.trim()
      : undefined;

  return (
    <ContentImage
      uri={source}
      accessibilityLabel={accessibilityLabel}
      accessible={Boolean(accessibilityLabel)}
      resizeMode="contain"
      onError={() => setFailed(true)}
      style={[styles.image, {width: `${widthPercent}%`, aspectRatio}]}
    />
  );
};

const NodeList = ({
  nodes,
  depth = 1,
  listType,
  listStart = 1,
  availableWidth,
}) => {
  if (depth > MAX_INTRO_CONTENT_DEPTH) {
    return null;
  }

  return toNodeArray(nodes).map((node, index) => {
    if (!node || typeof node !== 'object') {
      return null;
    }

    const key = `${depth}-${index}`;
    switch (node.type) {
      case 'text':
      case 'hardBreak':
        return (
          <InlineContent
            key={key}
            nodes={[node]}
            availableWidth={availableWidth}
          />
        );
      case 'image':
        return <RichImage key={key} attrs={node.attrs} />;
      case 'heading': {
        const level = Number(node.attrs?.level);
        return (
          <View key={key} style={styles.heading}>
            <InlineContent
              nodes={node.content}
              availableWidth={availableWidth}
              style={headingStyles[level] ?? headingStyles[6]}
            />
          </View>
        );
      }
      case 'paragraph':
        return (
          <View
            key={key}
            style={[
              styles.paragraph,
              Number.isFinite(availableWidth) && {width: availableWidth},
            ]}>
            <InlineContent
              nodes={node.content}
              availableWidth={availableWidth}
            />
          </View>
        );
      case 'blockquote':
        return (
          <View key={key} style={styles.quote}>
            <NodeList
              nodes={node.content}
              depth={depth + 1}
              availableWidth={
                Number.isFinite(availableWidth)
                  ? Math.max(availableWidth - QUOTE_INDENT, 0)
                  : availableWidth
              }
            />
          </View>
        );
      case 'bulletList':
      case 'orderedList': {
        const ordered = node.type === 'orderedList';
        return (
          <View key={key} style={styles.list}>
            <NodeList
              nodes={node.content}
              depth={depth + 1}
              listType={ordered ? 'ordered' : 'bullet'}
              listStart={ordered ? getOrderedListStart(node.attrs?.start) : 1}
              availableWidth={availableWidth}
            />
          </View>
        );
      }
      case 'listItem': {
        const listItemIndex = toNodeArray(nodes)
          .slice(0, index)
          .filter(item => item?.type === 'listItem').length;
        const itemContentWidth = Number.isFinite(availableWidth)
          ? Math.max(availableWidth - LIST_MARKER_WIDTH, 0)
          : availableWidth;
        return (
          <View
            key={key}
            style={styles.listRow}>
            <Text style={styles.marker}>
              {listType === 'ordered' ? `${listStart + listItemIndex}.` : '•'}
            </Text>
            <View>
              <NodeList
                nodes={node.content}
                depth={depth + 1}
                availableWidth={itemContentWidth}
              />
            </View>
          </View>
        );
      }
      case 'doc':
      default:
        return (
          <NodeList
            key={key}
            nodes={node.content}
            depth={depth + 1}
            availableWidth={availableWidth}
          />
        );
    }
  });
};

export default function RichIntroContent({document, contentWidth}) {
  const {width: windowWidth} = useWindowDimensions();
  if (document?.type !== 'doc') {
    return null;
  }
  const availableWindowWidth = Math.max(
    windowWidth - CONTENT_HORIZONTAL_PADDING,
    0,
  );
  const effectiveContentWidth = Number.isFinite(contentWidth)
    ? Math.min(contentWidth, availableWindowWidth)
    : availableWindowWidth;

  return (
    <View
      style={[
        styles.container,
        {width: effectiveContentWidth},
      ]}>
      <NodeList
        nodes={document.content}
        availableWidth={effectiveContentWidth}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {width: '100%'},
  body: {
    ...FONTS.fs_16_regular,
    color: COLORS.grayscale_800,
    lineHeight: 22,
    alignSelf: 'stretch',
    maxWidth: '100%',
    ...Platform.select({web: {overflowWrap: 'anywhere'}}),
  },
  bold: {fontFamily: FONTS.fs_16_semibold.fontFamily},
  underline: {textDecorationLine: 'underline'},
  paragraph: {minHeight: 22, marginBottom: 6},
  heading: {marginTop: 14, marginBottom: 8},
  image: {
    maxWidth: '100%',
    alignSelf: 'flex-start',
    borderRadius: 12,
    marginVertical: 12,
    backgroundColor: COLORS.grayscale_100,
  },
  quote: {
    borderLeftWidth: 3,
    borderLeftColor: COLORS.grayscale_300,
    paddingLeft: 12,
    marginVertical: 8,
  },
  list: {marginBottom: 6},
  listRow: {paddingLeft: LIST_MARKER_WIDTH},
  marker: {
    ...FONTS.fs_16_regular,
    color: COLORS.grayscale_800,
    position: 'absolute',
    left: 0,
    top: 0,
    width: LIST_MARKER_WIDTH,
    lineHeight: 22,
  },
});
