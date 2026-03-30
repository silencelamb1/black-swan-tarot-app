import { DivinationRecord, MemoryFragment, UserPreferences } from '@/types';

/**
 * 数据库配置
 */
interface DatabaseConfig {
  /** 数据库名称 */
  name: string;

  /** 数据库版本 */
  version: number;

  /** 对象存储配置 */
  stores: Array<{
    name: string;
    keyPath: string;
    indexes?: Array<{
      name: string;
      keyPath: string | string[];
      options?: IDBIndexParameters;
    }>;
  }>;
}

/**
 * 存储服务
 * 使用IndexedDB进行本地数据存储
 */
export class StorageService {
  private static instance: StorageService;
  private db: IDBDatabase | null = null;
  private readonly config: DatabaseConfig;

  private constructor() {
    this.config = {
      name: 'black_swan_tarot_db',
      version: 1,
      stores: [
        {
          name: 'divination_records',
          keyPath: 'id',
          indexes: [
            { name: 'createdAt', keyPath: 'createdAt' },
            { name: 'isFavorite', keyPath: 'isFavorite' },
            { name: 'userRating', keyPath: 'userRating' },
            { name: 'tags', keyPath: 'tags', options: { multiEntry: true } },
          ],
        },
        {
          name: 'memory_fragments',
          keyPath: 'id',
          indexes: [
            { name: 'recordId', keyPath: 'recordId' },
            { name: 'type', keyPath: 'type' },
            { name: 'discoveredAt', keyPath: 'discoveredAt' },
            { name: 'isRead', keyPath: 'isRead' },
            { name: 'relatedFatePath', keyPath: 'relatedFatePath' },
          ],
        },
        {
          name: 'user_preferences',
          keyPath: 'id',
        },
        {
          name: 'app_state',
          keyPath: 'key',
        },
      ],
    };
  }

  /**
   * 获取存储服务单例
   */
  static getInstance(): StorageService {
    if (!StorageService.instance) {
      StorageService.instance = new StorageService();
    }
    return StorageService.instance;
  }

  /**
   * 初始化数据库
   */
  async initialize(): Promise<void> {
    if (this.db) {
      console.log('数据库已经初始化');
      return;
    }

    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.config.name, this.config.version);

      request.onerror = () => {
        console.error('打开数据库失败:', request.error);
        reject(request.error);
      };

      request.onsuccess = () => {
        this.db = request.result;
        console.log('数据库初始化成功');
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        this.createStores(db);
        console.log('数据库升级完成，版本:', event.oldVersion, '->', event.newVersion);
      };
    });
  }

  /**
   * 创建对象存储
   */
  private createStores(db: IDBDatabase): void {
    // 删除旧的对象存储（如果需要）
    for (const storeName of db.objectStoreNames) {
      if (!this.config.stores.some(store => store.name === storeName)) {
        db.deleteObjectStore(storeName);
      }
    }

    // 创建新的对象存储
    for (const storeConfig of this.config.stores) {
      if (!db.objectStoreNames.contains(storeConfig.name)) {
        const store = db.createObjectStore(storeConfig.name, {
          keyPath: storeConfig.keyPath,
        });

        // 创建索引
        if (storeConfig.indexes) {
          for (const indexConfig of storeConfig.indexes) {
            store.createIndex(
              indexConfig.name,
              indexConfig.keyPath,
              indexConfig.options
            );
          }
        }
      }
    }
  }

  /**
   * 获取对象存储事务
   */
  private getObjectStore(
    storeName: string,
    mode: IDBTransactionMode = 'readonly'
  ): IDBObjectStore {
    if (!this.db) {
      throw new Error('数据库未初始化');
    }

    const transaction = this.db.transaction(storeName, mode);
    return transaction.objectStore(storeName);
  }

  /**
   * 保存占卜记录
   */
  async saveDivinationRecord(record: DivinationRecord): Promise<void> {
    return new Promise((resolve, reject) => {
      const store = this.getObjectStore('divination_records', 'readwrite');
      const request = store.put(record);

      request.onerror = () => {
        console.error('保存占卜记录失败:', request.error);
        reject(request.error);
      };

      request.onsuccess = () => {
        console.log('占卜记录已保存:', record.id);
        resolve();
      };
    });
  }

  /**
   * 获取所有占卜记录
   */
  async getAllDivinationRecords(): Promise<DivinationRecord[]> {
    return new Promise((resolve, reject) => {
      const store = this.getObjectStore('divination_records');
      const request = store.getAll();

      request.onerror = () => {
        console.error('获取占卜记录失败:', request.error);
        reject(request.error);
      };

      request.onsuccess = () => {
        resolve(request.result);
      };
    });
  }

  /**
   * 根据ID获取占卜记录
   */
  async getDivinationRecord(id: string): Promise<DivinationRecord | undefined> {
    return new Promise((resolve, reject) => {
      const store = this.getObjectStore('divination_records');
      const request = store.get(id);

      request.onerror = () => {
        console.error('获取占卜记录失败:', request.error);
        reject(request.error);
      };

      request.onsuccess = () => {
        resolve(request.result);
      };
    });
  }

  /**
   * 删除占卜记录
   */
  async deleteDivinationRecord(id: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const store = this.getObjectStore('divination_records', 'readwrite');
      const request = store.delete(id);

      request.onerror = () => {
        console.error('删除占卜记录失败:', request.error);
        reject(request.error);
      };

      request.onsuccess = () => {
        console.log('占卜记录已删除:', id);
        resolve();
      };
    });
  }

  /**
   * 更新占卜记录
   */
  async updateDivinationRecord(
    id: string,
    updates: Partial<DivinationRecord>
  ): Promise<void> {
    const record = await this.getDivinationRecord(id);
    if (!record) {
      throw new Error(`找不到ID为${id}的占卜记录`);
    }

    const updatedRecord = { ...record, ...updates };
    await this.saveDivinationRecord(updatedRecord);
  }

  /**
   * 获取收藏的占卜记录
   */
  async getFavoriteRecords(): Promise<DivinationRecord[]> {
    return new Promise((resolve, reject) => {
      const store = this.getObjectStore('divination_records');
      const index = store.index('isFavorite');
      const request = index.getAll(IDBKeyRange.only(true));

      request.onerror = () => {
        console.error('获取收藏记录失败:', request.error);
        reject(request.error);
      };

      request.onsuccess = () => {
        resolve(request.result);
      };
    });
  }

  /**
   * 按创建时间排序获取记录
   */
  async getRecordsByDate(
    limit?: number,
    descending = true
  ): Promise<DivinationRecord[]> {
    return new Promise((resolve, reject) => {
      const store = this.getObjectStore('divination_records');
      const index = store.index('createdAt');
      const direction = descending ? 'prev' : 'next';
      const request = index.openCursor(null, direction);

      const results: DivinationRecord[] = [];
      request.onerror = () => {
        console.error('按日期获取记录失败:', request.error);
        reject(request.error);
      };

      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest).result;
        if (cursor && (!limit || results.length < limit)) {
          results.push(cursor.value);
          cursor.continue();
        } else {
          resolve(results);
        }
      };
    });
  }

  /**
   * 保存记忆碎片
   */
  async saveMemoryFragment(fragment: MemoryFragment): Promise<void> {
    return new Promise((resolve, reject) => {
      const store = this.getObjectStore('memory_fragments', 'readwrite');
      const request = store.put(fragment);

      request.onerror = () => {
        console.error('保存记忆碎片失败:', request.error);
        reject(request.error);
      };

      request.onsuccess = () => {
        console.log('记忆碎片已保存:', fragment.id);
        resolve();
      };
    });
  }

  /**
   * 获取与占卜记录关联的记忆碎片
   */
  async getMemoryFragmentsByRecordId(recordId: string): Promise<MemoryFragment[]> {
    return new Promise((resolve, reject) => {
      const store = this.getObjectStore('memory_fragments');
      const index = store.index('recordId');
      const request = index.getAll(IDBKeyRange.only(recordId));

      request.onerror = () => {
        console.error('获取记忆碎片失败:', request.error);
        reject(request.error);
      };

      request.onsuccess = () => {
        resolve(request.result);
      };
    });
  }

  /**
   * 获取未阅读的记忆碎片
   */
  async getUnreadMemoryFragments(): Promise<MemoryFragment[]> {
    return new Promise((resolve, reject) => {
      const store = this.getObjectStore('memory_fragments');
      const index = store.index('isRead');
      const request = index.getAll(IDBKeyRange.only(false));

      request.onerror = () => {
        console.error('获取未阅读记忆碎片失败:', request.error);
        reject(request.error);
      };

      request.onsuccess = () => {
        resolve(request.result);
      };
    });
  }

  /**
   * 保存用户偏好设置
   */
  async saveUserPreferences(preferences: UserPreferences): Promise<void> {
    return new Promise((resolve, reject) => {
      const store = this.getObjectStore('user_preferences', 'readwrite');
      const item = {
        id: 'current_user',
        ...preferences,
        updatedAt: Date.now(),
      };
      const request = store.put(item);

      request.onerror = () => {
        console.error('保存用户偏好失败:', request.error);
        reject(request.error);
      };

      request.onsuccess = () => {
        console.log('用户偏好已保存');
        resolve();
      };
    });
  }

  /**
   * 获取用户偏好设置
   */
  async getUserPreferences(): Promise<UserPreferences | null> {
    return new Promise((resolve, reject) => {
      const store = this.getObjectStore('user_preferences');
      const request = store.get('current_user');

      request.onerror = () => {
        console.error('获取用户偏好失败:', request.error);
        reject(request.error);
      };

      request.onsuccess = () => {
        if (request.result) {
          // 移除内部字段
          const { id, updatedAt, ...preferences } = request.result;
          resolve(preferences as UserPreferences);
        } else {
          resolve(null);
        }
      };
    });
  }

  /**
   * 保存应用状态
   */
  async saveAppState(key: string, state: any): Promise<void> {
    return new Promise((resolve, reject) => {
      const store = this.getObjectStore('app_state', 'readwrite');
      const item = {
        key,
        value: JSON.stringify(state),
        updatedAt: Date.now(),
      };
      const request = store.put(item);

      request.onerror = () => {
        console.error('保存应用状态失败:', request.error);
        reject(request.error);
      };

      request.onsuccess = () => {
        console.log('应用状态已保存:', key);
        resolve();
      };
    });
  }

  /**
   * 获取应用状态
   */
  async getAppState(key: string): Promise<any> {
    return new Promise((resolve, reject) => {
      const store = this.getObjectStore('app_state');
      const request = store.get(key);

      request.onerror = () => {
        console.error('获取应用状态失败:', request.error);
        reject(request.error);
      };

      request.onsuccess = () => {
        if (request.result) {
          try {
            const parsed = JSON.parse(request.result.value);
            resolve(parsed);
          } catch (error) {
            console.error('解析应用状态失败:', error);
            resolve(null);
          }
        } else {
          resolve(null);
        }
      };
    });
  }

  /**
   * 清除所有数据（开发/测试用）
   */
  async clearAllData(): Promise<void> {
    if (!this.db) {
      throw new Error('数据库未初始化');
    }

    const stores = Array.from(this.db.objectStoreNames);
    const promises = stores.map(storeName => {
      return new Promise<void>((resolve, reject) => {
        const store = this.getObjectStore(storeName, 'readwrite');
        const request = store.clear();

        request.onerror = () => {
          console.error(`清除${storeName}失败:`, request.error);
          reject(request.error);
        };

        request.onsuccess = () => {
          console.log(`${storeName}已清空`);
          resolve();
        };
      });
    });

    await Promise.all(promises);
  }

  /**
   * 导出所有数据
   */
  async exportData(): Promise<string> {
    const [records, fragments, preferences, appState] = await Promise.all([
      this.getAllDivinationRecords(),
      this.getAllMemoryFragments(),
      this.getUserPreferences(),
      this.getAllAppState(),
    ]);

    const exportData = {
      version: this.config.version,
      exportedAt: new Date().toISOString(),
      data: {
        divinationRecords: records,
        memoryFragments: fragments,
        userPreferences: preferences,
        appState,
      },
    };

    return JSON.stringify(exportData, null, 2);
  }

  /**
   * 获取所有记忆碎片
   */
  private async getAllMemoryFragments(): Promise<MemoryFragment[]> {
    return new Promise((resolve, reject) => {
      const store = this.getObjectStore('memory_fragments');
      const request = store.getAll();

      request.onerror = () => {
        console.error('获取所有记忆碎片失败:', request.error);
        reject(request.error);
      };

      request.onsuccess = () => {
        resolve(request.result);
      };
    });
  }

  /**
   * 获取所有应用状态
   */
  private async getAllAppState(): Promise<Record<string, any>> {
    return new Promise((resolve, reject) => {
      const store = this.getObjectStore('app_state');
      const request = store.getAll();

      request.onerror = () => {
        console.error('获取所有应用状态失败:', request.error);
        reject(request.error);
      };

      request.onsuccess = () => {
        const result: Record<string, any> = {};
        for (const item of request.result) {
          try {
            result[item.key] = JSON.parse(item.value);
          } catch (error) {
            console.error(`解析应用状态${item.key}失败:`, error);
          }
        }
        resolve(result);
      };
    });
  }

  /**
   * 关闭数据库连接
   */
  close(): void {
    if (this.db) {
      this.db.close();
      this.db = null;
      console.log('数据库连接已关闭');
    }
  }
}