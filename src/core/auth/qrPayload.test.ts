import test from 'node:test';
import assert from 'node:assert/strict';
import {encodeIFPQrPayload, parseIFPQrOrPinInput} from './qrPayload';

test('encodes and parses valid SapaDidik IFP QR payload', () => {
  const token = 'a1b2c3d4e5f60718293a4b5c6d7e8f90';
  const encoded = encodeIFPQrPayload(token, '482910');
  const parsed = parseIFPQrOrPinInput(encoded);
  assert.deepEqual(parsed, {qrToken: token, pinCode: '482910'});
});

test('parses manual 6-digit PIN with optional spaces or dashes', () => {
  assert.deepEqual(parseIFPQrOrPinInput('482910'), {pinCode: '482910'});
  assert.deepEqual(parseIFPQrOrPinInput('482 910'), {pinCode: '482910'});
  assert.deepEqual(parseIFPQrOrPinInput('482-910'), {pinCode: '482910'});
});

test('rejects unsafe schemes and malformed PINs', () => {
  assert.equal(parseIFPQrOrPinInput('javascript:alert(1)'), null);
  assert.equal(parseIFPQrOrPinInput('https://evil.example/?pin=123456'), null);
  assert.equal(parseIFPQrOrPinInput('12345'), null);
  assert.equal(parseIFPQrOrPinInput(''), null);
});
