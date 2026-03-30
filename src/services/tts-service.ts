/**
 * TTS服务
 * 调用本地Gradio TTS API生成语音
 */

export interface TTSServiceConfig {
  /** Gradio API基础URL */
  baseUrl: string;
  /** 参考音频文件路径（相对或绝对） */
  speakerAudioPath: string;
  /** 请求超时时间（毫秒） */
  timeout: number;
  /** 是否启用TTS */
  enabled: boolean;
}

export interface TTSRequest {
  /** 要合成的文本 */
  text: string;
  /** 温度（采样温度） */
  temperature?: number;
  /** 情感强度 */
  emoAlpha?: number;
  /** 目标时长（秒） */
  targetDur?: number;
  /** 是否启用时长控制 */
  useSpeed?: boolean;
  /** 核采样 */
  topP?: number;
}

export interface TTSResponse {
  /** 是否成功 */
  success: boolean;
  /** 音频文件URL */
  audioUrl?: string;
  /** 错误信息 */
  error?: string;
  /** 响应时间（毫秒） */
  responseTime?: number;
}

export interface TTSProgress {
  /** 进度消息 */
  message: string;
  /** 事件类型 */
  eventType?: string;
  /** 预计等待时间 */
  estimatedWait?: number;
}

/**
 * TTS服务类
 * 提供文本转语音功能，调用本地Gradio TTS服务
 */
export class TTSService {
  private static instance: TTSService;
  private config: TTSServiceConfig;
  private isInitialized = false;
  private sessionHash: string;
  private audioCache: Map<string, string> = new Map(); // 文本到音频URL的缓存

  /** 默认配置 */
  private static readonly DEFAULT_CONFIG: TTSServiceConfig = {
    baseUrl: 'http://localhost:7860',
    speakerAudioPath: 'C:\\Users\\Administrator\\AppData\\Local\\Temp\\gradio\\15e027b9c38cc52cec8776c52241b45159fde67cad42a507b5805b50d5e94ec0\\3月25日3.wav',
    timeout: 300000, // 5分钟，TTS生成可能较慢
    enabled: true,
  };

  private constructor(config?: Partial<TTSServiceConfig>) {
    this.config = { ...TTSService.DEFAULT_CONFIG, ...config };
    this.sessionHash = this.generateSessionHash();
  }

  /**
   * 获取TTS服务单例
   */
  static getInstance(config?: Partial<TTSServiceConfig>): TTSService {
    if (!TTSService.instance) {
      TTSService.instance = new TTSService(config);
    }
    return TTSService.instance;
  }

  /**
   * 初始化TTS服务
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      return;
    }

    if (!this.config.enabled) {
      console.log('TTS服务未启用');
      return;
    }

    // 测试连接
    try {
      const testResult = await this.testConnection();
      if (!testResult.success) {
        console.warn('TTS服务连接测试失败:', testResult.error);
      } else {
        console.log('TTS服务连接测试成功');
      }
    } catch (error) {
      console.warn('TTS服务连接测试异常:', error);
    }

    this.isInitialized = true;
    console.log('TTS服务初始化完成');
  }

  /**
   * 测试TTS服务连接
   */
  async testConnection(): Promise<TTSResponse> {
    const startTime = Date.now();
    try {
      const response = await fetch(`${this.config.baseUrl}/tts`, {
        method: 'HEAD',
        timeout: 5000,
      } as any);
      const endTime = Date.now();
      return {
        success: response.ok,
        responseTime: endTime - startTime,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '连接失败',
        responseTime: Date.now() - startTime,
      };
    }
  }

  /**
   * 生成TTS语音
   * @param request TTS请求
   * @param onProgress 进度回调
   * @returns TTS响应
   */
  async generateSpeech(
    request: TTSRequest,
    onProgress?: (progress: TTSProgress) => void
  ): Promise<TTSResponse> {
    if (!this.config.enabled) {
      return {
        success: false,
        error: 'TTS服务未启用',
      };
    }

    // 检查缓存
    const cacheKey = this.getCacheKey(request);
    const cachedUrl = this.audioCache.get(cacheKey);
    if (cachedUrl) {
      console.log('使用缓存的音频:', cacheKey);
      return {
        success: true,
        audioUrl: cachedUrl,
        responseTime: 0,
      };
    }

    const startTime = Date.now();

    try {
      // 方法1：尝试使用简单的/tts端点（multipart/form-data）
      

      // 方法2：使用Gradio队列API（SSE轮询）
      const queueResult = await this.tryGradioQueueTTS(request, onProgress);
      if (queueResult.success) {
        const audioUrl = queueResult.audioUrl;
        if (audioUrl) {
          this.audioCache.set(cacheKey, audioUrl);
        }
        return {
          ...queueResult,
          responseTime: Date.now() - startTime,
        };
      }

      return {
        success: false,
        error: '所有TTS方法都失败了',
        responseTime: Date.now() - startTime,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'TTS生成失败',
        responseTime: Date.now() - startTime,
      };
    }
  }

  /**
   * 尝试使用简单的/tts端点
   */
  private async trySimpleTTS(
    request: TTSRequest,
    onProgress?: (progress: TTSProgress) => void
  ): Promise<TTSResponse> {
    onProgress?.({ message: '正在准备TTS请求...' });

    const formData = new FormData();
    formData.append('text', request.text);

    // 添加参考音频文件
    try {
      const audioBlob = await this.fetchSpeakerAudio();
      formData.append('spk_audio', audioBlob, 'speaker.wav');
    } catch (error) {
      console.warn('无法加载参考音频，将不包含音频文件:', error);
    }

    if (request.temperature !== undefined) {
      formData.append('temperature', request.temperature.toString());
    }
    if (request.emoAlpha !== undefined) {
      formData.append('emo_alpha', request.emoAlpha.toString());
    }
    if (request.targetDur !== undefined) {
      formData.append('target_dur', request.targetDur.toString());
    }
    if (request.useSpeed !== undefined) {
      formData.append('use_speed', request.useSpeed.toString());
    }
    if (request.topP !== undefined) {
      formData.append('top_p', request.topP.toString());
    }

    try {
      onProgress?.({ message: '正在发送TTS请求...' });
      const response = await fetch(`${this.config.baseUrl}/tts`, {
        method: 'POST',
        body: formData,
        timeout: this.config.timeout,
      } as any);

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`TTS请求失败: ${response.status} ${response.statusText}: ${errorText}`);
      }

      onProgress?.({ message: '正在处理音频响应...' });

      // 检查响应类型
      const contentType = response.headers.get('content-type');
      if (contentType && contentType.includes('audio/wav')) {
        // 响应是音频文件，创建对象URL
        const audioBlob = await response.blob();
        const audioUrl = URL.createObjectURL(audioBlob);

        onProgress?.({ message: '音频生成完成' });
        return {
          success: true,
          audioUrl,
        };
      } else {
        // 可能是其他响应格式
        const responseText = await response.text();
        console.warn('非音频响应:', responseText.substring(0, 200));
        return {
          success: false,
          error: '响应不是音频文件',
        };
      }
    } catch (error) {
      console.warn('简单TTS方法失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '简单TTS方法失败',
      };
    }
  }

  /**
   * 尝试使用Gradio队列API
   */
  private async tryGradioQueueTTS(
    request: TTSRequest,
    onProgress?: (progress: TTSProgress) => void
  ): Promise<TTSResponse> {
    onProgress?.({ message: '正在准备Gradio队列请求...' });

    // 生成新的会话哈希
    this.sessionHash = 'ugn1m7xw6tf';

    // 构建请求体（根据测试脚本中的格式）
    const requestData = {
      data: [
        "与音色参考音频相同",
        {
          path: this.config.speakerAudioPath,
          orig_name: 'speaker.wav',
          size: 0, // 未知大小
          mime_type: "audio/wav",
          meta: {
            _type: "gradio.FileData"
          },
          url: `${this.config.baseUrl}/gradio_api/file=${this.config.speakerAudioPath}`
        },
        request.text,
        null, // 情感参考音频
        request.temperature ?? 0.8,
        0, 0, 0, 0, 0, 0, 0, "", false, 120, true,
        request.topP ?? 0.8,
        30, 0.8, 0, 3, 10, 1500
      ],
      event_data: null,
      fn_index: 5,
      trigger_id: 7,
      session_hash: this.sessionHash
    };

    try {
      onProgress?.({ message: '正在提交TTS任务...' });
      const submitResponse = await fetch(`${this.config.baseUrl}/gradio_api/queue/join`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify(requestData),
        timeout: this.config.timeout,
      } as any);

      if (!submitResponse.ok) {
        const errorText = await submitResponse.text();
        throw new Error(`任务提交失败: ${submitResponse.status}: ${errorText}`);
      }

      const submitResult = await submitResponse.json();
      const eventId = submitResult?.event_id;

      if (!eventId) {
        console.warn('响应中没有event_id:', submitResult);
        return {
          success: false,
          error: '任务提交响应无效',
        };
      }

      onProgress?.({ message: '任务已提交，等待处理...', eventType: 'submitted' });

      // 轮询SSE结果
      const sseResult = await this.pollSSEResults(onProgress);
      if (!sseResult) {
        return {
          success: false,
          error: 'SSE轮询未返回结果',
        };
      }

      // 从结果中提取音频URL
      const audioUrl = this.extractAudioUrl(sseResult);
      if (!audioUrl) {
        return {
          success: false,
          error: '无法从结果中提取音频URL',
        };
      }

      onProgress?.({ message: '音频生成完成' });
      return {
        success: true,
        audioUrl,
      };
    } catch (error) {
      console.warn('Gradio队列TTS方法失败:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Gradio队列TTS方法失败',
      };
    }
  }

  /**
   * 轮询SSE结果
   */
  private async pollSSEResults(
    onProgress?: (progress: TTSProgress) => void
  ): Promise<any> {
    const sseUrl = `${this.config.baseUrl}/gradio_api/queue/data?session_hash=${this.sessionHash}`;
    const timeout = this.config.timeout;
    const startTime = Date.now();

    return new Promise((resolve, reject) => {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => {
        controller.abort();
        reject(new Error(`SSE轮询超时 (${timeout}ms)`));
      }, timeout);

      fetch(sseUrl, {
        signal: controller.signal,
        headers: {
          'Accept': 'text/event-stream',
        },
      })
        .then(response => {
          if (!response.ok) {
            throw new Error(`SSE请求失败: ${response.status} ${response.statusText}`);
          }

          const reader = response.body?.getReader();
          if (!reader) {
            throw new Error('SSE响应体不可读');
          }

          const decoder = new TextDecoder();
          let buffer = '';

          const processStream = async () => {
            try {
              while (true) {
                const { done, value } = await reader.read();
                if (done) {
                  clearTimeout(timeoutId);
                  resolve(null);
                  return;
                }

                buffer += decoder.decode(value, { stream: true });
                const lines = buffer.split('\n');
                buffer = lines.pop() || '';

                for (const line of lines) {
                  if (line.trim() === '') continue;
                  if (!line.startsWith('data: ')) continue;

                  const dataStr = line.slice(6);
                  try {
                    const event = JSON.parse(dataStr);

                    // 处理事件
                    const msg = event.msg;
                    if (msg === 'process_completed') {
                      clearTimeout(timeoutId);
                      resolve(event);
                      return;
                    } else if (msg === 'process_failed') {
                      clearTimeout(timeoutId);
                      reject(new Error(`任务处理失败: ${event.error || '未知错误'}`));
                      return;
                    } else if (msg === 'process_starts') {
                      onProgress?.({ message: '任务开始处理...', eventType: 'process_starts' });
                    } else if (msg === 'estimation') {
                      const rank = event.rank;
                      onProgress?.({ message: `预计等待时间: ${rank}`, eventType: 'estimation', estimatedWait: rank });
                    } else if (msg === 'queue_full') {
                      onProgress?.({ message: '队列已满，请稍后重试', eventType: 'queue_full' });
                      clearTimeout(timeoutId);
                      reject(new Error('队列已满'));
                      return;
                    }
                  } catch (error) {
                    // 非JSON事件，忽略
                    console.debug('非JSON SSE事件:', dataStr.substring(0, 100));
                  }
                }
              }
            } catch (error) {
              clearTimeout(timeoutId);
              reject(error);
            }
          };

          processStream();
        })
        .catch(error => {
          clearTimeout(timeoutId);
          reject(error);
        });
    });
  }

  /**
   * 从Gradio结果中提取音频URL
   */
  private extractAudioUrl(result: any): string | null {
    if (!result || !result.output || !result.output.data) {
      return null;
    }

    const dataArray = result.output.data;

    for (const item of dataArray) {
      let actualItem = item;
      if (item && typeof item === 'object' && 'value' in item) {
        actualItem = item.value;
      }

      if (actualItem && typeof actualItem === 'object') {
        // 检查是否有URL
        if (actualItem.url) {
          return actualItem.url;
        }
        // 检查是否有路径，并转换为URL
        if (actualItem.path) {
          return `${this.config.baseUrl}/gradio_api/file=${actualItem.path}`;
        }
        // 检查是否有base64数据
        if (actualItem.data) {
          // 创建对象URL
          const b64Data = actualItem.data.includes('base64,')
            ? actualItem.data.split('base64,')[1]
            : actualItem.data;
          try {
            const binaryData = atob(b64Data);
            const bytes = new Uint8Array(binaryData.length);
            for (let i = 0; i < binaryData.length; i++) {
              bytes[i] = binaryData.charCodeAt(i);
            }
            const blob = new Blob([bytes], { type: 'audio/wav' });
            return URL.createObjectURL(blob);
          } catch (error) {
            console.warn('Base64解码失败:', error);
          }
        }
      }
    }

    return null;
  }

  /**
   * 获取参考音频文件
   */
  private async fetchSpeakerAudio(): Promise<Blob> {
    // 尝试从配置的路径获取音频文件
    const response = await fetch(this.config.speakerAudioPath);
    if (!response.ok) {
      throw new Error(`无法加载参考音频: ${response.status} ${response.statusText}`);
    }
    return await response.blob();
  }

  /**
   * 生成缓存键
   */
  private getCacheKey(request: TTSRequest): string {
    return `${request.text}|${request.temperature ?? 0.8}|${request.topP ?? 0.8}`;
  }

  /**
   * 生成会话哈希
   */
  private generateSessionHash(): string {
    return Math.random().toString(36).substring(2, 15);
  }

  /**
   * 获取当前配置
   */
  getConfig(): TTSServiceConfig {
    return { ...this.config };
  }

  /**
   * 更新配置
   */
  updateConfig(updates: Partial<TTSServiceConfig>): void {
    this.config = { ...this.config, ...updates };
    console.log('TTS服务配置已更新');
  }

  /**
   * 清除音频缓存
   */
  clearCache(): void {
    // 清理对象URL
    for (const url of this.audioCache.values()) {
      if (url.startsWith('blob:')) {
        URL.revokeObjectURL(url);
      }
    }
    this.audioCache.clear();
    console.log('TTS音频缓存已清除');
  }

  /**
   * 销毁服务，清理资源
   */
  destroy(): void {
    this.clearCache();
    this.isInitialized = false;
    console.log('TTS服务已销毁');
  }
}