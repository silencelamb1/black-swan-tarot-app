/**
 * 占卜解读服务
 * 实现完整的AI解读生成流程：牌阵数据→提示词组装→API调用→回复处理
 */

import { CardInSpread, TarotCard, FatePath, AIMessage } from '@/types';
import { WorldviewAnalysis } from '@/types/worldview-analysis';
import { PromptService } from './prompt-service';
import { ChatService } from './chat-service';
import { WorldviewService } from './worldview-service';
import { getTarotCardById } from '@/models/tarot-cards';
import { getFatePathById } from '@/models/fate-paths';

/**
 * 解读生成配置
 */
export interface InterpretationConfig {
  /** 是否包含命途分析 */
  includeFateAnalysis: boolean;
  /** 是否包含星神引用 */
  includeAeons: boolean;
  /** 是否包含结局分类 */
  includeEnding: boolean;
  /** 分析复杂度 */
  complexity: 'simple' | 'standard' | 'detailed';
  /** 温度设置 */
  temperature: number;
  /** 最大令牌数 */
  maxTokens: number;
  /** 是否流式输出 */
  stream: boolean;
}

/**
 * 解读结果
 */
export interface InterpretationResult {
  /** 解读文本 */
  interpretation: string;
  /** 世界观分析 */
  worldviewAnalysis: WorldviewAnalysis;
  /** 原始牌阵数据 */
  cardSpread: CardInSpread[];
  /** 用户问题（如果有） */
  userQuestion?: string;
  /** 生成时间戳 */
  generatedAt: number;
  /** 是否使用降级 */
  isFallback?: boolean;
  /** 降级原因（如果使用） */
  fallbackReason?: 'cache' | 'preset' | 'offline';
}

/**
 * 流式解读回调
 */
export interface StreamingInterpretationCallbacks {
  /** 当有新内容块时调用 */
  onChunk: (chunk: string, fullContent: string) => void;
  /** 当世界观分析准备好时调用 */
  onWorldviewReady?: (analysis: WorldviewAnalysis) => void;
  /** 当完成时调用 */
  onComplete?: (result: InterpretationResult) => void;
  /** 当错误时调用（会自动降级） */
  onError?: (error: Error) => void;
}

/**
 * 占卜解读服务
 */
export class DivinationInterpretationService {
  private static instance: DivinationInterpretationService;
  private promptService: PromptService;
  private chatService: ChatService;
  private worldviewService: WorldviewService;
  private isInitialized = false;
  private apiAvailable = true; // 默认假设API可用，在初始化时检测

  /** 默认配置 */
  private static readonly DEFAULT_CONFIG: InterpretationConfig = {
    includeFateAnalysis: true,
    includeAeons: true,
    includeEnding: true,
    complexity: 'standard',
    temperature: 0.7, // 降低温度以获得更确定的输出
    maxTokens: 500,   // 进一步减少最大令牌数以加快生成速度
    stream: true,     // 启用流式输出以提供实时反馈
  };

  /** AI调用超时时间（毫秒） */
  private static readonly AI_TIMEOUT_MS = 45000; // 增加超时时间到45秒以应对网络波动

  private constructor() {
    this.promptService = PromptService.getInstance();
    this.chatService = ChatService.getInstance();
    this.worldviewService = new WorldviewService();
  }

  /**
   * 获取占卜解读服务单例
   */
  static getInstance(): DivinationInterpretationService {
    if (!DivinationInterpretationService.instance) {
      DivinationInterpretationService.instance = new DivinationInterpretationService();
    }
    return DivinationInterpretationService.instance;
  }

  /**
   * 初始化服务
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      return;
    }

    // 初始化依赖服务
    await this.promptService.initialize();
    await this.chatService.initialize();

    // 测试API连接（带超时）
    this.apiAvailable = await this.testApiConnection();

    if (!this.apiAvailable) {
      console.warn('API连接不可用，将使用降级解读模式');
    }

    this.isInitialized = true;
    console.log('占卜解读服务初始化完成', { apiAvailable: this.apiAvailable });
  }

  /**
   * 生成塔罗牌解读（非流式）
   */
  async generateInterpretation(
    cardSpread: CardInSpread[],
    userQuestion?: string,
    config: Partial<InterpretationConfig> = {}
  ): Promise<InterpretationResult> {
    await this.ensureInitialized();

    // 合并配置
    const mergedConfig: InterpretationConfig = {
      ...DivinationInterpretationService.DEFAULT_CONFIG,
      ...config,
    };

    console.log('开始生成塔罗牌解读...', {
      牌阵数量: cardSpread.length,
      用户问题: userQuestion || '无',
      配置: mergedConfig,
      api可用: this.apiAvailable,
    });

    // 如果API不可用，直接使用降级解读
    if (!this.apiAvailable) {
      console.log('API不可用，直接使用降级解读');
      return this.getFallbackInterpretation(cardSpread, userQuestion, new Error('API不可用'));
    }

    try {
      // 1. 获取塔罗牌详细信息
      const tarotCards = this.getTarotCardsDetails(cardSpread);
      if (tarotCards.length !== cardSpread.length) {
        throw new Error('部分塔罗牌数据缺失，无法生成解读');
      }

      // 2. 生成世界观分析
      const worldviewAnalysis = await this.generateWorldviewAnalysis(cardSpread, mergedConfig);

      // 3. 构建提示词
      const prompt = this.buildInterpretationPrompt(
        cardSpread,
        tarotCards,
        userQuestion,
        worldviewAnalysis,
        mergedConfig
      );

      // 4. 调用AI生成解读（带超时控制）
      const interpretation = await this.generateAIInterpretationWithTimeout(prompt, mergedConfig);

      // 5. 返回结果
      const result: InterpretationResult = {
        interpretation,
        worldviewAnalysis,
        cardSpread,
        userQuestion,
        generatedAt: Date.now(),
      };

      console.log('塔罗牌解读生成完成');
      return result;
    } catch (error) {
      console.error('生成塔罗牌解读失败:', error);

      // 降级处理：返回预设模板解读
      return this.getFallbackInterpretation(cardSpread, userQuestion, error);
    }
  }

  /**
   * 生成流式塔罗牌解读
   */
  async generateStreamingInterpretation(
    cardSpread: CardInSpread[],
    callbacks: StreamingInterpretationCallbacks,
    userQuestion?: string,
    config: Partial<InterpretationConfig> = {}
  ): Promise<void> {
    await this.ensureInitialized();

    // 合并配置
    const mergedConfig: InterpretationConfig = {
      ...DivinationInterpretationService.DEFAULT_CONFIG,
      ...config,
    };

    console.log('开始生成流式塔罗牌解读...', {
      牌阵数量: cardSpread.length,
      用户问题: userQuestion || '无',
      api可用: this.apiAvailable,
    });

    try {
      // 1. 获取塔罗牌详细信息
      const tarotCards = this.getTarotCardsDetails(cardSpread);
      if (tarotCards.length !== cardSpread.length) {
        throw new Error('部分塔罗牌数据缺失，无法生成解读');
      }

      // 2. 生成世界观分析（同步完成）
      const worldviewAnalysis = await this.generateWorldviewAnalysis(cardSpread, mergedConfig);
      callbacks.onWorldviewReady?.(worldviewAnalysis);

      // 3. 构建提示词
      const prompt = this.buildInterpretationPrompt(
        cardSpread,
        tarotCards,
        userQuestion,
        worldviewAnalysis,
        mergedConfig
      );

      // 如果API不可用，直接使用降级流式解读
      if (!this.apiAvailable) {
        console.log('API不可用，使用降级流式解读');
        await this.generateFallbackStreamingInterpretation(
          cardSpread,
          userQuestion,
          worldviewAnalysis,
          callbacks
        );
        return;
      }

      try {
        // 4. 调用AI生成流式解读
        await this.generateStreamingAIInterpretation(
          prompt,
          worldviewAnalysis,
          cardSpread,
          userQuestion,
          callbacks,
          mergedConfig
        );
      } catch (error) {
        console.error('流式AI解读失败，降级处理:', error);
        callbacks.onError?.(error as Error);
        // 降级到模拟流式解读
        await this.generateFallbackStreamingInterpretation(
          cardSpread,
          userQuestion,
          worldviewAnalysis,
          callbacks
        );
      }
    } catch (error) {
      console.error('流式解读准备失败:', error);
      callbacks.onError?.(error as Error);
      // 生成降级的世界观分析和流式解读
      const fallbackResult = await this.getFallbackInterpretation(cardSpread, userQuestion, error);
      callbacks.onWorldviewReady?.(fallbackResult.worldviewAnalysis);
      await this.simulateStreamingContent(fallbackResult.interpretation, callbacks, fallbackResult);
    }
  }

  /**
   * 生成流式AI解读
   */
  private async generateStreamingAIInterpretation(
    prompt: string,
    worldviewAnalysis: WorldviewAnalysis,
    cardSpread: CardInSpread[],
    userQuestion: string | undefined,
    callbacks: StreamingInterpretationCallbacks,
    config: InterpretationConfig
  ): Promise<void> {
    const systemPrompt = prompt;
    const userMessage = '请为我解读这个牌阵。';

    // 构建消息列表
    const messages: AIMessage[] = [
      {
        id: this.generateId(),
        role: 'user',
        content: userMessage,
        timestamp: Date.now(),
      },
    ];

    let fullContent = '';

    await this.chatService.generateStreamingChatResponse(
      messages,
      (chunk, fullMessage) => {
        fullContent = fullMessage;
        // 不立即显示原始流式内容，等待分段输出
        // callbacks.onChunk(chunk, fullMessage);
      },
      {
        systemPrompt,
        temperature: config.temperature,
        maxTokens: config.maxTokens,
        stream: true,
      }
    );

    // 将解读分成四个部分并模拟分段流式输出
    await this.streamInterpretationInParts(fullContent, callbacks);

    // 完成
    const result: InterpretationResult = {
      interpretation: fullContent,
      worldviewAnalysis,
      cardSpread,
      userQuestion,
      generatedAt: Date.now(),
    };
    callbacks.onComplete?.(result);
  }

  /**
   * 将解读分成四个部分进行流式输出：过去、现在、未来、总结
   */
  private async streamInterpretationInParts(
    fullInterpretation: string,
    callbacks: StreamingInterpretationCallbacks
  ): Promise<void> {
    console.log('开始分段流式输出解读');

    // 清空之前的流式内容，准备分段显示
    callbacks.onChunk('', '');

    // 分割解读文本为段落
    const paragraphs = fullInterpretation.split(/\n\n+/).filter(p => p.trim().length > 0);

    if (paragraphs.length === 0) {
      // 如果没有段落，直接输出整个内容
      await this.simulatePartialStreamingContent(fullInterpretation, callbacks);
      return;
    }

    // 将段落分成四组：过去、现在、未来、总结
    const partCount = 4;
    const partSize = Math.ceil(paragraphs.length / partCount);
    const parts: string[] = [];

    for (let i = 0; i < partCount; i++) {
      const start = i * partSize;
      const end = Math.min(start + partSize, paragraphs.length);
      if (start < paragraphs.length) {
        const partParagraphs = paragraphs.slice(start, end);
        parts.push(partParagraphs.join('\n\n'));
      }
    }

    // 如果不足4部分，用空字符串填充
    while (parts.length < partCount) {
      parts.push('');
    }

    // 分段标题
    const partTitles = ['过去', '现在', '未来', '从整体来看'];

    // 按顺序输出每个部分
    for (let i = 0; i < parts.length; i++) {
      const partTitle = partTitles[i];
      const partContent = parts[i];

      if (!partContent.trim()) continue;

      // 添加分段标题
      const titleSegment = `\n\n【${partTitle}】\n`;
      callbacks.onChunk(titleSegment, titleSegment);
      await this.delay(100);

      // 模拟流式输出该部分内容
      await this.simulatePartialStreamingContent(partContent, callbacks);

      // 部分之间的延迟
      if (i < parts.length - 1) {
        await this.delay(800);
      }
    }

    console.log('分段流式输出完成');
  }

  /**
   * 延迟函数
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * 模拟分段内容的流式输出（不调用onComplete）
   */
  private async simulatePartialStreamingContent(
    content: string,
    callbacks: StreamingInterpretationCallbacks
  ): Promise<void> {
    // 按字符分割来模拟流式输出
    const chunkSize = 3; // 每次输出的字符数
    let currentContent = '';

    for (let i = 0; i < content.length; i += chunkSize) {
      const chunk = content.slice(i, i + chunkSize);
      currentContent += chunk;
      callbacks.onChunk(chunk, currentContent);

      // 随机延迟模拟打字效果
      const delay = 20 + Math.random() * 30; // 20-50ms
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  /**
   * 生成降级流式解读
   */
  private async generateFallbackStreamingInterpretation(
    cardSpread: CardInSpread[],
    userQuestion: string | undefined,
    worldviewAnalysis: WorldviewAnalysis,
    callbacks: StreamingInterpretationCallbacks
  ): Promise<void> {
    // 获取塔罗牌详细信息
    const tarotCards = this.getTarotCardsDetails(cardSpread);

    // 构建降级解读文本
    const interpretation = this.buildFallbackInterpretation(tarotCards, userQuestion, worldviewAnalysis);

    // 模拟流式输出
    await this.simulateStreamingContent(interpretation, callbacks, {
      interpretation,
      worldviewAnalysis,
      cardSpread,
      userQuestion,
      generatedAt: Date.now(),
      isFallback: true,
      fallbackReason: 'preset',
    });
  }

  /**
   * 模拟流式输出内容（用于降级）
   */
  private async simulateStreamingContent(
    content: string,
    callbacks: StreamingInterpretationCallbacks,
    finalResult?: InterpretationResult
  ): Promise<void> {
    // 按字符或句子分割来模拟流式输出
    const chunkSize = 3; // 每次输出的字符数
    let currentContent = '';

    for (let i = 0; i < content.length; i += chunkSize) {
      const chunk = content.slice(i, i + chunkSize);
      currentContent += chunk;
      callbacks.onChunk(chunk, currentContent);

      // 随机延迟模拟打字效果
      const delay = 20 + Math.random() * 30; // 20-50ms
      await new Promise(resolve => setTimeout(resolve, delay));
    }

    if (finalResult) {
      callbacks.onComplete?.(finalResult);
    }
  }

  /**
   * 获取塔罗牌详细信息
   */
  private getTarotCardsDetails(cardSpread: CardInSpread[]): Array<{
    card: TarotCard;
    position: 'past' | 'present' | 'future';
    isReversed: boolean;
  }> {
    return cardSpread.map(cardInfo => {
      const card = getTarotCardById(cardInfo.cardId);
      if (!card) {
        throw new Error(`未找到ID为${cardInfo.cardId}的塔罗牌`);
      }

      return {
        card,
        position: cardInfo.position,
        isReversed: cardInfo.isReversed,
      };
    });
  }

  /**
   * 生成世界观分析
   */
  private async generateWorldviewAnalysis(
    cardSpread: CardInSpread[],
    config: InterpretationConfig
  ): Promise<WorldviewAnalysis> {
    return this.worldviewService.analyzeSpread(cardSpread, {
      includeSecondary: config.includeFateAnalysis,
      includeAeons: config.includeAeons,
      includeEnding: config.includeEnding,
      complexity: config.complexity,
    });
  }

  /**
   * 构建解读提示词
   */
  private buildInterpretationPrompt(
    _cardSpread: CardInSpread[],
    tarotCards: Array<{
      card: TarotCard;
      position: 'past' | 'present' | 'future';
      isReversed: boolean;
    }>,
    userQuestion: string | undefined,
    worldviewAnalysis: WorldviewAnalysis,
    config: InterpretationConfig
  ): string {
    // 准备命途信息（如果包含）
    let fatePathsInfo;
    if (config.includeFateAnalysis && worldviewAnalysis.fateAnalysis) {
      const fateAnalysis = worldviewAnalysis.fateAnalysis;
      const primaryFatePath = getFatePathById(fateAnalysis.primary.path as FatePath);
      const secondaryFatePath = fateAnalysis.secondary ?
        getFatePathById(fateAnalysis.secondary.path as FatePath) : undefined;

      if (primaryFatePath) {
        fatePathsInfo = {
          primary: primaryFatePath,
          secondary: secondaryFatePath,
          confidence: fateAnalysis.confidence,
        };
      }
    }

    // 准备星神信息（如果包含）
    let aeonsInfo;
    if (config.includeAeons && worldviewAnalysis.aeons) {
      aeonsInfo = worldviewAnalysis.aeons;
    }

    // 准备结局信息（如果包含）
    let endingInfo;
    if (config.includeEnding && worldviewAnalysis.ending) {
      endingInfo = {
        type: worldviewAnalysis.ending.type,
        confidence: worldviewAnalysis.ending.confidence,
        reasons: worldviewAnalysis.ending.reasons,
      };
    }

    // 使用提示词服务构建提示词
    return this.promptService.buildTarotInterpretationPrompt(
      tarotCards,
      userQuestion,
      fatePathsInfo as any, // 类型转换
      aeonsInfo,
      endingInfo
    );
  }

  /**
   * 生成AI解读（带超时控制）
   */
  private async generateAIInterpretationWithTimeout(
    prompt: string,
    config: InterpretationConfig
  ): Promise<string> {
    try {
      // 设置超时
      const timeoutPromise = new Promise<string>((_, reject) => {
        setTimeout(() => {
          reject(new Error(`AI解读调用超时 (${DivinationInterpretationService.AI_TIMEOUT_MS}ms)`));
        }, DivinationInterpretationService.AI_TIMEOUT_MS);
      });

      // 执行AI调用
      const aiPromise = this.generateAIInterpretation(prompt, config);

      // 竞速：要么AI完成，要么超时
      return await Promise.race([aiPromise, timeoutPromise]);
    } catch (error) {
      console.error('AI解读生成失败（带超时）:', error);
      throw error;
    }
  }

  /**
   * 生成AI解读
   */
  private async generateAIInterpretation(
    prompt: string,
    config: InterpretationConfig
  ): Promise<string> {
    // 使用聊天服务生成回复
    // 注意：这里我们需要直接使用提示词作为系统提示，而不是对话历史
    // 由于chat-service期望对话消息，我们创建一个简单的消息结构

    const systemPrompt = prompt;
    const userMessage = '请为我解读这个牌阵。';

    // 构建消息列表
    const messages = [
      {
        id: this.generateId(),
        role: 'user' as const,
        content: userMessage,
        timestamp: Date.now(),
      },
    ];

    try {
      const response = await this.chatService.generateChatResponse(messages, {
        systemPrompt,
        temperature: config.temperature,
        maxTokens: config.maxTokens,
        stream: config.stream,
      });

      return response.content;
    } catch (error) {
      console.error('AI解读生成失败:', error);
      throw error;
    }
  }

  /**
   * 获取降级解读（当AI服务不可用时）
   */
  private async getFallbackInterpretation(
    cardSpread: CardInSpread[],
    userQuestion: string | undefined,
    _originalError: any
  ): Promise<InterpretationResult> {
    console.log('使用降级解读（预设模板）');

    // 生成简化的世界观分析
    const worldviewAnalysis = await this.worldviewService.analyzeSpread(cardSpread, {
      includeSecondary: true,
      includeAeons: true,
      includeEnding: true,
      complexity: 'simple',
    });

    // 获取塔罗牌详细信息
    const tarotCards = this.getTarotCardsDetails(cardSpread);

    // 构建简单的解读文本
    const interpretation = this.buildFallbackInterpretation(tarotCards, userQuestion, worldviewAnalysis);

    return {
      interpretation,
      worldviewAnalysis,
      cardSpread,
      userQuestion,
      generatedAt: Date.now(),
      isFallback: true,
      fallbackReason: 'preset',
    };
  }

  /**
   * 构建降级解读文本
   */
  private buildFallbackInterpretation(
    tarotCards: Array<{
      card: TarotCard;
      position: 'past' | 'present' | 'future';
      isReversed: boolean;
    }>,
    userQuestion: string | undefined,
    worldviewAnalysis: WorldviewAnalysis
  ): string {
    const primaryFatePath = worldviewAnalysis.fateAnalysis.primary.path;
    const fatePathName = this.getFatePathChineseName(primaryFatePath);
    const questionPart = userQuestion ? `关于${userQuestion.substring(0, 50)}，` : '';

    let interpretation = '';

    // 开场白
    interpretation += `${questionPart}我看到了命运的丝线。\n\n`;

    // 过去
    const pastCard = tarotCards.find(c => c.position === 'past');
    if (pastCard) {
      const pastMeaning = pastCard.isReversed ? pastCard.card.reversedMeaning : pastCard.card.uprightMeaning;
      interpretation += `【过去】\n让我们先看看过去。你抽到的是${pastCard.card.name}，${pastCard.isReversed ? '逆位' : '正位'}。这张牌代表${pastMeaning}。\n\n`;
    }

    // 现在
    const presentCard = tarotCards.find(c => c.position === 'present');
    if (presentCard) {
      const presentMeaning = presentCard.isReversed ? presentCard.card.reversedMeaning : presentCard.card.uprightMeaning;
      interpretation += `【现在】\n再来看看现在。现在的位置是${presentCard.card.name}，${presentCard.isReversed ? '逆位' : '正位'}。它在告诉你${presentMeaning}。\n\n`;
    }

    // 未来
    const futureCard = tarotCards.find(c => c.position === 'future');
    if (futureCard) {
      const futureMeaning = futureCard.isReversed ? futureCard.card.reversedMeaning : futureCard.card.uprightMeaning;
      interpretation += `【未来】\n最后是未来。未来显现的是${futureCard.card.name}，${futureCard.isReversed ? '逆位' : '正位'}。这预示着${futureMeaning}。\n\n`;
    }

    // 整体分析
    interpretation += `【从整体来看】\n这张牌阵显示出${fatePathName}的命途在你的命运中最为显著。${worldviewAnalysis.summary}\n\n记住，牌只是指引，真正的命运始终掌握在你手中。`;

    return interpretation;
  }

  /**
   * 获取命途中文名称
   */
  private getFatePathChineseName(fatePath: string): string {
    const nameMap: Record<string, string> = {
      preservation: '存护',
      remembrance: '记忆',
      hunt: '巡猎',
      erudition: '智识',
      harmony: '同谐',
      nihility: '虚无',
      destruction: '毁灭',
      elation: '欢愉',
    };

    return nameMap[fatePath] || fatePath;
  }


  /**
   * 生成唯一ID
   */
  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  /**
   * 测试API连接
   */
  private async testApiConnection(): Promise<boolean> {
    try {
      // 使用带超时的连接测试
      const timeoutPromise = new Promise<boolean>((_, reject) => {
        setTimeout(() => reject(new Error('API连接测试超时')), 3000);
      });

      const testPromise = this.chatService.testConnection();

      const result = await Promise.race([testPromise, timeoutPromise]);
      return result === true;
    } catch (error) {
      console.error('API连接测试失败:', error);
      return false;
    }
  }

  /**
   * 确保服务已初始化
   */
  private async ensureInitialized(): Promise<void> {
    if (!this.isInitialized) {
      await this.initialize();
    }
  }

  /**
   * 销毁服务
   */
  destroy(): void {
    this.isInitialized = false;
    console.log('占卜解读服务已销毁');
  }
}