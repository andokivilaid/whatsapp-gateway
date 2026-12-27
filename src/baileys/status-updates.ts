import { isJidStatusBroadcast, type WAMessage } from 'baileys';

export const STATUS_JID = 'status@broadcast';

/**
 * Whether this is someone else's status update (personal, group or channel).
 *
 * Baileys receives and acknowledges these like messages. They are not
 * conversations, so the gateway neither stores nor emits them.
 *
 * Do not use Baileys' `shouldIgnoreJid` for this: it also drops receipts, so
 * contacts who could not decrypt a status WE posted would never get a resend.
 */
export function isIncomingStatus(message: Pick<WAMessage, 'key' | 'statusKind'>): boolean {
  if (message.key.fromMe) return false;
  return Boolean(message.statusKind) || isJidStatusBroadcast(message.key.remoteJid ?? '') === true;
}
