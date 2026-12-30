import React from 'react';
import Renderer, {act} from 'react-test-renderer';
import {Text} from 'react-native';
import RichIntroContent, {
  getImageWidthPercent,
  getIntroContentMode,
  getOrderedListStart,
  isSupportedImageUrl,
  MAX_INTRO_CONTENT_DEPTH,
} from '@screens/(Common)/Meet/MeetDetail/RichIntroContent';

jest.mock('@screens/_components/ContentImage', () => 'ContentImage');

const introContent = content => ({
  schemaVersion: 1,
  document: {type: 'doc', content},
});

const renderedText = tree =>
  tree.root
    .findAllByType(Text)
    .map(node => node.props.children)
    .flat(Infinity)
    .filter(value => typeof value === 'string')
    .join('');

describe('RichIntroContent helpers', () => {
  test('introContent를 events보다 우선하고 구버전 데이터는 events로 폴백한다', () => {
    expect(getIntroContentMode(introContent([]), [{id: 1}])).toBe(
      'introContent',
    );
    expect(getIntroContentMode(null, [{id: 1}])).toBe('events');
    expect(getIntroContentMode({schemaVersion: 2}, [{id: 1}])).toBe('events');
    expect(getIntroContentMode({schemaVersion: 2}, [])).toBe('empty');
  });

  test('번호 목록 start는 양의 정수만 사용한다', () => {
    expect(getOrderedListStart(4)).toBe(4);
    expect(getOrderedListStart('3')).toBe(3);
    expect(getOrderedListStart(0)).toBe(1);
    expect(getOrderedListStart(null)).toBe(1);
  });

  test('이미지 widthPercent를 30~100으로 제한한다', () => {
    expect(getImageWidthPercent(10)).toBe(30);
    expect(getImageWidthPercent(50)).toBe(50);
    expect(getImageWidthPercent(120)).toBe(100);
    expect(getImageWidthPercent(undefined)).toBe(100);
  });

  test('HTTPS 이미지만 허용한다', () => {
    expect(isSupportedImageUrl('https://example.com/image.jpg')).toBe(true);
    expect(isSupportedImageUrl('http://example.com/image.jpg')).toBe(false);
    expect(isSupportedImageUrl('javascript:alert(1)')).toBe(false);
  });
});

describe('RichIntroContent rendering', () => {
  test('목록 시작값과 중첩된 인용문·목록을 순서대로 렌더링한다', () => {
    let tree;
    act(() => {
      tree = Renderer.create(
        <RichIntroContent
          document={introContent([
            {
              type: 'orderedList',
              attrs: {start: 3, type: null},
              content: [
                {
                  type: 'listItem',
                  content: [
                    {type: 'paragraph', content: [{type: 'text', text: '셋'}]},
                    {
                      type: 'blockquote',
                      content: [
                        {
                          type: 'bulletList',
                          content: [
                            {
                              type: 'listItem',
                              content: [
                                {
                                  type: 'paragraph',
                                  content: [{type: 'text', text: '중첩'}],
                                },
                              ],
                            },
                          ],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ]).document}
        />,
      );
    });

    expect(renderedText(tree)).toContain('3.셋•중첩');
  });

  test('알 수 없는 노드 안의 지원 노드를 보존하고 최대 깊이 이후는 중단한다', () => {
    let nested = {type: 'paragraph', content: [{type: 'text', text: '제한'}]};
    for (let index = 0; index <= MAX_INTRO_CONTENT_DEPTH; index += 1) {
      nested = {type: 'unknown', content: [nested]};
    }

    let tree;
    act(() => {
      tree = Renderer.create(
        <RichIntroContent
          document={introContent([
            {
              type: 'unknown',
              attrs: {unsafe: true},
              content: [
                {type: 'paragraph', content: [{type: 'text', text: '유지'}]},
              ],
            },
            nested,
            {type: 'paragraph', content: [{type: 'text', text: '계속'}]},
          ]).document}
        />,
      );
    });

    expect(renderedText(tree)).toContain('유지');
    expect(renderedText(tree)).not.toContain('제한');
    expect(renderedText(tree)).toContain('계속');
  });
});
