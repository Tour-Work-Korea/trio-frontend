import {useCallback, useEffect, useRef, useState} from 'react';

// Section wrappers must be direct children of the vertical ScrollView so
// their layout offsets use the same coordinate space as contentOffset.y.
export default function useSectionScrollTabs(tabs, {minTabWidth = 104} = {}) {
  const scrollRef = useRef(null);
  const tabBarRef = useRef(null);
  const sectionOffsets = useRef(new Map());
  const scrollY = useRef(0);
  const tabBarHeight = useRef(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [tabBarWidth, setTabBarWidth] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(0);
  const [stickyHeight, setStickyHeight] = useState(0);
  const tabWidth = Math.max(minTabWidth, tabBarWidth / Math.max(1, tabs.length));

  const syncActiveSection = useCallback(() => {
    // Account for fractional layout offsets when scrolling to a section.
    const visibleTop = scrollY.current + tabBarHeight.current + 2;
    let index = 0;
    for (let i = 1; i < tabs.length; i += 1) {
      const top = sectionOffsets.current.get(tabs[i].key);
      if (top != null && top <= visibleTop) {
        index = i;
      }
    }
    setActiveIndex(index);
  }, [tabs]);

  const onScroll = useCallback(event => {
    scrollY.current = event.nativeEvent.contentOffset.y;
    syncActiveSection();
  }, [syncActiveSection]);

  const onViewportLayout = useCallback(event => {
    setViewportHeight(event.nativeEvent.layout.height);
  }, []);

  const onTabBarLayout = useCallback(event => {
    const {width, height} = event.nativeEvent.layout;
    tabBarHeight.current = height;
    setTabBarWidth(width);
    setStickyHeight(height);
    syncActiveSection();
  }, [syncActiveSection]);

  const onSectionLayout = useCallback((key, event) => {
    sectionOffsets.current.set(key, event.nativeEvent.layout.y);
    syncActiveSection();
  }, [syncActiveSection]);

  const scrollToSection = useCallback(key => {
    const top = sectionOffsets.current.get(key);
    const index = tabs.findIndex(tab => tab.key === key);
    if (top == null || index < 0 || !scrollRef.current) {
      return;
    }

    const y = Math.max(0, top - tabBarHeight.current);
    scrollY.current = y;
    setActiveIndex(index);
    scrollRef.current.scrollTo({y, animated: false});
  }, [tabs]);

  useEffect(() => {
    if (!tabBarWidth) {
      return;
    }
    const center = (activeIndex + 0.5) * tabWidth - tabBarWidth / 2;
    const maxOffset = tabWidth * tabs.length - tabBarWidth;
    tabBarRef.current?.scrollTo({
      x: Math.max(0, Math.min(maxOffset, center)),
      animated: true,
    });
  }, [activeIndex, tabBarWidth, tabs.length, tabWidth]);

  return {
    scrollRef,
    tabBarRef,
    activeKey: tabs[activeIndex]?.key,
    tabWidth,
    tabBarWidth,
    // Let the last section reach the same anchor as earlier sections.
    lastSectionMinHeight: Math.max(0, viewportHeight - stickyHeight),
    onScroll,
    onViewportLayout,
    onTabBarLayout,
    onSectionLayout,
    scrollToSection,
  };
}
