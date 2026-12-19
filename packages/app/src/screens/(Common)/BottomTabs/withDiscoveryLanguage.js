import React from 'react';
import useLocaleStore from '@stores/localeStore';

// Keep navigation intact while isolating the screen's request refs and pages.
// Late responses can only update the unmounted language's instance.
export default function withDiscoveryLanguage(Screen) {
  function LocalizedScreen(props) {
    const language = useLocaleStore(state => state.language);
    return <Screen {...props} key={language} />;
  }
  LocalizedScreen.displayName = `Localized(${Screen.name})`;
  return LocalizedScreen;
}
