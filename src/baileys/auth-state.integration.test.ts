import { randomUUID } from 'node:crypto';
import type { SignalDataSet } from 'baileys';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../db/prisma.js';
import { id } from '../ids.js';
import { createPostgresAuthState } from './auth-state.js';
import { messageContentForKey } from './stored-message.js';

const suite = describe.skipIf(process.env.RUN_DATABASE_TESTS !== '1');
const suffix = randomUUID();
const userId = `test_user_${suffix}`;
const tenantId = `test_tenant_${suffix}`;
const accountId = id('wa');
const otherAccountId = id('wa');

const preKeys = (count: number): SignalDataSet => ({
  'pre-key': Object.fromEntries(Array.from({ length: count }, (_, index) => [
    String(index + 1), { public: new Uint8Array(32).fill(index % 256), private: new Uint8Array(32).fill(1) },
  ])),
});

suite('Signal key store against Postgres', () => {
  beforeAll(async () => {
    await prisma.user.create({ data: { id: userId, name: 'Auth Test', email: `${suffix}@example.test`, emailVerified: true } });
    await prisma.tenant.create({ data: { id: tenantId, ownerUserId: userId, name: 'Auth Test' } });
    for (const account of [accountId, otherAccountId]) {
      await prisma.whatsAppAccount.create({ data: { id: account, tenantId, displayName: 'Auth Test' } });
    }
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { id: userId } });
    await prisma.$disconnect();
  });

  it('stores a full pre-key batch and reads the bytes back', async () => {
    const { state } = await createPostgresAuthState(accountId);
    await state.keys.set(preKeys(812));
    const read = await state.keys.get('pre-key', ['1', '300', '812']);
    expect(Object.keys(read).sort()).toEqual(['1', '300', '812']);
    expect(Buffer.from(read['300']!.public).equals(Buffer.alloc(32, 299 % 256))).toBe(true);
  });

  it('overwrites, deletes and inserts in one call', async () => {
    const { state } = await createPostgresAuthState(accountId);
    await state.keys.set({ session: { a: new Uint8Array([1]), b: new Uint8Array([2]) } });
    await state.keys.set({ session: { a: new Uint8Array([9]), b: null, c: new Uint8Array([3]) }, 'lid-mapping': { x: 'y' } });
    const read = await state.keys.get('session', ['a', 'b', 'c']);
    expect(Object.fromEntries(Object.entries(read).map(([key, value]) => [key, [...value]]))).toEqual({ a: [9], c: [3] });
    expect(await state.keys.get('lid-mapping', ['x'])).toEqual({ x: 'y' });
  });

  it('survives concurrent writes to the same keys', async () => {
    const { state } = await createPostgresAuthState(accountId);
    await Promise.all(Array.from({ length: 6 }, () => state.keys.set(preKeys(200))));
    expect(Object.keys(await state.keys.get('pre-key', ['1', '200']))).toHaveLength(2);
  });

  it('lists every id of one type, across pages, for this account only', async () => {
    const { state } = await createPostgresAuthState(accountId);
    const other = await createPostgresAuthState(otherAccountId);
    const secret = { secret: new Uint8Array(32) } as never;
    const ids = Array.from({ length: 2_300 }, (_, index) => `chat_sender_${index}`);
    await state.keys.set({ 'message-secret': Object.fromEntries(ids.map((key) => [key, secret])) });
    await other.state.keys.set({ 'message-secret': { elsewhere: secret } });
    const listed: string[] = [];
    for await (const key of state.keys.listIds!('message-secret')) listed.push(key);
    expect(listed.sort()).toEqual(ids.sort());
  });

  it('answers getMessage only when the direction matches the key', async () => {
    const remoteJid = '3725550100@s.whatsapp.net';
    await prisma.whatsAppMessage.createMany({
      data: (['inbound', 'outbound'] as const).map((direction) => ({
        id: id('msg'), accountId, whatsappMessageId: `${direction}_${suffix}`, chatJid: remoteJid, direction,
        messageType: 'conversation', text: direction, payload: { message: { conversation: direction } },
      })),
    });
    const ask = (direction: string, fromMe: boolean) =>
      messageContentForKey(prisma, accountId, { id: `${direction}_${suffix}`, remoteJid, fromMe });
    expect((await ask('outbound', true))?.conversation).toBe('outbound');
    expect((await ask('inbound', false))?.conversation).toBe('inbound');
    expect(await ask('inbound', true)).toBeUndefined();
    expect(await ask('outbound', false)).toBeUndefined();
  });
});
