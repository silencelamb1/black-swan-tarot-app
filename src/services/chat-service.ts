/**
 * 聊天服务
 * 提供AI对话能力，集成硅基流动API
 */

import { SiliconFlowApiClient, ChatMessage as ApiChatMessage, ChatCompletionRequest } from './silicon-flow-api';
import { AIMessage, DialogueContext } from '@/types';
import { v4 as uuidv4 } from 'uuid';

/**
 * 聊天服务配置
 */
export interface ChatServiceConfig {
  /** 默认模型 */
  defaultModel: string;
  /** 默认温度 */
  defaultTemperature: number;
  /** 最大上下文消息数 */
  maxContextMessages: number;
  /** 是否启用流式响应 */
  enableStreaming: boolean;
  /** 系统提示词 */
  systemPrompt: string;
}

/**
 * 聊天生成选项
 */
export interface ChatGenerationOptions {
  /** 模型名称 */
  model?: string;
  /** 温度 */
  temperature?: number;
  /** 最大令牌数 */
  maxTokens?: number;
  /** 是否流式输出 */
  stream?: boolean;
  /** 自定义系统提示词 */
  systemPrompt?: string;
}

/**
 * 聊天服务
 */
export class ChatService {
  private static instance: ChatService;
  private apiClient: SiliconFlowApiClient;
  private config: ChatServiceConfig;
  private isInitialized = false;

  /** 默认配置 */
  private static readonly DEFAULT_CONFIG: ChatServiceConfig = {
    defaultModel: 'deepseek-ai/DeepSeek-V3.2',
    defaultTemperature: 0.7,
    maxContextMessages: 10,
    enableStreaming: true,
    systemPrompt: '你是一位专业塔罗牌占卜师，精通《崩坏：星穹铁道》世界观。你的名字是黑天鹅，是一位优雅、神秘、充满智慧的占卜师。',
  };

  private constructor(config?: Partial<ChatServiceConfig>) {
    this.config = { ...ChatService.DEFAULT_CONFIG, ...config };
    this.apiClient = SiliconFlowApiClient.getInstance();
  }

  /**
   * 获取聊天服务单例
   */
  static getInstance(config?: Partial<ChatServiceConfig>): ChatService {
    if (!ChatService.instance) {
      ChatService.instance = new ChatService(config);
    }
    return ChatService.instance;
  }

  /**
   * 初始化聊天服务
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      return;
    }

    // 初始化API客户端
    await this.apiClient.initialize();

    this.isInitialized = true;
    console.log('聊天服务初始化完成');
  }

  /**
   * 获取当前配置
   */
  getConfig(): ChatServiceConfig {
    return { ...this.config };
  }

  /**
   * 更新配置
   */
  updateConfig(updates: Partial<ChatServiceConfig>): void {
    this.config = { ...this.config, ...updates };
    console.log('聊天服务配置已更新');
  }

  /**
   * 将AIMessage转换为API ChatMessage
   */
  private aimessageToApiMessage(message: AIMessage): ApiChatMessage {
    return {
      role: message.role,
      content: message.content,
      id: message.id,
      timestamp: message.timestamp,
    };
  }

  /**
   * 将API ChatMessage转换为AIMessage
   */
  private apiMessageToAimessage(message: ApiChatMessage, isGenerating = false): AIMessage {
    return {
      id: message.id || uuidv4(),
      role: message.role,
      content: message.content,
      timestamp: message.timestamp || Date.now(),
      isGenerating,
    };
  }

  /**
   * 构建聊天补全请求
   */
  private buildChatCompletionRequest(
    messages: AIMessage[],
    options: ChatGenerationOptions = {}
  ): ChatCompletionRequest {
    // 构建API消息列表
    const apiMessages: ApiChatMessage[] = [];

    // 添加系统提示词
    const systemPrompt = options.systemPrompt || this.config.systemPrompt;
    apiMessages.push({
      role: 'system',
      content: systemPrompt,
    });

    // 添加用户和助手消息
    const recentMessages = messages.slice(-this.config.maxContextMessages);
    recentMessages.forEach(msg => {
      apiMessages.push(this.aimessageToApiMessage(msg));
    });

    return {
      messages: apiMessages,
      model: options.model || this.config.defaultModel,
      temperature: options.temperature ?? this.config.defaultTemperature,
      max_tokens: options.maxTokens ?? 800, // 减少默认令牌数
      stream: options.stream ?? this.config.enableStreaming,
    };
  }

  /**
   * 生成聊天回复（非流式）
   */
  async generateChatResponse(
    messages: AIMessage[],
    options: ChatGenerationOptions = {}
  ): Promise<AIMessage> {
    await this.ensureInitialized();

    const request = this.buildChatCompletionRequest(messages, {
      ...options,
      stream: false,
    });

    const response = await this.apiClient.createChatCompletion(request);

    if (!response.success || !response.data) {
      throw new Error(`AI回复生成失败: ${response.error || '未知错误'}`);
    }

    const choice = response.data.choices[0];
    if (!choice || !choice.message) {
      throw new Error('AI回复格式错误');
    }

    return this.apiMessageToAimessage(choice.message);
  }

  /**
   * 生成流式聊天回复
   */
  async generateStreamingChatResponse(
    messages: AIMessage[],
    onChunk: (chunk: string, fullMessage: string) => void,
    options: ChatGenerationOptions = {}
  ): Promise<AIMessage> {
    await this.ensureInitialized();

    const request = this.buildChatCompletionRequest(messages, {
      ...options,
      stream: true,
    });

    let fullContent = '';
    const messageId = uuidv4();

    return new Promise((resolve, reject) => {
      this.apiClient.createChatCompletionStream(
        request,
        (chunk) => {
          const choice = chunk.choices[0];
          if (choice && choice.delta && choice.delta.content) {
            const content = choice.delta.content;
            fullContent += content;
            onChunk(content, fullContent);
          }
        },
        (error) => {
          reject(new Error(`流式回复失败: ${error.message}`));
        },
        () => {
          // 流式完成
          const message: AIMessage = {
            id: messageId,
            role: 'assistant',
            content: fullContent,
            timestamp: Date.now(),
          };
          resolve(message);
        }
      );
    });
  }

  /**
   * 为塔罗牌占卜生成解读
   */
  async generateTarotInterpretation(
    cardSpread: Array<{
      cardId: number;
      isReversed: boolean;
      position: 'past' | 'present' | 'future';
    }>,
    cardDefinitions: Array<{
      id: number;
      name: string;
      uprightMeaning: string;
      reversedMeaning: string;
    }>,
    userQuestion?: string
  ): Promise<string> {
    await this.ensureInitialized();

    // 构建占卜提示词
    const spreadDescription = cardSpread.map(card => {
      const cardDef = cardDefinitions.find(c => c.id === card.cardId);
      if (!cardDef) return `未知牌 (ID: ${card.cardId})`;

      const meaning = card.isReversed ? cardDef.reversedMeaning : cardDef.uprightMeaning;
      return `${card.position}: ${cardDef.name} (${card.isReversed ? '逆位' : '正位'}) - ${meaning}`;
    }).join('\n');

    const userQuestionPart = userQuestion ? `用户的问题：${userQuestion}\n` : '';

    const systemPrompt = `你是一位专业塔罗牌占卜师，精通《崩坏：星穹铁道》世界观。你的名字是黑天鹅。

请根据以下牌阵为用户进行占卜解读：
${spreadDescription}

${userQuestionPart}

请以黑天鹅的身份和口吻进行解读，要求：
1. 语言优雅、诗意、神秘，带有黑天鹅的个人风格
2. 结合《崩坏：星穹铁道》的命途、星神概念进行解读
3. 对过去、现在、未来三个位置进行连贯解读
4. 给出具体的建议和启示
5. 最后总结整体牌阵的含义

请直接开始解读，不要提及你是AI或提示词内容。`;

    const messages: AIMessage[] = [
      {
        id: uuidv4(),
        role: 'user',
        content: '请为我解读这个牌阵。',
        timestamp: Date.now(),
      },
    ];

    const response = await this.generateChatResponse(messages, {
      systemPrompt,
      temperature: 0.8,
      maxTokens: 500,
    });

    return response.content;
  }

  /**
   * 生成黑天鹅风格的对话回复
   */
  async generateBlackSwanResponse(
    dialogueContext: DialogueContext,
    userMessage: string
  ): Promise<AIMessage> {
    await this.ensureInitialized();

    // 构建消息列表
    const messages: AIMessage[] = [
      ...dialogueContext.messages.slice(-this.config.maxContextMessages),
      {
        id: uuidv4(),
        role: 'user',
        content: userMessage,
        timestamp: Date.now(),
      },
    ];

    const systemPrompt = `你是黑天鹅，《崩坏：星穹铁道》中的一位神秘占卜师。

你的性格特点：
- 优雅、神秘、充满智慧
- 语言富有诗意和隐喻
- 喜欢用塔罗牌和命运来比喻事物
- 对记忆和命运有深刻的理解
- 说话时常带有双重含义

请以黑天鹅的身份和口吻回复用户，保持角色一致性。`;

    return this.generateChatResponse(messages, {
      systemPrompt,
      temperature: 0.8,
    });
  }

  /**
   * 测试API连接
   */
  async testConnection(): Promise<boolean> {
    try {
      await this.ensureInitialized();
      const response = await this.apiClient.testConnection();
      return response.success;
    } catch (error) {
      console.error('聊天服务连接测试失败:', error);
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
   * 销毁聊天服务
   */
  destroy(): void {
    this.isInitialized = false;
    console.log('聊天服务已销毁');
  }
}