import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {useScheme} from '../theme/ThemeProvider';
import {MIN_TOUCH, SPACE, TYPE} from '../theme/tokens';
import {plural} from '../util/selection';

/** "+N similar" / "Hide N similar": expands or collapses a run of similar messages in place. */
export function SimilarToggle({hidden, expanded, onPress, testID}: {hidden: number; expanded: boolean; onPress: () => void; testID?: string}) {
  const {scheme} = useScheme();
  const label = expanded ? `Hide ${plural(hidden, 'similar message')}` : `+${hidden} similar`;
  return (
    <Pressable onPress={onPress} testID={testID} accessibilityRole="button" accessibilityState={{expanded}}
      accessibilityLabel={expanded ? label : `Show ${plural(hidden, 'more similar message')}`}
      style={styles.toggle} hitSlop={4}>
      <View style={[styles.chip, {backgroundColor: scheme.secondaryContainer}]}>
        <Text style={[TYPE.labelMedium, {color: scheme.onSecondaryContainer}]}>{label}</Text>
      </View>
    </Pressable>
  );
}

/**
 * A collapsed group: the newest message (children) shown as the top card of a small stack, with the toggle above it,
 * where the older messages would be.
 */
export function CollapsedGroup({count, onExpand, children, testID}: {count: number; onExpand: () => void; children: React.ReactNode; testID?: string}) {
  const {scheme} = useScheme();
  return (
    <View testID={testID}>
      <SimilarToggle hidden={count - 1} expanded={false} onPress={onExpand} testID={testID && `${testID}-toggle`} />
      <View style={styles.stack} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <View style={[styles.edge, styles.edgeBack, {backgroundColor: scheme.surfaceContainer}]} />
        <View style={[styles.edge, {backgroundColor: scheme.surfaceContainerHigh, opacity: 0.6}]} />
      </View>
      {children}
    </View>
  );
}

/** A message of an expanded group, marked with a rail so the run reads as one unit. */
export function GroupedMessage({children}: {children: React.ReactNode}) {
  const {scheme} = useScheme();
  return <View style={[styles.rail, {borderLeftColor: scheme.outlineVariant}]}>{children}</View>;
}

const styles = StyleSheet.create({
  toggle: {alignSelf: 'flex-start', minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: SPACE.md},
  chip: {borderRadius: 16, paddingHorizontal: SPACE.md, paddingVertical: 6},
  // Two card edges peeking out above the bubble.
  stack: {paddingHorizontal: 12, marginBottom: -2},
  edge: {height: 4, width: '70%', maxWidth: 260, borderTopLeftRadius: 12, borderTopRightRadius: 12, marginLeft: 10},
  edgeBack: {width: '62%', maxWidth: 230, marginLeft: 20},
  rail: {borderLeftWidth: 2, marginLeft: SPACE.sm},
});
