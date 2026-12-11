import React from 'react';
import {StyleSheet} from 'react-native';
import {Snackbar} from 'react-native-paper';
import {SPACE} from '../theme/tokens';

/** "3 messages deleted · Undo". Visibility and timing come from useDeferredDelete. */
export function UndoSnackbar({visible, label, onUndo, onDismiss, bottom = 0}: {
  visible: boolean; label: string; onUndo: () => void; onDismiss: () => void; bottom?: number;
}) {
  return (
    <Snackbar visible={visible} onDismiss={onDismiss} duration={Number.MAX_SAFE_INTEGER} testID="undo-snackbar"
      action={{label: 'Undo', onPress: onUndo, accessibilityLabel: `Undo. ${label}`, contentStyle: styles.action}}
      wrapperStyle={{bottom}} style={styles.bar} accessibilityLiveRegion="polite">
      {label}
    </Snackbar>
  );
}

const styles = StyleSheet.create({
  bar: {marginHorizontal: SPACE.md},
  action: {minHeight: 48},
});
