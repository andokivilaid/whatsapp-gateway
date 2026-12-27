import {
  BufferJSON,
  initAuthCreds,
  type AuthenticationCreds,
  type AuthenticationState,
  type SignalDataSet,
  type SignalDataTypeMap,
} from 'baileys';
import type { Prisma } from '@prisma/client';
import { decryptJson, encryptJson } from '../crypto.js';
import { prisma } from '../db/prisma.js';

const LIST_PAGE_SIZE = 1_000;

function encode(value: unknown): string {
  return encryptJson(JSON.stringify(value, BufferJSON.replacer));
}

function decode<T>(value: string): T {
  return JSON.parse(decryptJson<string>(value), BufferJSON.reviver) as T;
}

export async function createPostgresAuthState(accountId: string): Promise<{
  state: AuthenticationState;
  saveCreds: () => Promise<void>;
  clear: () => Promise<void>;
}> {
  const stored = await prisma.whatsAppAuthCredential.findUnique({ where: { accountId } });
  const creds = stored ? decode<AuthenticationCreds>(stored.encryptedCredentials) : initAuthCreds();

  const saveCreds = async () => {
    await prisma.whatsAppAuthCredential.upsert({
      where: { accountId },
      create: { accountId, encryptedCredentials: encode(creds) },
      update: { encryptedCredentials: encode(creds), version: { increment: 1 } },
    });
  };

  if (!stored) await saveCreds();

  const keys: AuthenticationState['keys'] = {
    get: async <T extends keyof SignalDataTypeMap>(type: T, ids: string[]) => {
      if (ids.length === 0) return {};
      const result = await prisma.whatsAppSignalKey.findMany({
        where: { accountId, keyType: type, keyId: { in: ids } },
      });
      return Object.fromEntries(result.map((row) => [row.keyId, decode<SignalDataTypeMap[T]>(row.encryptedValue)])) as {
        [id: string]: SignalDataTypeMap[T];
      };
    },
    // Baileys writes up to 812 pre-keys at once, plus a message secret for every
    // message of a history sync. One statement per batch keeps that well inside
    // the transaction timeout; a statement per key does not.
    set: async (data: SignalDataSet) => {
      const upserts: { type: string; id: string; value: string }[] = [];
      const deletes: { keyType: string; keyId: { in: string[] } }[] = [];
      for (const [type, values] of Object.entries(data)) {
        const removed: string[] = [];
        for (const [keyId, value] of Object.entries(values ?? {})) {
          if (value === null) removed.push(keyId);
          else upserts.push({ type, id: keyId, value: encode(value) });
        }
        if (removed.length > 0) deletes.push({ keyType: type, keyId: { in: removed } });
      }
      const statements: Prisma.PrismaPromise<unknown>[] = deletes.map((where) =>
        prisma.whatsAppSignalKey.deleteMany({ where: { accountId, ...where } }));
      if (upserts.length > 0) {
        // Ordered, so two overlapping writes lock rows in the same sequence.
        statements.push(prisma.$executeRaw`
          INSERT INTO "whatsapp_signal_keys" ("accountId", "keyType", "keyId", "encryptedValue", "updatedAt")
          SELECT ${accountId}, "type", "id", "value", now() AT TIME ZONE 'utc'
          FROM unnest(
            ${upserts.map((row) => row.type)}::text[],
            ${upserts.map((row) => row.id)}::text[],
            ${upserts.map((row) => row.value)}::text[]
          ) AS rows("type", "id", "value")
          ORDER BY "type", "id"
          ON CONFLICT ("accountId", "keyType", "keyId")
          DO UPDATE SET "encryptedValue" = EXCLUDED."encryptedValue", "updatedAt" = EXCLUDED."updatedAt"`);
      }
      if (statements.length > 0) await prisma.$transaction(statements);
    },
    // Lets Baileys find and delete the message secrets of a deleted chat.
    listIds: async function* (type) {
      let after = '';
      for (;;) {
        const rows = await prisma.whatsAppSignalKey.findMany({
          where: { accountId, keyType: type, keyId: { gt: after } },
          orderBy: { keyId: 'asc' },
          take: LIST_PAGE_SIZE,
          select: { keyId: true },
        });
        for (const row of rows) yield row.keyId;
        const last = rows.at(-1);
        if (!last || rows.length < LIST_PAGE_SIZE) return;
        after = last.keyId;
      }
    },
    clear: async () => {
      await prisma.whatsAppSignalKey.deleteMany({ where: { accountId } });
    },
  };

  return {
    state: { creds, keys },
    saveCreds,
    clear: async () => {
      await prisma.$transaction([
        prisma.whatsAppAuthCredential.deleteMany({ where: { accountId } }),
        prisma.whatsAppSignalKey.deleteMany({ where: { accountId } }),
      ]);
    },
  };
}
