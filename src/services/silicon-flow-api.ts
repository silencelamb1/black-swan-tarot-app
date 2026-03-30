/**
 * 硅基流动API客户端
 * 提供与硅基流动AI服务的通信能力
 */

import { ApiResponse } from '@/types';

/**
 * 硅基流动API配置
 */
export interface SiliconFlowConfig {
  /** API基础URL */
  baseUrl: string;
  /** API密钥 */
  apiKey: string;
  /** 默认模型 */
  defaultModel: string;
  /** 请求超时时间（毫秒） */
  timeout: number;
  /** 最大重试次数 */
  maxRetries: number;
  /** 是否启用流式响应 */
  enableStreaming: boolean;
}

/**
 * 聊天消息格式
 */
export interface ChatMessage {
  /** 角色 */
  role: 'user' | 'assistant' | 'system';
  /** 内容 */
  content: string;
  /** 消息ID（可选） */
  id?: string;
  /** 时间戳（可选） */
  timestamp?: number;
}

/**
 * 聊天补全请求
 */
export interface ChatCompletionRequest {
  /** 消息列表 */
  messages: ChatMessage[];
  /** 模型名称 */
  model?: string;
  /** 温度（0-2） */
  temperature?: number;
  /** 最大令牌数 */
  max_tokens?: number;
  /** 是否流式输出 */
  stream?: boolean;
  /** 停止词 */
  stop?: string[];
  /** 频率惩罚 */
  frequency_penalty?: number;
  /** 存在惩罚 */
  presence_penalty?: number;
}

/**
 * 聊天补全响应（非流式）
 */
export interface ChatCompletionResponse {
  /** 响应ID */
  id: string;
  /** 模型名称 */
  model: string;
  /** 创建时间戳 */
  created: number;
  /** 选择列表 */
  choices: Array<{
    /** 索引 */
    index: number;
    /** 消息 */
    message: ChatMessage;
    /** 完成原因 */
    finish_reason: string;
  }>;
  /** 使用情况 */
  usage: {
    /** 提示令牌数 */
    prompt_tokens: number;
    /** 完成令牌数 */
    completion_tokens: number;
    /** 总令牌数 */
    total_tokens: number;
  };
}

/**
 * 流式响应块
 */
export interface ChatCompletionChunk {
  /** 响应ID */
  id: string;
  /** 模型名称 */
  model: string;
  /** 创建时间戳 */
  created: number;
  /** 选择列表 */
  choices: Array<{
    /** 索引 */
    index: number;
    /** 增量消息 */
    delta: Partial<ChatMessage>;
    /** 完成原因（如果有） */
    finish_reason?: string;
  }>;
}

/**
 * 硅基流动API客户端错误类型
 */
export class SiliconFlowApiError extends Error {
  /** 错误代码 */
  code?: string;
  /** HTTP状态码 */
  status?: number;
  /** 原始错误 */
  originalError?: unknown;

  constructor(
    message: string,
    options?: {
      code?: string;
      status?: number;
      originalError?: unknown;
    }
  ) {
    super(message);
    this.name = 'SiliconFlowApiError';
    this.code = options?.code;
    this.status = options?.status;
    this.originalError = options?.originalError;
  }
}

/**
 * 硅基流动API客户端
 */
export class SiliconFlowApiClient {
  private static instance: SiliconFlowApiClient;
  private config: SiliconFlowConfig;
  private isInitialized = false;

  /** 默认配置 */
  private static readonly DEFAULT_CONFIG: SiliconFlowConfig = {
    baseUrl: import.meta.env.VITE_SILICON_FLOW_API_BASE_URL || 'https://api.siliconflow.cn/v1',
    apiKey: import.meta.env.VITE_SILICON_FLOW_API_KEY || '',
    defaultModel: 'deepseek-ai/DeepSeek-V3.2',
    timeout: 30000,
    maxRetries: 3,
    enableStreaming: true,
  };

  private constructor(config?: Partial<SiliconFlowConfig>) {
    this.config = { ...SiliconFlowApiClient.DEFAULT_CONFIG, ...config };
  }

  /**
   * 获取API客户端单例
   */
  static getInstance(config?: Partial<SiliconFlowConfig>): SiliconFlowApiClient {
    if (!SiliconFlowApiClient.instance) {
      SiliconFlowApiClient.instance = new SiliconFlowApiClient(config);
    }
    return SiliconFlowApiClient.instance;
  }

  /**
   * 初始化API客户端
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      return;
    }

    if (!this.config.apiKey) {
      console.warn('硅基流动API密钥未配置，部分功能可能受限');
    }

    this.isInitialized = true;
    console.log('硅基流动API客户端初始化完成');
  }

  /**
   * 获取当前配置
   */
  getConfig(): SiliconFlowConfig {
    return { ...this.config };
  }

  /**
   * 更新配置
   */
  updateConfig(updates: Partial<SiliconFlowConfig>): void {
    this.config = { ...this.config, ...updates };
    console.log('硅基流动API配置已更新');
  }

  /**
   * 发送HTTP请求
   */
  private async request<T = any>(
    endpoint: string,
    options: RequestInit & {
      timeout?: number;
      retryCount?: number;
    } = {}
  ): Promise<ApiResponse<T>> {
    const {
      timeout = this.config.timeout,
      retryCount = 0,
      ...requestOptions
    } = options;

    const url = `${this.config.baseUrl}${endpoint}`;
    const headers = new Headers(requestOptions.headers);

    // 设置认证头
    if (this.config.apiKey) {
      headers.set('Authorization', `Bearer ${this.config.apiKey}`);
    }

    // 设置默认头
    if (!headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    headers.set('Accept', 'application/json');

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
      const response = await fetch(url, {
        ...requestOptions,
        headers,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
        let errorCode: string | undefined;

        try {
          const errorData = await response.json();
          errorMessage = errorData.error?.message || errorData.message || errorMessage;
          errorCode = errorData.error?.code;
        } catch {
          // 忽略JSON解析错误
        }

        // 如果是身份验证错误，清除API密钥
        if (response.status === 401) {
          console.error('API认证失败，请检查API密钥');
        }

        throw new SiliconFlowApiError(errorMessage, {
          code: errorCode,
          status: response.status,
        });
      }

      const data = await response.json();

      return {
        success: true,
        data,
        timestamp: Date.now(),
      };
    } catch (error) {
      clearTimeout(timeoutId);

      // 如果是中止错误，转换为超时错误
      if (error instanceof DOMException && error.name === 'AbortError') {
        error = new SiliconFlowApiError(`请求超时 (${timeout}ms)`);
      }

      // 如果是网络错误或服务不可用，尝试重试
      const isRetryable =
        error instanceof SiliconFlowApiError
          ? error.status && error.status >= 500
          : true;

      if (isRetryable && retryCount < this.config.maxRetries) {
        console.log(`请求失败，第${retryCount + 1}次重试...`, error);

        // 指数退避延迟
        const delay = Math.pow(2, retryCount) * 1000;
        await new Promise(resolve => setTimeout(resolve, delay));

        return this.request<T>(endpoint, {
          ...options,
          retryCount: retryCount + 1,
        });
      }

      // 重试次数用尽或不可重试的错误
      const apiError = error instanceof SiliconFlowApiError
        ? error
        : new SiliconFlowApiError('请求失败', { originalError: error });

      return {
        success: false,
        error: apiError.message,
        errorCode: apiError.code,
        timestamp: Date.now(),
      };
    }
  }

  /**
   * 聊天补全（非流式）
   */
  async createChatCompletion(
    request: ChatCompletionRequest
  ): Promise<ApiResponse<ChatCompletionResponse>> {
    const endpoint = '/chat/completions';

    const payload: ChatCompletionRequest = {
      model: request.model || this.config.defaultModel,
      temperature: request.temperature ?? 0.7,
      max_tokens: request.max_tokens ?? 1000,
      ...request,
      stream: false, // 确保非流式
    };

    return this.request<ChatCompletionResponse>(endpoint, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  /**
   * 流式聊天补全
   */
  async createChatCompletionStream(
    request: ChatCompletionRequest,
    onChunk: (chunk: ChatCompletionChunk) => void,
    onError?: (error: SiliconFlowApiError) => void,
    onComplete?: () => void
  ): Promise<void> {
    if (!this.config.enableStreaming) {
      const error = new SiliconFlowApiError('流式响应未启用');
      onError?.(error);
      throw error;
    }

    const endpoint = '/chat/completions';

    const payload: ChatCompletionRequest = {
      model: request.model || this.config.defaultModel,
      temperature: request.temperature ?? 0.7,
      max_tokens: request.max_tokens ?? 1000,
      ...request,
      stream: true, // 确保流式
    };

    const url = `${this.config.baseUrl}${endpoint}`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Accept': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    };

    if (this.config.apiKey) {
      headers['Authorization'] = `Bearer ${this.config.apiKey}`;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        let errorMessage = `HTTP ${response.status}: ${response.statusText}`;

        try {
          const errorData = await response.json();
          errorMessage = errorData.error?.message || errorData.message || errorMessage;
        } catch {
          // 忽略JSON解析错误
        }

        throw new SiliconFlowApiError(errorMessage, {
          status: response.status,
        });
      }

      if (!response.body) {
        throw new SiliconFlowApiError('响应体为空');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      try {
        while (true) {
          const { done, value } = await reader.read();

          if (done) {
            break;
          }

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (line.trim() === '') continue;
            if (!line.startsWith('data: ')) continue;

            const data = line.slice(6);
            if (data === '[DONE]') {
              onComplete?.();
              return;
            }

            try {
              const chunk: ChatCompletionChunk = JSON.parse(data);
              onChunk(chunk);
            } catch (error) {
              console.error('解析流式响应块失败:', error, '原始数据:', data);
            }
          }
        }
      } finally {
        reader.releaseLock();
      }
    } catch (error) {
      clearTimeout(timeoutId);

      const apiError = error instanceof SiliconFlowApiError
        ? error
        : new SiliconFlowApiError('流式请求失败', { originalError: error });

      onError?.(apiError);
      throw apiError;
    }
  }

  /**
   * 测试API连接
   */
  async testConnection(): Promise<ApiResponse<{ valid: boolean }>> {
    try {
      // 发送一个简单的请求来测试连接
      const response = await this.request('/models', { method: 'GET' });

      if (response.success) {
        return {
          success: true,
          data: { valid: true },
          timestamp: Date.now(),
        };
      } else {
        return {
          success: false,
          error: response.error,
          errorCode: response.errorCode,
          timestamp: Date.now(),
        };
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '未知错误',
        timestamp: Date.now(),
      };
    }
  }

  /**
   * 销毁客户端
   */
  destroy(): void {
    this.isInitialized = false;
    console.log('硅基流动API客户端已销毁');
  }
}