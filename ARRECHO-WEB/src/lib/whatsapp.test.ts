import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeWhatsAppNumber,
  isWhatsAppConfigured,
  whatsappUrl,
  productInquiry,
} from './whatsapp';
import { totes } from '../data/store';

test('normalizes the store international number and rejects incomplete contacts', () => {
  assert.equal(normalizeWhatsAppNumber('+593 98 284 7991'), '593982847991');
  assert.equal(isWhatsAppConfigured(''), false);
  assert.equal(whatsappUrl('Hola', ''), '');
  assert.equal(whatsappUrl('Hola', '0982847991'), '');
  assert.equal(whatsappUrl('Hola', 'phone593982847991'), '');
});
test('direct purchase links preserve Spanish, punctuation and line breaks', () => {
  const message = '¡Hola! Quiero ¡Qué bestia!\nNombre: Ana & José ☀';
  const url = new URL(whatsappUrl(message, '+593982847991'));
  assert.equal(url.origin, 'https://wa.me');
  assert.equal(url.pathname, '/593982847991');
  assert.equal(url.searchParams.get('text'), message);
  assert.equal(url.searchParams.size, 1);
});
test('catalog messages identify the product, price and confirmation request', () => {
  const message = productInquiry(totes[0]);
  assert.ok(message.includes(totes[0].name));
  assert.match(message, /12/);
  assert.match(message, /disponibilidad/);
  assert.match(message, /forma de pago/);
});
