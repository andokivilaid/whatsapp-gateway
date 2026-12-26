import { EventEmitter } from 'node:events';
import type { WASocket } from 'baileys';
import { describe, expect, it, vi } from 'vitest';
import { acknowledgeStatusStanzas } from './status-ack.js';

const status = {
  tag: 'status',
  attrs: { id: 'STATUS_1', from: 'status@broadcast', participant: '100000000000000@lid', type: 'media' },
};

function setup(sendMessageAck: (node: unknown) => Promise<void>) {
  const ws = new EventEmitter();
  const onError = vi.fn();
  acknowledgeStatusStanzas({ ws, sendMessageAck } as unknown as WASocket, onError);
  return { ws, onError };
}

const settle = () => new Promise((resolve) => setImmediate(resolve));

describe('status stanza acknowledgement', () => {
  it('acknowledges every status stanza once, without an error code', async () => {
    const ack = vi.fn(async () => {});
    const { ws, onError } = setup(ack);
    ws.emit('CB:status', status);
    await settle();
    expect(ack.mock.calls).toEqual([[status]]);
    expect(onError).not.toHaveBeenCalled();
  });

  it('leaves ordinary messages to Baileys', async () => {
    const ack = vi.fn(async () => {});
    const { ws } = setup(ack);
    ws.emit('CB:message', { tag: 'message', attrs: { id: 'MSG_1' } });
    await settle();
    expect(ack).not.toHaveBeenCalled();
  });

  it('reports a failed acknowledgement instead of crashing the worker', async () => {
    const failure = new Error('Connection Closed');
    const { ws, onError } = setup(async () => { throw failure; });
    ws.emit('CB:status', status);
    await settle();
    expect(onError).toHaveBeenCalledWith(failure);
  });
});
