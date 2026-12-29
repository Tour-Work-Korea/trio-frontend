import React from 'react';
import {View} from 'react-native';
import SkeletonLayout, {
  Line,
  Copy,
  Repeat,
} from '@screens/_components/SkeletonLayout';

export default function ScreenSkeleton({title, layout}) {
  return (
    <SkeletonLayout title={title}>
      <View style={layout.eventSection}>
        <View style={layout.sectionDescription}>
          <Line width="24%" height={18} />
          <Line width="65%" height={14} style={{marginTop: 6}} />
        </View>
        <View style={layout.eventList}>
          <Repeat count={1}>
            {() => (
              <View style={layout.eventGroup}>
                <View style={layout.eventHost}>
                  <Line width="55%" height={18} />
                </View>
                <View style={[layout.partyCard, layout.eventCard, layout.dateEventCard]}>
                  <View style={layout.dateEventPhoto}>
                    <Line width="100%" height="100%" style={layout.dateEventImage} />
                  </View>
                  <View style={[layout.partyInfo, layout.eventPartyInfo, layout.dateEventInfo]}>
                    <View style={layout.partyTopInfo}>
                      <Line width="80%" height={18} />
                      <Line width="60%" height={12} />
                      <View style={[layout.eventMetaGroup, layout.dateEventMetaGroup]}>
                        <Line width="40%" height={16} />
                        <Line width="54%" height={16} />
                      </View>
                    </View>
                    <View style={layout.eventFooter}>
                      <Line width="28%" height={14} />
                      <View style={[layout.partyDetailsButton, layout.eventDetailsButton]}>
                        <Line width={62} height={12} />
                      </View>
                    </View>
                  </View>
                </View>
              </View>
            )}
          </Repeat>
        </View>
      </View>
      <Repeat count={2}>
        {() => (
          <View style={layout.guesthouseSection}>
            <View style={layout.guesthouseTitleRow}>
              <Line width="55%" height={18} />
              <Line width="20%" height={12} />
            </View>
            <View style={layout.partyList}>
              <Repeat count={2}>
                {() => (
                  <View style={layout.partyCard}>
                    <Line style={layout.partyThumb} />
                    <View style={layout.partyInfo}>
                      <Copy />
                      <View style={layout.groupedPartyPriceRow}>
                        <Line width={54} height={14} />
                      </View>
                    </View>
                  </View>
                )}
              </Repeat>
            </View>
          </View>
        )}
      </Repeat>
    </SkeletonLayout>
  );
}
