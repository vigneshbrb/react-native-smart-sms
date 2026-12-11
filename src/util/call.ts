import {Linking, ToastAndroid} from 'react-native';
import {isMachineSender} from './format';

/**
 * Calling is offered only for a single personal phone number: never for business/alphanumeric
 * senders, short codes or a conversation that merges several company sender IDs.
 */
export function canCall(address: string, senders: readonly string[] = [address]): boolean {
  return senders.length <= 1 && !isMachineSender(address);
}

/** `tel:` URI with spaces, dashes, dots and brackets removed; a leading + is kept. */
export function dialUri(address: string): string {
  const trimmed = address.trim();
  const plus = trimmed.startsWith('+') ? '+' : '';
  return `tel:${plus}${trimmed.replace(/[^\d]/g, '')}`;
}

/**
 * Opens the default phone app with the number filled in (ACTION_VIEW on a tel: URI resolves to the
 * dialer, like ACTION_DIAL). No CALL_PHONE permission: the user starts the call in their dialer.
 */
export function callNumber(address: string): Promise<void> {
  return Linking.openURL(dialUri(address)).catch(() => {
    ToastAndroid.show('No phone app found', ToastAndroid.SHORT);
  });
}
