// Independent namespaces keep older project readers compatible with new document kinds.
export function studioTransactions(database: 'genvr-local-studio' | 'genvr-local-studio-live') {
  const transact = async <T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(database, 1);
      request.onupgradeneeded = () => request.result.createObjectStore('projects', { keyPath: 'id' });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      return await new Promise<T>((resolve, reject) => {
        const tx = db.transaction('projects', mode),
          request = action(tx.objectStore('projects'));
        tx.oncomplete = () => resolve(request.result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error ?? new Error('Save cancelled.'));
      });
    } finally {
      db.close();
    }
  };
  return transact;
}
