const identities = new Map();
const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function fromBase64(value) {
  return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
}

function toBase64(bytes) {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x4000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x4000));
  }
  return btoa(binary);
}

async function fingerprint(bytes) {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function openKeyStore() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("webchat-encryption", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("identities");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function readKey(db, userId) {
  return new Promise((resolve, reject) => {
    const request = db.transaction("identities").objectStore("identities").get(userId);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function loadIdentity(userId) {
  if (!globalThis.crypto?.subtle) throw new Error("Mã hóa cần HTTPS hoặc localhost.");
  const db = await openKeyStore();
  try {
    const existing = await readKey(db, userId);
    if (existing) return existing;
    const { publicKey, privateKey } = await crypto.subtle.generateKey(
      { name: "RSA-OAEP", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
      false,
      ["encrypt", "decrypt"]
    );
    const publicBytes = new Uint8Array(await crypto.subtle.exportKey("spki", publicKey));
    const identity = { keyId: await fingerprint(publicBytes), publicKey: toBase64(publicBytes), privateKey };
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction("identities", "readwrite");
      const store = transaction.objectStore("identities");
      const request = store.get(userId);
      let stored = identity;
      request.onsuccess = () => {
        if (request.result) stored = request.result;
        else store.add(identity, userId);
      };
      transaction.oncomplete = () => resolve(stored);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

export function getIdentity(userId) {
  if (!identities.has(userId)) {
    identities.set(userId, loadIdentity(userId).catch((error) => {
      identities.delete(userId);
      throw error;
    }));
  }
  return identities.get(userId);
}

export async function encryptMessage(content, deviceKeys, context) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const messageKey = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt"]);
  const rawKey = await crypto.subtle.exportKey("raw", messageKey);
  const [ciphertext, keys] = await Promise.all([
    crypto.subtle.encrypt(
      { name: "AES-GCM", iv, additionalData: encoder.encode(context) },
      messageKey,
      encoder.encode(JSON.stringify(content))
    ),
    Promise.all(Object.entries(deviceKeys).map(async ([id, key]) => {
      const bytes = fromBase64(key);
      if (await fingerprint(bytes) !== id) throw new Error("Khóa công khai không hợp lệ.");
      const recipientKey = await crypto.subtle.importKey(
        "spki", bytes, { name: "RSA-OAEP", hash: "SHA-256" }, false, ["encrypt"]
      );
      const wrapped = await crypto.subtle.encrypt("RSA-OAEP", recipientKey, rawKey);
      return { id, data: toBase64(new Uint8Array(wrapped)) };
    })),
  ]);
  return { v: 1, iv: toBase64(iv), data: toBase64(new Uint8Array(ciphertext)), keys };
}

export async function decryptMessage(envelope, identity, context) {
  const key = envelope.keys.find(({ id }) => id === identity.keyId);
  if (envelope.v !== 1 || !key) throw new Error("Thiết bị này chưa có khóa cho tin nhắn.");
  const rawKey = await crypto.subtle.decrypt("RSA-OAEP", identity.privateKey, fromBase64(key.data));
  const messageKey = await crypto.subtle.importKey("raw", rawKey, "AES-GCM", false, ["decrypt"]);
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromBase64(envelope.iv), additionalData: encoder.encode(context) },
    messageKey,
    fromBase64(envelope.data)
  );
  return JSON.parse(decoder.decode(plaintext));
}

export function messageContext(roomId, senderId, messageId = "") {
  return JSON.stringify([roomId, senderId, messageId]);
}
