import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatAreaM2, formatNip, formatPhone, formatRooms, phoneHref } from '../src/lib/format.ts';

test('formats area with two decimal places', () => {
  assert.equal(formatAreaM2(119.4), '119,40');
  assert.equal(formatAreaM2(120), '120,00');
});

test('formats Polish phone numbers with the +48 prefix', () => {
  assert.equal(formatPhone('600000000'), '+48 600 000 000');
  assert.equal(formatPhone('+48500111222'), '+48 500 111 222');
  assert.equal(formatPhone('48 500-111-222'), '+48 500 111 222');
  assert.equal(formatPhone('481234567'), '+48 481 234 567');
});

test('leaves unrecognised phone numbers as entered', () => {
  assert.equal(formatPhone(' +44 20 7946 0958 '), '+44 20 7946 0958');
});

test('builds tel links with a country code', () => {
  assert.equal(phoneHref('600 000 000'), 'tel:+48600000000');
  assert.equal(phoneHref('+48 600 000 000'), 'tel:+48600000000');
});

test('groups NIP digits', () => {
  assert.equal(formatNip('1234567890'), '123 456 78 90');
});

test('declines the Polish word for rooms', () => {
  assert.deepEqual([1, 4, 5].map(formatRooms), ['1 pokój', '4 pokoje', '5 pokoi']);
});
