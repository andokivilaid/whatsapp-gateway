import type { WASocket } from 'baileys';

type StatusSocket = Pick<WASocket, 'sendMessageAck'> & { ws: Pick<WASocket['ws'], 'on'> };

/**
 * Acknowledges contacts' status updates.
 *
 * WhatsApp delivers them as a top-level `<status>` stanza that Baileys
 * 7.0.0-rc13 has no handler for. An unacknowledged one makes the server close
 * the socket with `stream:error <ack class="status">` 50 minutes later, then
 * redeliver it on the next connection, so the drop repeats indefinitely.
 *
 * Acknowledge only: status updates are not stored or emitted as messages.
 *
 * Remove when upgrading to a Baileys release that handles `<status>` itself
 * (WhiskeySockets/Baileys#2958), or each one is acknowledged twice.
 */
export function acknowledgeStatusStanzas(socket: StatusSocket, onError: (error: unknown) => void): void {
  socket.ws.on('CB:status', (node: Parameters<WASocket['sendMessageAck']>[0]) => {
    void Promise.resolve()
      .then(() => socket.sendMessageAck(node))
      .catch(onError);
  });
}
