import type {Message} from '../data/types';

/** Pure helpers for message selection actions and replies (unit tested). */

/** The selected messages among [loaded] (newest first, as the list holds them), oldest first. */
export function selectedInOrder(loaded: readonly Message[], keys: ReadonlySet<string>, key: (m: Message) => string): Message[] {
  return loaded.filter(m => keys.has(key(m))).reverse();
}

/** Text for Copy / Share / Forward: one message as is, several separated by a blank line, oldest first. */
export function joinBodies(msgs: readonly Pick<Message, 'body'>[]): string {
  return msgs.map(m => m.body).filter(Boolean).join('\n\n');
}

/** Short one-line excerpt of the message being replied to. */
export function replySnippet(body: string, max = 40): string {
  const line = body.replace(/\s+/g, ' ').trim();
  return line.length > max ? `${line.slice(0, max - 1).trimEnd()}…` : line;
}

/**
 * SMS carries no reply metadata, so a reply starts with a short quote line the other person can see:
 * "> Are you coming?\nYes, 10 min". Without a quoted message the text is sent unchanged.
 */
export function quoteReply(quoted: string | undefined, text: string): string {
  if (!quoted) return text;
  const snip = replySnippet(quoted);
  return snip ? `> ${snip}\n${text}` : text;
}

/** "Received" / "Sent" / "Not sent"… for Message details. */
export function statusLabel(m: Pick<Message, 'type' | 'state'>): string {
  if (m.type === 1) return 'Received';
  return {received: 'Received', sending: 'Sending', sent: 'Sent', delivered: 'Delivered', failed: 'Not sent'}[m.state];
}

/** Lines for the Message details dialog. */
export function messageDetails(m: Message, contactName: string, fmt: (ts: number) => string): {label: string; value: string}[] {
  const mine = m.type !== 1;
  const who = contactName && contactName !== m.address ? `${contactName} (${m.address})` : m.address;
  return [
    {label: 'Type', value: m.isMms ? 'Multimedia message (MMS)' : 'Text message (SMS)'},
    {label: mine ? 'To' : 'From', value: who},
    {label: mine ? 'Sent' : 'Received', value: fmt(m.date)},
    {label: 'Status', value: statusLabel(m)},
  ];
}
