const enc = new TextEncoder();
const dec = new TextDecoder();
const toB64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const toB64Url = (buf) => toB64(buf).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const randomToken = (bytes) => toB64Url(crypto.getRandomValues(new Uint8Array(bytes)));
export async function sha256(text) {
  return toB64Url(await crypto.subtle.digest("SHA-256", enc.encode(text)));
}

export async function loadKeys(secret) {
  let raw;
  try {
    raw = fromB64(String(secret ?? "").trim());
  } catch {
    return null;
  }
  if (raw.length !== 32) return null;
  const base = await crypto.subtle.importKey("raw", raw, "HKDF", false, ["deriveKey"]);
  const params = (info) => ({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(32), info: enc.encode(info) });
  return {
    data: await crypto.subtle.deriveKey(params("pamasko:data:v1"), base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]),
    mac: await crypto.subtle.deriveKey(params("pamasko:mac:v1"), base, { name: "HMAC", hash: "SHA-256", length: 256 }, false, ["sign"])
  };
}

export async function encrypt(keys, context, value) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: enc.encode(context) }, keys.data, enc.encode(JSON.stringify(value)));
  return `${toB64(iv)}.${toB64(ct)}`;
}

export async function decrypt(keys, context, stored) {
  const [iv, ct] = stored.split(".").map(fromB64);
  return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv, additionalData: enc.encode(context) }, keys.data, ct)));
}

export async function hmac(keys, text) {
  return toB64Url(await crypto.subtle.sign("HMAC", keys.mac, enc.encode(text)));
}

export function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
