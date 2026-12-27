import { describe, expect, it } from 'vitest';
import { isIncomingStatus } from './status-updates.js';

const key = (remoteJid: string, fromMe = false) => ({ id: 'MSG_1', remoteJid, fromMe });

describe('incoming status updates', () => {
  it('recognises personal, group and channel statuses', () => {
    expect(isIncomingStatus({ key: key('status@broadcast') })).toBe(true);
    expect(isIncomingStatus({ key: key('120363000000000000@g.us'), statusKind: 'group' })).toBe(true);
    expect(isIncomingStatus({ key: key('120363000000000000@newsletter'), statusKind: 'channel' })).toBe(true);
  });

  it('keeps ordinary messages and statuses we posted', () => {
    expect(isIncomingStatus({ key: key('3725550100@s.whatsapp.net') })).toBe(false);
    expect(isIncomingStatus({ key: key('120363000000000000@g.us') })).toBe(false);
    expect(isIncomingStatus({ key: key('status@broadcast', true), statusKind: 'personal' })).toBe(false);
  });
});
