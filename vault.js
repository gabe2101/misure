// Cifratura di foto e dediche: PBKDF2-SHA256 + AES-GCM.
const ITERATIONS = 600000;
export const normalize = (phrase) => phrase.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();

const toB64 = (bytes) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function keyFor(phrase, salt, usage) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(normalize(phrase)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS }, material, { name: 'AES-GCM', length: 256 }, false, [usage]);
}
export async function seal(memories, phrase) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFor(phrase, salt, 'encrypt'), new TextEncoder().encode(JSON.stringify(memories)));
  return { v: 1, salt: toB64(salt), iv: toB64(iv), data: toB64(new Uint8Array(data)) };
}
export async function unseal(blob, phrase) {
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(blob.iv) }, await keyFor(phrase, fromB64(blob.salt), 'decrypt'), fromB64(blob.data));
  return JSON.parse(new TextDecoder().decode(plain));
}
