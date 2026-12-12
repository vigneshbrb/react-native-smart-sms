import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {useScheme} from '../theme/ThemeProvider';
import {MIN_TOUCH, SPACE, TYPE} from '../theme/tokens';
import {formatAmount, type TxnNote} from '../util/money';

// Amber reads as "check this", not "error"; Material has no warning role, so these are fixed tones.
const AMBER = {light: {bg: '#FFE08A', fg: '#3D2E00'}, dark: {bg: '#5C4300', fg: '#FFE08A'}};

type Chip = {label: string; a11y: string; target: string; tone: 'warn' | 'info'};

/** The flags of one transaction, as chips: possible duplicate, sent again, reversed. */
export function txnChips(note: TxnNote): Chip[] {
  const {txn} = note;
  const amt = formatAmount(txn.amount, txn.currency);
  const chips: Chip[] = [];
  for (const target of note.duplicates) {
    chips.push({
      label: `Possible duplicate ${txn.direction}`, tone: 'warn', target,
      a11y: `Possible duplicate ${txn.direction}: ${amt} moved twice. Shows the other alert.`,
    });
  }
  if (note.resentOf) chips.push({label: 'Same alert sent again', tone: 'info', target: note.resentOf, a11y: 'The bank sent this alert again; it is the same transaction. Shows the first alert.'});
  if (note.reversedBy) chips.push({label: `Reversed · ${amt} back`, tone: 'info', target: note.reversedBy, a11y: `Reversed: ${amt} came back. Shows the refund.`});
  if (note.reverses) chips.push({label: 'Refund of an earlier debit', tone: 'info', target: note.reverses, a11y: `Refund of an earlier ${amt} debit. Shows that debit.`});
  return chips;
}

/** Chips under a transaction bubble; a tap scrolls to the related alert. */
export function TxnFlags({note, onJump, testID}: {note: TxnNote; onJump: (key: string) => void; testID?: string}) {
  const {scheme, dark} = useScheme();
  const chips = txnChips(note);
  if (!chips.length) return null;
  const amber = AMBER[dark ? 'dark' : 'light'];
  return (
    <View style={styles.row} testID={testID}>
      {chips.map(c => (
        <Pressable key={`${c.label}${c.target}`} onPress={() => onJump(c.target)} accessibilityRole="button" accessibilityLabel={c.a11y}
          style={styles.touch} hitSlop={4} testID={testID && `${testID}-${c.tone}`}>
          <View style={[styles.chip, c.tone === 'warn' ? {backgroundColor: amber.bg} : {backgroundColor: scheme.surfaceContainerHigh}]}>
            <Text style={[TYPE.labelMedium, {color: c.tone === 'warn' ? amber.fg : scheme.onSurfaceVariant}]}>
              {c.tone === 'warn' ? '⚠ ' : ''}{c.label}
            </Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

/** "Today · 2 debits ₹2,450 · 1 credit ₹500", centred above a day's transactions. */
export function DaySummary({day, text, testID}: {day: string; text: string; testID?: string}) {
  const {scheme} = useScheme();
  return (
    <View style={styles.summary} accessible accessibilityRole="header" accessibilityLabel={`${day}: ${text}`} testID={testID}>
      <Text style={[TYPE.labelMedium, {color: scheme.onSurfaceVariant}]}>
        <Text style={{color: scheme.onSurface}}>{day}</Text> · {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.xs, paddingHorizontal: 12, marginTop: -2, marginBottom: 2},
  touch: {minHeight: MIN_TOUCH, justifyContent: 'center'},
  chip: {borderRadius: 12, paddingHorizontal: SPACE.md, paddingVertical: 6},
  summary: {alignItems: 'center', paddingVertical: SPACE.sm, paddingHorizontal: SPACE.lg},
});
