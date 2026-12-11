import React, {useState} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {Button, Dialog, Portal} from 'react-native-paper';
import {useScheme} from '../theme/ThemeProvider';
import {MAX_FONT_MULTIPLIER, MIN_TOUCH, SPACE, TYPE} from '../theme/tokens';
import {SIM_PROBLEM, simLabel, simSlot, simTitle, type useSims} from '../util/sims';
import type {Sim} from '../data/types';
import {Icon} from './Icon';

type Props = {choice: ReturnType<typeof useSims>};

const optionLabel = (s: Sim) => [simLabel(s), s.number, SIM_PROBLEM[s.status]].filter(Boolean).join(', ');

/** Compact "which SIM" button beside Send. Renders nothing unless two or more SIMs are active. */
export function SimSelector({choice}: Props) {
  const {scheme} = useScheme();
  const [open, setOpen] = useState(false);
  const {selected, sims, pick, refresh} = choice;
  if (!selected) return null;
  const title = simTitle(selected);
  return (
    <>
      <Pressable
        onPress={() => { refresh(); setOpen(true); }}
        accessibilityRole="button"
        accessibilityLabel={`Sending SIM: ${optionLabel(selected)}`}
        accessibilityHint="Chooses which SIM sends"
        testID="sim-selector"
        android_ripple={{color: scheme.onSurface + '1F'}}
        style={[styles.button, {backgroundColor: scheme.surfaceContainerHigh}]}>
        <View style={styles.row}>
          <View style={[styles.dot, {backgroundColor: selected.color}]} />
          <Text style={[TYPE.labelLarge, {color: selected.status === 'READY' ? scheme.onSurface : scheme.error}]} numberOfLines={1}
            maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}>
            {simSlot(selected)}
          </Text>
        </View>
        {!!title && (
          <Text style={[TYPE.labelSmall, {color: scheme.onSurfaceVariant}]} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}>
            {title}
          </Text>
        )}
      </Pressable>
      <Portal>
        <Dialog visible={open} onDismiss={() => setOpen(false)} testID="sim-dialog">
          <Dialog.Title>Send with</Dialog.Title>
          <Dialog.ScrollArea style={styles.area}>
            {sims.map(s => {
              const disabled = s.status !== 'READY';
              const checked = s.subId === selected.subId;
              const detail = disabled ? `Unavailable: ${SIM_PROBLEM[s.status]}` : s.number;
              return (
                <Pressable
                  key={s.subId}
                  onPress={() => { pick(s.subId); setOpen(false); }}
                  disabled={disabled}
                  accessibilityRole="radio"
                  accessibilityState={{checked, disabled}}
                  accessibilityLabel={optionLabel(s)}
                  testID={`sim-option-${s.slot + 1}`}
                  android_ripple={{color: scheme.onSurface + '1F'}}
                  style={styles.option}>
                  <View style={[styles.dot, {backgroundColor: s.color}, disabled && styles.faded]} />
                  <View style={styles.flex}>
                    <Text style={[TYPE.bodyLarge, {color: disabled ? scheme.onSurfaceVariant : scheme.onSurface}]} maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}>
                      {[simSlot(s), simTitle(s)].filter(Boolean).join(' · ')}
                    </Text>
                    {!!detail && (
                      <Text style={[TYPE.bodyMedium, {color: disabled ? scheme.error : scheme.onSurfaceVariant}]} maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}>
                        {detail}
                      </Text>
                    )}
                  </View>
                  {checked && <Icon name="check" size={24} color={scheme.primary} />}
                </Pressable>
              );
            })}
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button onPress={() => setOpen(false)} contentStyle={styles.minTouch}>Cancel</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </>
  );
}

/** Why a SIM was swapped or sending is off; announced by TalkBack when it appears. */
export function SimNote({choice}: Props) {
  const {scheme} = useScheme();
  if (!choice.note) return null;
  return (
    <Text style={[TYPE.bodyMedium, styles.note, {color: scheme.error}]} accessibilityLiveRegion="polite" testID="sim-note"
      maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}>
      {choice.note}
    </Text>
  );
}

const styles = StyleSheet.create({
  button: {minWidth: MIN_TOUCH, minHeight: MIN_TOUCH, maxWidth: 104, borderRadius: SPACE.md, paddingHorizontal: SPACE.sm,
    paddingVertical: SPACE.xs, alignItems: 'center', justifyContent: 'center'},
  row: {flexDirection: 'row', alignItems: 'center', gap: SPACE.xs},
  dot: {width: 10, height: 10, borderRadius: 5},
  faded: {opacity: 0.4},
  flex: {flex: 1},
  area: {paddingHorizontal: 0},
  option: {flexDirection: 'row', alignItems: 'center', gap: SPACE.lg, minHeight: MIN_TOUCH + SPACE.md, paddingHorizontal: SPACE.xl, paddingVertical: SPACE.sm},
  note: {paddingHorizontal: SPACE.lg, paddingTop: SPACE.xs},
  minTouch: {minHeight: MIN_TOUCH},
});
