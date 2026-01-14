// IndexedDB storage for import state persistence
// تخزين حالة الاستيراد في IndexedDB للاستمرارية

interface ImportState {
  id: string;
  fileInfo: {
    name: string;
    size: number;
    sourceType: 'zip' | 'csv' | 'xlsx';
    files: Array<{
      name: string;
      studentId: string;
      processed: boolean;
      chunksProcessed: number;
      totalChunks: number;
    }>;
  };
  progress: {
    currentFile: number;
    totalFiles: number;
    processedRecords: number;
    insertedRecords: number;
    errors: string[];
    startTime: number;
    lastUpdate: number;
  };
  settings: {
    overwrite: boolean;
  };
  status: 'paused' | 'running' | 'completed' | 'failed';
  createdAt: number;
  updatedAt: number;
}

class ImportStorage {
  private dbName = 'import-storage';
  private dbVersion = 1;
  private storeName = 'imports';
  private db: IDBDatabase | null = null;

  async init(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.dbVersion);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(this.storeName)) {
          const store = db.createObjectStore(this.storeName, { keyPath: 'id' });
          store.createIndex('status', 'status', { unique: false });
          store.createIndex('updatedAt', 'updatedAt', { unique: false });
        }
      };
    });
  }

  async saveState(state: ImportState): Promise<void> {
    if (!this.db) await this.init();
    
    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.storeName], 'readwrite');
      const store = transaction.objectStore(this.storeName);
      const request = store.put({
        ...state,
        updatedAt: Date.now(),
      });

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async getState(id: string): Promise<ImportState | null> {
    if (!this.db) await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.storeName], 'readonly');
      const store = transaction.objectStore(this.storeName);
      const request = store.get(id);

      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  }

  async getAllStates(): Promise<ImportState[]> {
    if (!this.db) await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.storeName], 'readonly');
      const store = transaction.objectStore(this.storeName);
      const request = store.getAll();

      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error);
    });
  }

  async getActiveState(): Promise<ImportState | null> {
    if (!this.db) await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.storeName], 'readonly');
      const store = transaction.objectStore(this.storeName);
      const index = store.index('status');
      const request = index.getAll('running');

      request.onsuccess = () => {
        const states = request.result;
        if (states.length === 0) {
          // Check for paused states
          const pausedRequest = store.index('status').getAll('paused');
          pausedRequest.onsuccess = () => {
            const paused = pausedRequest.result;
            resolve(paused.length > 0 ? paused[0] : null);
          };
          pausedRequest.onerror = () => reject(pausedRequest.error);
        } else {
          resolve(states[0]);
        }
      };
      request.onerror = () => reject(request.error);
    });
  }

  async deleteState(id: string): Promise<void> {
    if (!this.db) await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.storeName], 'readwrite');
      const store = transaction.objectStore(this.storeName);
      const request = store.delete(id);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async clearAll(): Promise<void> {
    if (!this.db) await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([this.storeName], 'readwrite');
      const store = transaction.objectStore(this.storeName);
      const request = store.clear();

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }
}

export const importStorage = new ImportStorage();
export type { ImportState };
