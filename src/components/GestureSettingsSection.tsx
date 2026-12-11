import React, {useState} from 'react';
import {ScrollView, StyleSheet, useWindowDimensions, View} from 'react-native';
import {Button, Dialog, List, Portal, RadioButton, Switch} from 'react-native-paper';
import {useScheme} from '../theme/ThemeProvider';
import {MAX_FONT_MULTIPLIER, MIN_TOUCH, SPACE} from '../theme/tokens';
import type {BubbleSwipe, InboxSwipe} from '../data/types';
import {
  BUBBLE_SWIPES, BUBBLE_SWIPE_HINT, INBOX_SWIPES, INBOX_SWIPE_HINT, SWIPE_LABEL, saveGesture, swipeLook, useGestures,
} from '../util/gestures';
import {Icon} from './Icon';

type Key = 'swipeLeft' | 'swipeRight' | 'bubbleSwipeRight';
type Action = InboxSwipe | BubbleSwipe;

const ROWS: {key: Key; title: string; options: Action[]; hints: Partial<Record<Action, string>>}[] = [
  {key: 'swipeRight', title: 'Swipe right on a conversation', options: INBOX_SWIPES, hints: INBOX_SWIPE_HINT},
  {key: 'swipeLeft', title: 'Swipe left on a conversation', options: INBOX_SWIPES, hints: INBOX_SWIPE_HINT},
  {key: 'bubbleSwipeRight', title: 'Swipe right on a message', options: BUBBLE_SWIPES, hints: BUBBLE_SWIPE_HINT},
];

/** A miniature of what the swipe reveals: its colour and icon (an empty outline for None). */
function Swatch({action}: {action: Action}) {
  const {scheme} = useScheme();
  const look = swipeLook(action, scheme);
  return (
    <View testID={`swatch-${action}`} importantForAccessibility="no-hide-descendants"
      style={[styles.swatch, look && {backgroundColor: look.color},
        // None and Reply are about as pale as the dialog behind them, so they get an outline.
        (!look || action === 'reply') && {borderWidth: 1, borderColor: scheme.outlineVariant}]}>
      {look && <Icon name={look.icon} size={20} color={look.onColor} />}
    </View>
  );
}

/** Settings → Gestures. */
export function GestureSettingsSection() {
  const g = useGestures();
  const {height} = useWindowDimensions();
  const [open, setOpen] = useState<Key>();
  const row = ROWS.find(r => r.key === open);
  const on = g.swipeEnabled;

  const choose = (key: Key, value: Action) => {
    saveGesture(key, value as never); // each row only offers its own key's values
    setOpen(undefined);
  };

  return (
    <List.Section title="Gestures">
      <List.Item title="Swipe actions" description="Swipe conversations and messages. TalkBack actions work either way."
        descriptionNumberOfLines={3} titleNumberOfLines={2} testID="gesture-master"
        onPress={() => saveGesture('swipeEnabled', !on)} accessibilityRole="switch" accessibilityState={{checked: on}}
        right={() => (
          <View importantForAccessibility="no-hide-descendants">
            <Switch value={on} onValueChange={v => saveGesture('swipeEnabled', v)} />
          </View>
        )} />
      {ROWS.map(r => {
        const value = g[r.key];
        return (
          <List.Item key={r.key} testID={`gesture-${r.key}`} title={r.title} titleNumberOfLines={3}
            description={`${SWIPE_LABEL[value]}. ${r.hints[value]}`} descriptionNumberOfLines={6}
            titleMaxFontSizeMultiplier={MAX_FONT_MULTIPLIER} descriptionMaxFontSizeMultiplier={MAX_FONT_MULTIPLIER}
            disabled={!on} onPress={() => setOpen(r.key)} style={on ? styles.item : [styles.item, styles.off]}
            accessibilityRole="button" accessibilityState={{disabled: !on}}
            accessibilityLabel={`${r.title}: ${SWIPE_LABEL[value]}. ${r.hints[value]}`}
            right={() => <Swatch action={value} />} />
        );
      })}

      <Portal>
        <Dialog visible={!!row} onDismiss={() => setOpen(undefined)} testID="gesture-dialog">
          <Dialog.Title>{row?.title}</Dialog.Title>
          {/* Capped so large text scrolls the choices instead of pushing Cancel off the screen. */}
          <Dialog.ScrollArea style={[styles.scrollArea, {maxHeight: height * 0.6}]}>
            <ScrollView accessibilityRole="radiogroup">
              {row?.options.map(o => {
                const checked = g[row.key] === o;
                return (
                  <List.Item key={o} testID={`choice-${o}`} title={SWIPE_LABEL[o]} description={row.hints[o]}
                    descriptionNumberOfLines={6} titleNumberOfLines={2}
                    titleMaxFontSizeMultiplier={MAX_FONT_MULTIPLIER} descriptionMaxFontSizeMultiplier={MAX_FONT_MULTIPLIER}
                    onPress={() => choose(row.key, o)} style={styles.choice}
                    accessibilityRole="radio" accessibilityState={{checked}} accessibilityLabel={`${SWIPE_LABEL[o]}. ${row.hints[o]}`}
                    left={() => (
                      <View style={styles.radio} importantForAccessibility="no-hide-descendants" pointerEvents="none">
                        <RadioButton.Android value={o} status={checked ? 'checked' : 'unchecked'} />
                      </View>
                    )}
                    right={() => <Swatch action={o} />} />
                );
              })}
            </ScrollView>
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button onPress={() => setOpen(undefined)} contentStyle={styles.dialogBtn}>Cancel</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </List.Section>
  );
}

const styles = StyleSheet.create({
  item: {minHeight: MIN_TOUCH},
  off: {opacity: 0.38},
  swatch: {width: 48, height: 36, borderRadius: SPACE.sm, alignItems: 'center', justifyContent: 'center', alignSelf: 'center'},
  scrollArea: {paddingHorizontal: 0},
  choice: {paddingHorizontal: SPACE.lg, minHeight: 56},
  radio: {justifyContent: 'center'},
  dialogBtn: {minHeight: MIN_TOUCH},
});
