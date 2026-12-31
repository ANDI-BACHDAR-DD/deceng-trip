import { database } from "./client";

/**
 * Tickets are stored encrypted. The key is made on this device and can't be read out again, not even by this app, so a copied
 * database is of no use elsewhere. It does not protect against somebody who holds the unlocked phone.
 */
const KEY = "vault-key";
async function key(): Promise<CryptoKey> {
  const db = await database();
  const stored = await db.get("settings", KEY);
  if (stored instanceof CryptoKey) return stored;
  const made = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  // Two tabs may get here at the same time. The first one wins.
  const tx = db.transaction("settings", "readwrite");
  const first = await tx.store.get(KEY);
  if (!(first instanceof CryptoKey)) await tx.store.put(made, KEY);
  await tx.done;
  return first instanceof CryptoKey ? first : made;
}

export async function seal(id: string, data: ArrayBuffer): Promise<void> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const closed = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await key(), data);
  await (await database()).put("blobs", { id, iv, data: closed });
}
export async function unseal(id: string): Promise<ArrayBuffer | null> {
  const row = await (await database()).get("blobs", id);
  return row ? crypto.subtle.decrypt({ name: "AES-GCM", iv: row.iv }, await key(), row.data) : null;
}
export async function shred(ids: readonly string[]): Promise<void> {
  const tx = (await database()).transaction("blobs", "readwrite");
  for (const id of ids) void tx.store.delete(id);
  await tx.done;
}
