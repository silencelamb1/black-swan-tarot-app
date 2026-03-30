/**
 * 对话状态管理器
 * 负责管理对话上下文、历史对话、摘要生成
 */

import { DialogueContext, AIMessage } from '@/types';
import { v4 as uuidv4 } from 'uuid';

/**
 * 对话状态管理器配置
 */
export interface DialogueStateManagerConfig {
  /** 最大上下文消息数 */
  maxContextMessages: number;
  /** 最大历史对话数 */
  maxHistoryDialogues: number;
  /** 是否自动生成摘要 */
  autoGenerateSummaries: boolean;
  /** 摘要最大长度 */
  summaryMaxLength: number;
  /** 消息清理间隔（毫秒） */
  cleanupInterval: number;
}

/**
 * 对话摘要
 */
export interface DialogueSummary {
  /** 摘要ID */
  id: string;
  /** 关联的对话ID */
  dialogueId: string;
  /** 摘要内容 */
  content: string;
  /** 生成时间 */
  generatedAt: number;
  /** 关键主题 */
  keyTopics: string[];
  /** 情感倾向 */
  sentiment: 'positive' | 'neutral' | 'negative' | 'mixed';
}

/**
 * 对话状态管理器
 */
export class DialogueStateManager {
  private static instance: DialogueStateManager;
  private config: DialogueStateManagerConfig;
  private dialogues: Map<string, DialogueContext> = new Map();
  private summaries: Map<string, DialogueSummary> = new Map();
  private currentDialogueId: string | null = null;
  private isInitialized = false;
  private cleanupTimer: number | null = null;

  /** 默认配置 */
  private static readonly DEFAULT_CONFIG: DialogueStateManagerConfig = {
    maxContextMessages: 20,
    maxHistoryDialogues: 50,
    autoGenerateSummaries: true,
    summaryMaxLength: 500,
    cleanupInterval: 5 * 60 * 1000, // 5分钟
  };

  private constructor(config?: Partial<DialogueStateManagerConfig>) {
    this.config = { ...DialogueStateManager.DEFAULT_CONFIG, ...config };
  }

  /**
   * 获取对话状态管理器单例
   */
  static getInstance(config?: Partial<DialogueStateManagerConfig>): DialogueStateManager {
    if (!DialogueStateManager.instance) {
      DialogueStateManager.instance = new DialogueStateManager(config);
    }
    return DialogueStateManager.instance;
  }

  /**
   * 初始化对话状态管理器
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      return;
    }

    // 启动清理定时器
    this.startCleanupTimer();

    this.isInitialized = true;
    console.log('对话状态管理器初始化完成');
  }

  /**
   * 获取当前配置
   */
  getConfig(): DialogueStateManagerConfig {
    return { ...this.config };
  }

  /**
   * 更新配置
   */
  updateConfig(updates: Partial<DialogueStateManagerConfig>): void {
    this.config = { ...this.config, ...updates };
    console.log('对话状态管理器配置已更新');

    // 重启清理定时器
    if (updates.cleanupInterval !== undefined) {
      this.stopCleanupTimer();
      this.startCleanupTimer();
    }
  }

  /**
   * 创建新对话
   */
  createNewDialogue(title?: string): DialogueContext {
    const dialogueId = `dialogue_${Date.now()}_${uuidv4().substr(0, 8)}`;
    const now = Date.now();

    const dialogue: DialogueContext = {
      id: dialogueId,
      messages: [],
      createdAt: now,
      lastActiveAt: now,
      title: title || `对话 ${new Date(now).toLocaleTimeString()}`,
    };

    this.dialogues.set(dialogueId, dialogue);
    this.currentDialogueId = dialogueId;

    // 如果对话数量超过限制，删除最旧的对话
    if (this.dialogues.size > this.config.maxHistoryDialogues) {
      this.removeOldestDialogue();
    }

    console.log(`创建新对话: ${dialogueId}`);
    return dialogue;
  }

  /**
   * 获取当前对话
   */
  getCurrentDialogue(): DialogueContext | null {
    if (!this.currentDialogueId) {
      return null;
    }
    return this.dialogues.get(this.currentDialogueId) || null;
  }

  /**
   * 设置当前对话
   */
  setCurrentDialogue(dialogueId: string): boolean {
    if (!this.dialogues.has(dialogueId)) {
      return false;
    }

    this.currentDialogueId = dialogueId;
    return true;
  }

  /**
   * 获取对话列表
   */
  getDialogueList(): Array<{
    id: string;
    title: string;
    createdAt: number;
    lastActiveAt: number;
    messageCount: number;
  }> {
    return Array.from(this.dialogues.values()).map(dialogue => ({
      id: dialogue.id,
      title: dialogue.title,
      createdAt: dialogue.createdAt,
      lastActiveAt: dialogue.lastActiveAt,
      messageCount: dialogue.messages.length,
    }));
  }

  /**
   * 根据ID获取对话
   */
  getDialogueById(dialogueId: string): DialogueContext | null {
    return this.dialogues.get(dialogueId) || null;
  }

  /**
   * 向当前对话添加消息
   */
  addMessageToCurrentDialogue(message: Omit<AIMessage, 'id' | 'timestamp'>): AIMessage | null {
    if (!this.currentDialogueId) {
      return null;
    }

    const dialogue = this.dialogues.get(this.currentDialogueId);
    if (!dialogue) {
      return null;
    }

    const fullMessage: AIMessage = {
      id: uuidv4(),
      timestamp: Date.now(),
      ...message,
    };

    dialogue.messages.push(fullMessage);
    dialogue.lastActiveAt = Date.now();

    // 如果消息数量超过限制，移除最早的消息
    if (dialogue.messages.length > this.config.maxContextMessages) {
      dialogue.messages.shift();
    }

    // 自动生成摘要（如果启用）
    if (this.config.autoGenerateSummaries && dialogue.messages.length >= 5) {
      this.generateDialogueSummary(dialogue.id).catch(error => {
        console.error('生成对话摘要失败:', error);
      });
    }

    return fullMessage;
  }

  /**
   * 获取当前对话的消息列表
   */
  getCurrentDialogueMessages(): AIMessage[] {
    const dialogue = this.getCurrentDialogue();
    return dialogue ? [...dialogue.messages] : [];
  }

  /**
   * 获取对话的上下文消息（用于AI模型）
   */
  getContextMessages(dialogueId?: string, limit?: number): AIMessage[] {
    const targetDialogueId = dialogueId || this.currentDialogueId;
    if (!targetDialogueId) {
      return [];
    }

    const dialogue = this.dialogues.get(targetDialogueId);
    if (!dialogue) {
      return [];
    }

    const messages = dialogue.messages;
    const effectiveLimit = limit || this.config.maxContextMessages;

    // 返回最近的消息
    return messages.slice(-effectiveLimit);
  }

  /**
   * 更新对话标题
   */
  updateDialogueTitle(dialogueId: string, newTitle: string): boolean {
    const dialogue = this.dialogues.get(dialogueId);
    if (!dialogue) {
      return false;
    }

    dialogue.title = newTitle;
    return true;
  }

  /**
   * 删除对话
   */
  deleteDialogue(dialogueId: string): boolean {
    const success = this.dialogues.delete(dialogueId);
    if (success) {
      // 同时删除关联的摘要
      this.summaries.delete(dialogueId);

      // 如果删除的是当前对话，清空当前对话ID
      if (this.currentDialogueId === dialogueId) {
        this.currentDialogueId = null;
      }

      console.log(`删除对话: ${dialogueId}`);
    }

    return success;
  }

  /**
   * 清除所有对话
   */
  clearAllDialogues(): void {
    this.dialogues.clear();
    this.summaries.clear();
    this.currentDialogueId = null;
    console.log('已清除所有对话');
  }

  /**
   * 生成对话摘要
   */
  async generateDialogueSummary(dialogueId: string): Promise<DialogueSummary | null> {
    const dialogue = this.dialogues.get(dialogueId);
    if (!dialogue || dialogue.messages.length === 0) {
      return null;
    }

    // 简单的摘要生成算法（实际项目中可以使用AI生成更智能的摘要）
    const messages = dialogue.messages;
    const userMessages = messages.filter(msg => msg.role === 'user');
    const assistantMessages = messages.filter(msg => msg.role === 'assistant');

    // 提取关键信息
    const topics = this.extractTopics(messages);
    const sentiment = this.analyzeSentiment(messages);

    // 构建摘要内容
    let summaryContent = `对话包含${messages.length}条消息（用户：${userMessages.length}条，助手：${assistantMessages.length}条）。`;

    if (topics.length > 0) {
      summaryContent += ` 主要话题：${topics.join('、')}。`;
    }

    if (sentiment !== 'neutral') {
      summaryContent += ` 整体情感倾向：${this.getSentimentText(sentiment)}。`;
    }

    // 添加最后几条重要消息的摘要
    const recentImportantMessages = messages
      .slice(-3)
      .filter(msg => msg.content.length > 10)
      .map(msg => `${msg.role}: ${msg.content.substring(0, 50)}...`);

    if (recentImportantMessages.length > 0) {
      summaryContent += ` 最近消息：${recentImportantMessages.join(' ')}`;
    }

    // 限制摘要长度
    if (summaryContent.length > this.config.summaryMaxLength) {
      summaryContent = summaryContent.substring(0, this.config.summaryMaxLength - 3) + '...';
    }

    const summary: DialogueSummary = {
      id: `summary_${dialogueId}`,
      dialogueId,
      content: summaryContent,
      generatedAt: Date.now(),
      keyTopics: topics,
      sentiment,
    };

    this.summaries.set(dialogueId, summary);
    return summary;
  }

  /**
   * 提取对话主题
   */
  private extractTopics(messages: AIMessage[]): string[] {
    const topics = new Set<string>();
    const commonTopics = ['塔罗牌', '占卜', '命运', '命途', '星神', '过去', '现在', '未来', '建议', '问题'];

    const allContent = messages.map(msg => msg.content).join(' ');

    commonTopics.forEach(topic => {
      if (allContent.includes(topic)) {
        topics.add(topic);
      }
    });

    // 添加一些基于消息内容的简单分析
    if (messages.some(msg => msg.content.includes('?'))) {
      topics.add('提问');
    }

    if (messages.some(msg => msg.content.includes('谢谢') || msg.content.includes('感谢'))) {
      topics.add('感谢');
    }

    if (messages.some(msg => msg.content.length > 100)) {
      topics.add('详细解读');
    }

    return Array.from(topics);
  }

  /**
   * 分析对话情感
   */
  private analyzeSentiment(messages: AIMessage[]): DialogueSummary['sentiment'] {
    const positiveWords = ['好', '喜欢', '开心', '高兴', '谢谢', '感谢', '棒', '优秀', '美丽', '优雅'];
    const negativeWords = ['不好', '讨厌', '伤心', '难过', '问题', '困难', '糟糕', '失望', '担心', '害怕'];

    let positiveCount = 0;
    let negativeCount = 0;

    const allContent = messages.map(msg => msg.content).join(' ').toLowerCase();

    positiveWords.forEach(word => {
      if (allContent.includes(word)) {
        positiveCount++;
      }
    });

    negativeWords.forEach(word => {
      if (allContent.includes(word)) {
        negativeCount++;
      }
    });

    if (positiveCount > negativeCount * 2) {
      return 'positive';
    } else if (negativeCount > positiveCount * 2) {
      return 'negative';
    } else if (positiveCount > 0 && negativeCount > 0) {
      return 'mixed';
    } else {
      return 'neutral';
    }
  }

  /**
   * 获取情感文本描述
   */
  private getSentimentText(sentiment: DialogueSummary['sentiment']): string {
    switch (sentiment) {
      case 'positive': return '积极';
      case 'negative': return '消极';
      case 'mixed': return '复杂';
      default: return '中性';
    }
  }

  /**
   * 获取对话摘要
   */
  getDialogueSummary(dialogueId: string): DialogueSummary | null {
    return this.summaries.get(dialogueId) || null;
  }

  /**
   * 启动清理定时器
   */
  private startCleanupTimer(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }

    this.cleanupTimer = setInterval(() => {
      this.cleanupOldDialogues();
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
   * 清理旧对话
   */
  private cleanupOldDialogues(): void {
    if (this.dialogues.size <= this.config.maxHistoryDialogues) {
      return;
    }

    const dialoguesArray = Array.from(this.dialogues.values());
    const sortedDialogues = dialoguesArray.sort((a, b) => a.lastActiveAt - b.lastActiveAt);

    const dialoguesToRemove = sortedDialogues.slice(0, this.dialogues.size - this.config.maxHistoryDialogues);

    dialoguesToRemove.forEach(dialogue => {
      this.dialogues.delete(dialogue.id);
      this.summaries.delete(dialogue.id);
    });

    if (dialoguesToRemove.length > 0) {
      console.log(`清理了${dialoguesToRemove.length}个旧对话`);
    }
  }

  /**
   * 删除最旧的对话
   */
  private removeOldestDialogue(): void {
    if (this.dialogues.size === 0) {
      return;
    }

    const dialoguesArray = Array.from(this.dialogues.values());
    const oldestDialogue = dialoguesArray.reduce((oldest, current) => {
      return current.lastActiveAt < oldest.lastActiveAt ? current : oldest;
    });

    this.dialogues.delete(oldestDialogue.id);
    this.summaries.delete(oldestDialogue.id);

    if (this.currentDialogueId === oldestDialogue.id) {
      this.currentDialogueId = null;
    }
  }

  /**
   * 导出对话数据
   */
  exportDialogues(): string {
    const exportData = {
      dialogues: Array.from(this.dialogues.values()),
      summaries: Array.from(this.summaries.values()),
      currentDialogueId: this.currentDialogueId,
      exportedAt: new Date().toISOString(),
      version: '1.0',
    };

    return JSON.stringify(exportData, null, 2);
  }

  /**
   * 导入对话数据
   */
  importDialogues(data: string): boolean {
    try {
      const importData = JSON.parse(data);

      if (importData.dialogues && Array.isArray(importData.dialogues)) {
        // 清空现有数据
        this.dialogues.clear();
        this.summaries.clear();

        // 导入对话
        importData.dialogues.forEach((dialogue: DialogueContext) => {
          this.dialogues.set(dialogue.id, dialogue);
        });

        // 导入摘要
        if (importData.summaries && Array.isArray(importData.summaries)) {
          importData.summaries.forEach((summary: DialogueSummary) => {
            this.summaries.set(summary.dialogueId, summary);
          });
        }

        // 设置当前对话
        if (importData.currentDialogueId && this.dialogues.has(importData.currentDialogueId)) {
          this.currentDialogueId = importData.currentDialogueId;
        }

        console.log(`成功导入${importData.dialogues.length}个对话`);
        return true;
      }
    } catch (error) {
      console.error('导入对话数据失败:', error);
    }

    return false;
  }

  /**
   * 销毁对话状态管理器
   */
  destroy(): void {
    this.stopCleanupTimer();
    this.dialogues.clear();
    this.summaries.clear();
    this.currentDialogueId = null;
    this.isInitialized = false;
    console.log('对话状态管理器已销毁');
  }
}