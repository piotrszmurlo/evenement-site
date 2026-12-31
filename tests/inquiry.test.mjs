import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';
import { onRequestPost } from '../functions/api/kontakt.ts';

const SITE = 'https://example.com';
const env = {
  CLOUDFLARE_ACCOUNT_ID: 'account',
  EMAIL_SENDING_TOKEN: 'token',
  INQUIRY_SENDER: 'form@example.com',
  INQUIRY_RECIPIENT: 'office@example.com',
};
const VALID = { name: 'Jan Kowalski', contact: 'jan@example.com', message: 'Czy dom jest wolny?', unit: 'SP1' };
const DELIVERED = { success: true, errors: [], result: { delivered: ['office@example.com'], queued: [] } };

afterEach(() => mock.restoreAll());

function submit(fields, { origin = SITE, api = DELIVERED } = {}) {
  const send = mock.method(globalThis, 'fetch', async () => Response.json(api));
  const body = new FormData();
  for (const [name, value] of Object.entries(fields)) body.set(name, value);
  const request = new Request(`${SITE}/api/kontakt`, { method: 'POST', body, headers: { Origin: origin } });
  return onRequestPost({ request, env }).then((response) => ({
    status: response.status,
    sent: send.mock.calls.map(({ arguments: [, init] }) => JSON.parse(init.body)),
  }));
}

test('emails the inquiry with the visitor as reply-to', async () => {
  const { status, sent } = await submit(VALID);
  assert.equal(status, 200);
  assert.equal(sent[0].to, 'office@example.com');
  assert.equal(sent[0].reply_to, 'jan@example.com');
  assert.equal(sent[0].subject, 'Zapytanie ze strony o dom SP1');
  assert.match(sent[0].text, /Jan Kowalski[\s\S]*Czy dom jest wolny\?/);
});

test('accepts a phone number and sets no reply-to', async () => {
  const { status, sent } = await submit({ ...VALID, contact: '+48 600 000 000' });
  assert.equal(status, 200);
  assert.equal('reply_to' in sent[0], false);
});

test('drops a malformed house number but keeps the inquiry', async () => {
  const { sent } = await submit({ ...VALID, unit: 'SP1\r\nBcc: x@example.com' });
  assert.equal(sent[0].subject, 'Zapytanie ze strony');
});

for (const [reason, fields] of Object.entries({
  'an unreachable contact': { ...VALID, contact: '123' },
  'a missing message': { ...VALID, message: ' ' },
  'an oversized message': { ...VALID, message: 'a'.repeat(3001) },
  'a filled honeypot': { ...VALID, dodatkowe_pole: 'spam' },
})) {
  test(`rejects ${reason} without sending`, async () => {
    const { status, sent } = await submit(fields);
    assert.equal(status, 400);
    assert.equal(sent.length, 0);
  });
}

test('rejects submissions from another site', async () => {
  const { status, sent } = await submit(VALID, { origin: 'https://other.example' });
  assert.equal(status, 403);
  assert.equal(sent.length, 0);
});

test('reports a failure when the email is not accepted', async () => {
  mock.method(console, 'error', () => {});
  const refused = { success: false, errors: [{ code: 10102, message: 'forbidden' }], result: null };
  const bounced = { success: true, errors: [], result: { delivered: [], queued: [] } };
  assert.equal((await submit(VALID, { api: refused })).status, 502);
  mock.restoreAll();
  mock.method(console, 'error', () => {});
  assert.equal((await submit(VALID, { api: bounced })).status, 502);
});
