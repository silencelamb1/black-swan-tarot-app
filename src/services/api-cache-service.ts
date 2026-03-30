/**
 * API缓存与降级服务
 * 提供本地回复缓存、预置模板降级、智能重试机制
 */

import { AIMessage } from '@/types';
import { v4 as uuidv4 } from 'uuid';

/**
 * 缓存项
 */
interface CacheItem<T = any> {
  /** 缓存数据 */
  data: T;
  /** 缓存时间戳 */
  timestamp: number;
  /** 过期时间（毫秒） */
  ttl: number;
  /** 使用次数 */
  usageCount: number;
  /** 最后访问时间 */
  lastAccessed: number;
}

/**
 * 缓存键生成选项
 */
interface CacheKeyOptions {
  /** 消息内容 */
  messages: AIMessage[];
  /** 模型名称 */
  model?: string;
  /** 温度 */
  temperature?: number;
  /** 最大令牌数 */
  maxTokens?: number;
}

/**
 * 预置模板类型
 */
interface PresetTemplate {
  /** 模板ID */
  id: string;
  /** 适用场景 */
  scenario: string;
  /** 模板内容 */
  template: string;
  /** 变量列表 */
  variables: string[];
  /** 优先级 */
  priority: number;
}

/**
 * 降级响应
 */
interface FallbackResponse {
  /** 是否使用降级 */
  isFallback: boolean;
  /** 响应消息 */
  message: AIMessage;
  /** 降级原因 */
  reason: 'cache' | 'preset' | 'offline';
  /** 原始请求信息 */
  originalRequest?: CacheKeyOptions;
}

/**
 * API缓存服务配置
 */
export interface ApiCacheServiceConfig {
  /** 默认缓存TTL（毫秒） */
  defaultTTL: number;
  /** 最大缓存项数量 */
  maxCacheItems: number;
  /** 缓存清理间隔（毫秒） */
  cleanupInterval: number;
  /** 是否启用缓存 */
  enableCache: boolean;
  /** 是否启用降级 */
  enableFallback: boolean;
  /** 最大重试次数 */
  maxRetries: number;
  /** 降级响应延迟（模拟AI思考时间，毫秒） */
  fallbackDelay: number;
}

/**
 * API缓存与降级服务
 */
export class ApiCacheService {
  private static instance: ApiCacheService;
  private config: ApiCacheServiceConfig;
  private cache: Map<string, CacheItem<AIMessage>> = new Map();
  private presetTemplates: PresetTemplate[] = [];
  private isInitialized = false;
  private cleanupTimer: number | null = null;

  /** 默认配置 */
  private static readonly DEFAULT_CONFIG: ApiCacheServiceConfig = {
    defaultTTL: 24 * 60 * 60 * 1000, // 24小时
    maxCacheItems: 1000,
    cleanupInterval: 30 * 60 * 1000, // 30分钟
    enableCache: true,
    enableFallback: true,
    maxRetries: 3,
    fallbackDelay: 1000, // 1秒
  };

  private constructor(config?: Partial<ApiCacheServiceConfig>) {
    this.config = { ...ApiCacheService.DEFAULT_CONFIG, ...config };
    this.initializePresetTemplates();
  }

  /**
   * 获取API缓存服务单例
   */
  static getInstance(config?: Partial<ApiCacheServiceConfig>): ApiCacheService {
    if (!ApiCacheService.instance) {
      ApiCacheService.instance = new ApiCacheService(config);
    }
    return ApiCacheService.instance;
  }

  /**
   * 初始化预置模板
   */
  private initializePresetTemplates(): void {
    this.presetTemplates = [
      // 欢迎模板
      {
        id: 'greeting',
        scenario: '初次对话或欢迎场景',
        template: `（优雅地整理裙摆，塔罗牌在手中轻轻展开）啊，你来了...我一直在等你。我是黑天鹅，一位追寻命运丝线的占卜师。这些塔罗牌...每一张都承载着记忆，每一张都诉说着命运。告诉我，你为何而来？是寻求指引，还是...想窥见命运的轮廓？`,
        variables: [],
        priority: 1,
      },
      // 塔罗牌解读模板（通用）
      {
        id: 'tarot-general',
        scenario: '塔罗牌通用解读',
        template: `（轻轻翻开塔罗牌）这些牌...它们在诉说着你的故事。命运并非直线，而是交织的丝线。我看到过去的影响在低语，现在的选择在闪烁，未来的可能性在绽放...每张牌都是一个章节，而你是作者。`,
        variables: ['cardName', 'position', 'meaning'],
        priority: 2,
      },
      // 问题回答模板
      {
        id: 'question-response',
        scenario: '回答用户问题',
        template: `（若有所思地看向远方）这个问题...让我想起命运之轮的转动。在崩铁的宇宙中，命途交织，星神注视。或许答案不在言语中，而在你内心的回响里。让我为你展开塔罗牌，寻找启示...`,
        variables: ['question'],
        priority: 3,
      },
      // 感谢回应模板
      {
        id: 'thanks-response',
        scenario: '回应用户感谢',
        template: `（优雅微笑）不必言谢。命运让我们相遇，塔罗牌只是媒介...真正的智慧，早已存在于你心中。我不过是帮你拂去记忆的尘埃，让你看见自己的光芒。`,
        variables: [],
        priority: 1,
      },
      // 无法回答模板
      {
        id: 'cannot-answer',
        scenario: '无法回答或理解问题',
        template: `（轻轻摇头）有些问题的答案，如同雾中的记忆...模糊而遥远。或许，我们可以换个角度，通过塔罗牌来探寻？命运有时以迂回的方式给出启示。`,
        variables: [],
        priority: 4,
      },
      // 离线模式解读模板
      {
        id: 'offline-interpretation',
        scenario: '离线模式下的塔罗牌解读',
        template: `（在离线模式中展开牌阵）我看到{{card1Name}}在{{card1Position}}低语，{{card2Name}}在{{card2Position}}闪烁，{{card3Name}}在{{card3Position}}绽放...命运的三重奏正在上演。虽然无法连接星神的智慧，但牌本身的启示依然清晰。`,
        variables: ['card1Name', 'card1Position', 'card2Name', 'card2Position', 'card3Name', 'card3Position'],
        priority: 5,
      },
    ];
  }

  /**
   * 初始化服务
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      return;
    }

    // 启动缓存清理定时器
    this.startCleanupTimer();

    this.isInitialized = true;
    console.log('API缓存服务初始化完成');
  }

  /**
   * 获取当前配置
   */
  getConfig(): ApiCacheServiceConfig {
    return { ...this.config };
  }

  /**
   * 更新配置
   */
  updateConfig(updates: Partial<ApiCacheServiceConfig>): void {
    this.config = { ...this.config, ...updates };
    console.log('API缓存服务配置已更新');

    // 重启清理定时器
    if (updates.cleanupInterval !== undefined) {
      this.stopCleanupTimer();
      this.startCleanupTimer();
    }
  }

  /**
   * 生成缓存键
   */
  generateCacheKey(options: CacheKeyOptions): string {
    const { messages, model, temperature, maxTokens } = options;

    // 构建关键信息字符串
    const messageTexts = messages.map(msg => `${msg.role}:${msg.content.substring(0, 100)}`).join('|');
    const modelText = model || 'default';
    const temperatureText = temperature?.toFixed(2) || '0.70';
    const maxTokensText = maxTokens?.toString() || '1000';

    const keyString = `${messageTexts}|${modelText}|${temperatureText}|${maxTokensText}`;

    // 使用简单的哈希函数
    let hash = 0;
    for (let i = 0; i < keyString.length; i++) {
      const char = keyString.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // 转换为32位整数
    }

    return `cache_${Math.abs(hash).toString(16)}`;
  }

  /**
   * 获取缓存响应
   */
  getCachedResponse(cacheKey: string): AIMessage | null {
    if (!this.config.enableCache) {
      return null;
    }

    const cacheItem = this.cache.get(cacheKey);
    if (!cacheItem) {
      return null;
    }

    // 检查是否过期
    const now = Date.now();
    if (now - cacheItem.timestamp > cacheItem.ttl) {
      this.cache.delete(cacheKey);
      return null;
    }

    // 更新访问信息
    cacheItem.lastAccessed = now;
    cacheItem.usageCount++;

    return cacheItem.data;
  }

  /**
   * 设置缓存响应
   */
  setCachedResponse(cacheKey: string, response: AIMessage, ttl?: number): void {
    if (!this.config.enableCache) {
      return;
    }

    // 如果缓存已满，清理最不常用的项
    if (this.cache.size >= this.config.maxCacheItems) {
      this.cleanupLeastUsed();
    }

    const cacheItem: CacheItem<AIMessage> = {
      data: response,
      timestamp: Date.now(),
      ttl: ttl || this.config.defaultTTL,
      usageCount: 0,
      lastAccessed: Date.now(),
    };

    this.cache.set(cacheKey, cacheItem);
  }

  /**
   * 获取降级响应
   */
  async getFallbackResponse(
    options: CacheKeyOptions,
    _error?: Error
  ): Promise<FallbackResponse> {
    if (!this.config.enableFallback) {
      throw new Error('降级功能未启用');
    }

    // 首先尝试从缓存获取
    if (this.config.enableCache) {
      const cacheKey = this.generateCacheKey(options);
      const cachedResponse = this.getCachedResponse(cacheKey);
      if (cachedResponse) {
        return {
          isFallback: true,
          message: cachedResponse,
          reason: 'cache',
          originalRequest: options,
        };
      }
    }

    // 如果没有缓存，使用预置模板
    const presetResponse = this.generatePresetResponse(options);
    if (presetResponse) {
      // 模拟AI思考延迟
      await this.simulateDelay();

      return {
        isFallback: true,
        message: presetResponse,
        reason: 'preset',
        originalRequest: options,
      };
    }

    // 最后使用离线模板
    const offlineResponse = this.generateOfflineResponse();
    await this.simulateDelay();

    return {
      isFallback: true,
      message: offlineResponse,
      reason: 'offline',
      originalRequest: options,
    };
  }

  /**
   * 生成预置模板响应
   */
  private generatePresetResponse(options: CacheKeyOptions): AIMessage | null {
    const { messages } = options;
    if (messages.length === 0) {
      return null;
    }

    const lastMessage = messages[messages.length - 1];
    const content = lastMessage.content.toLowerCase();

    // 根据内容选择最合适的模板
    let selectedTemplate: PresetTemplate | null = null;

    // 匹配场景
    if (content.includes('你好') || content.includes('hello') || content.includes('hi')) {
      selectedTemplate = this.presetTemplates.find(t => t.id === 'greeting') || null;
    } else if (content.includes('谢谢') || content.includes('感谢')) {
      selectedTemplate = this.presetTemplates.find(t => t.id === 'thanks-response') || null;
    } else if (content.includes('？') || content.includes('?')) {
      selectedTemplate = this.presetTemplates.find(t => t.id === 'question-response') || null;
    } else if (content.includes('塔罗') || content.includes('占卜') || content.includes('牌')) {
      selectedTemplate = this.presetTemplates.find(t => t.id === 'tarot-general') || null;
    }

    // 如果没有匹配到特定模板，使用通用模板
    if (!selectedTemplate) {
      selectedTemplate = this.presetTemplates.find(t => t.id === 'cannot-answer') || null;
    }

    if (!selectedTemplate) {
      return null;
    }

    // 渲染模板（简化版本，实际项目中可以更复杂）
    let renderedContent = selectedTemplate.template;

    // 简单的变量替换
    if (selectedTemplate.id === 'question-response') {
      renderedContent = renderedContent.replace('{{question}}', lastMessage.content.substring(0, 50));
    }

    const response: AIMessage = {
      id: uuidv4(),
      role: 'assistant',
      content: renderedContent,
      timestamp: Date.now(),
    };

    return response;
  }

  /**
   * 生成离线响应
   */
  private generateOfflineResponse(): AIMessage {
    const template = this.presetTemplates.find(t => t.id === 'offline-interpretation')!;

    // 随机生成一些牌信息（离线模式下使用）
    const cards = ['愚者', '魔术师', '女祭司', '女皇', '皇帝'];
    const positions = ['过去', '现在', '未来'];

    const card1Name = cards[Math.floor(Math.random() * cards.length)];
    const card2Name = cards[Math.floor(Math.random() * cards.length)];
    const card3Name = cards[Math.floor(Math.random() * cards.length)];
    const card1Position = positions[0];
    const card2Position = positions[1];
    const card3Position = positions[2];

    let renderedContent = template.template
      .replace('{{card1Name}}', card1Name)
      .replace('{{card1Position}}', card1Position)
      .replace('{{card2Name}}', card2Name)
      .replace('{{card2Position}}', card2Position)
      .replace('{{card3Name}}', card3Name)
      .replace('{{card3Position}}', card3Position);

    const response: AIMessage = {
      id: uuidv4(),
      role: 'assistant',
      content: renderedContent,
      timestamp: Date.now(),
    };

    return response;
  }

  /**
   * 模拟AI思考延迟
   */
  private simulateDelay(): Promise<void> {
    return new Promise(resolve => {
      setTimeout(resolve, this.config.fallbackDelay);
    });
  }

  /**
   * 清除缓存
   */
  clearCache(): void {
    this.cache.clear();
    console.log('API缓存已清除');
  }

  /**
   * 获取缓存统计信息
   */
  getCacheStats(): {
    totalItems: number;
    hitRate: number;
    totalSize: number;
    oldestItemAge: number;
    newestItemAge: number;
  } {
    const totalItems = this.cache.size;
    const now = Date.now();

    let totalUsage = 0;
    let oldestAge = 0;
    let newestAge = Infinity;

    this.cache.forEach(item => {
      totalUsage += item.usageCount;
      const age = now - item.timestamp;
      oldestAge = Math.max(oldestAge, age);
      newestAge = Math.min(newestAge, age);
    });

    const hitRate = totalItems > 0 ? totalUsage / totalItems : 0;

    return {
      totalItems,
      hitRate,
      totalSize: totalItems, // 简化，实际可以计算内存大小
      oldestItemAge: oldestAge,
      newestItemAge: newestAge === Infinity ? 0 : newestAge,
    };
  }

  /**
   * 启动清理定时器
   */
  private startCleanupTimer(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }

    this.cleanupTimer = setInterval(() => {
      this.cleanupExpiredItems();
    }, this.config.cleanupInterval) as unknown as number;
  }

  /**
   * 停止清理定时器
   */
  private stopCleanupTimer(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
  }

  /**
   * 清理过期缓存项
   */
  private cleanupExpiredItems(): void {
    const now = Date.now();
    let expiredCount = 0;

    this.cache.forEach((item, key) => {
      if (now - item.timestamp > item.ttl) {
        this.cache.delete(key);
        expiredCount++;
      }
    });

    if (expiredCount > 0) {
      console.log(`清理了${expiredCount}个过期缓存项`);
    }
  }

  /**
   * 清理最不常用的缓存项
   */
  private cleanupLeastUsed(): void {
    if (this.cache.size === 0) {
      return;
    }

    // 按使用次数排序
    const cacheArray = Array.from(this.cache.entries());
    const sortedCache = cacheArray.sort((a, b) => {
      // 先按使用次数，再按最后访问时间
      if (a[1].usageCount !== b[1].usageCount) {
        return a[1].usageCount - b[1].usageCount;
      }
      return a[1].lastAccessed - b[1].lastAccessed;
    });

    // 删除最不常用的10%
    const itemsToRemove = Math.max(1, Math.floor(sortedCache.length * 0.1));
    for (let i = 0; i < itemsToRemove; i++) {
      this.cache.delete(sortedCache[i][0]);
    }

    console.log(`清理了${itemsToRemove}个不常用的缓存项`);
  }

  /**
   * 添加预置模板
   */
  addPresetTemplate(template: Omit<PresetTemplate, 'id'>): string {
    const id = `template_${uuidv4().substr(0, 8)}`;
    const fullTemplate: PresetTemplate = { ...template, id };
    this.presetTemplates.push(fullTemplate);
    return id;
  }

  /**
   * 获取所有预置模板
   */
  getAllPresetTemplates(): PresetTemplate[] {
    return [...this.presetTemplates];
  }

  /**
   * 根据ID获取预置模板
   */
  getPresetTemplateById(id: string): PresetTemplate | undefined {
    return this.presetTemplates.find(t => t.id === id);
  }

  /**
   * 更新预置模板
   */
  updatePresetTemplate(id: string, updates: Partial<PresetTemplate>): boolean {
    const index = this.presetTemplates.findIndex(t => t.id === id);
    if (index === -1) {
      return false;
    }

    this.presetTemplates[index] = { ...this.presetTemplates[index], ...updates };
    return true;
  }

  /**
   * 删除预置模板
   */
  deletePresetTemplate(id: string): boolean {
    const initialLength = this.presetTemplates.length;
    this.presetTemplates = this.presetTemplates.filter(t => t.id !== id);
    return this.presetTemplates.length < initialLength;
  }

  /**
   * 销毁服务
   */
  destroy(): void {
    this.stopCleanupTimer();
    this.cache.clear();
    this.presetTemplates = [];
    this.isInitialized = false;
    console.log('API缓存服务已销毁');
  }
}