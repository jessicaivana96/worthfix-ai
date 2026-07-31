import test from 'node:test';
import assert from 'node:assert/strict';
import { extractDeviceLabelFromText } from './device.js';

test('extracts a model label from OCR text', () => {
  const text = `HP EliteBook 840 G7\nProduct Name: Laptop\nSerial: 12345`;
  assert.equal(extractDeviceLabelFromText(text), 'HP EliteBook 840 G7');
});

test('falls back to a generic device label when the text is unclear', () => {
  const text = `Some faded sticker text\nnot enough detail`;
  assert.equal(extractDeviceLabelFromText(text), '');
});
