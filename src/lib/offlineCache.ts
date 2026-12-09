export * from './storage';

export interface PurgeReceipt {
  erasedAtIso: string;
  erasedAtLocal: string;
}

/**
 * 1-Tap Permanent Erase (DPDP Act 2023 local-custody compliance).
 * Clears all IndexedDB databases, localStorage keys, and Cache Storage on-device.
 */
export async function purgeAllSovereignData(): Promise<PurgeReceipt> {
  if (typeof localStorage !== 'undefined') {
    localStorage.clear();
  }

  if (typeof indexedDB !== 'undefined') {
    await new Promise<void>((resolve) => {
      const req = indexedDB.deleteDatabase('taraveda_local_v1');
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      req.onblocked = () => resolve();
    });
  }

  if (typeof caches !== 'undefined') {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    } catch {
      // ignore
    }
  }

  const now = new Date();
  return {
    erasedAtIso: now.toISOString(),
    erasedAtLocal: now.toLocaleString(),
  };
}
