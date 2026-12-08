import { env } from "cloudflare:workers";

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBase64(bytes) {
  return btoa(String.fromCharCode(...bytes));
}

function fromBase64(value) {
  return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
}

async function getEncryptionKey() {
  const secret = env.UPSTREAM_KEY_ENCRYPTION_KEY;
  if (!secret || secret.length < 32) {
    throw new Error("UPSTREAM_KEY_ENCRYPTION_KEY must be configured with at least 32 characters.");
  }
  const material = await crypto.subtle.digest("SHA-256", encoder.encode(secret));
  return crypto.subtle.importKey("raw", material, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function encryptUpstreamKey(value) {
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const key = await getEncryptionKey();
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, encoder.encode(value));
  return { encryptedKey: toBase64(new Uint8Array(encrypted)), nonce: toBase64(nonce) };
}

export async function decryptUpstreamKey(encryptedValue, nonceValue) {
  const key = await getEncryptionKey();
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromBase64(nonceValue) },
    key,
    fromBase64(encryptedValue),
  );
  return decoder.decode(decrypted);
}
