/**
 * 塔罗牌相关类型定义
 */

/**
 * 塔罗牌基本信息
 */
export interface TarotCard {
  /** 牌ID (0-21对应22张大阿卡那牌) */
  id: number;

  /** 牌名 */
  name: string;

  /** 英文名 */
  englishName: string;

  /** 正位含义 */
  uprightMeaning: string;

  /** 逆位含义 */
  reversedMeaning: string;

  /** 关键词 */
  keywords: string[];

  /** 对应元素 */
  element: 'fire' | 'water' | 'air' | 'earth';

  /** 对应星座/行星 */
  astrology: string;

  /** 数字编号 (罗马数字) */
  number: string;
}

/**
 * 牌阵中的一张牌
 */
export interface CardInSpread {
  /** 牌ID */
  cardId: number;

  /** 是否逆位 */
  isReversed: boolean;

  /** 位置 (过去/现在/未来) */
  position: 'past' | 'present' | 'future';

  /** 选择时间戳 */
  selectedAt: number;
}

/**
 * 崩坏：星穹铁道相关类型定义
 */

/**
 * 命途类型
 */
export type FatePath =
  | 'preservation'    // 存护
  | 'remembrance'     // 记忆
  | 'hunt'           // 巡猎
  | 'erudition'      // 智识
  | 'harmony'        // 同谐
  | 'nihility'       // 虚无
  | 'destruction'    // 毁灭
  | 'elation';       // 欢愉

/**
 * 命途信息
 */
export interface FatePathInfo {
  /** 命途ID */
  id: FatePath;

  /** 中文名称 */
  name: string;

  /** 英文名称 */
  englishName: string;

  /** 描述 */
  description: string;

  /** 代表星神 */
  aeon: string;

  /** 对应颜色 (十六进制) */
  color: string;

  /** 图标路径 */
  iconPath: string;

  /** 对应塔罗牌ID数组 */
  relatedCards: number[];
}

/**
 * 星神信息
 */
export interface AeonInfo {
  /** 星神ID */
  id: string;

  /** 中文名称 */
  name: string;

  /** 英文名称 */
  englishName: string;

  /** 描述 */
  description: string;

  /** 掌管的命途 */
  fatePath: FatePath;

  /** 代表概念 */
  concept: string;

  /** 形象图片路径 */
  imagePath: string;
}

/**
 * AI对话相关类型定义
 */

/**
 * AI消息
 */
export interface AIMessage {
  /** 消息ID */
  id: string;

  /** 角色 */
  role: 'user' | 'assistant' | 'system';

  /** 内容 */
  content: string;

  /** 时间戳 */
  timestamp: number;

  /** 是否正在生成 */
  isGenerating?: boolean;
}

/**
 * 对话上下文
 */
export interface DialogueContext {
  /** 对话ID */
  id: string;

  /** 消息列表 */
  messages: AIMessage[];

  /** 创建时间 */
  createdAt: number;

  /** 最后活跃时间 */
  lastActiveAt: number;

  /** 对话标题 (自动生成) */
  title: string;
}

/**
 * 音频相关类型定义
 */

/**
 * 音频轨道
 */
export interface AudioTrack {
  /** 轨道ID */
  id: string;

  /** 音频URL或数据 */
  source: string | AudioBuffer;

  /** 音量 (0-1) */
  volume: number;

  /** 是否循环 */
  loop: boolean;

  /** 是否正在播放 */
  isPlaying: boolean;

  /** 开始时间 */
  startTime?: number;

  /** 持续时间 */
  duration?: number;
}

/**
 * 语音合成请求
 */
export interface TTSRequest {
  /** 请求ID */
  id: string;

  /** 文本内容 */
  text: string;

  /** 音色ID */
  voiceId: string;

  /** 语速 (0.5-2.0) */
  speed: number;

  /** 音调 (0.5-2.0) */
  pitch: number;
}

/**
 * 用户数据相关类型定义
 */

/**
 * 用户占卜记录
 */
export interface DivinationRecord {
  /** 记录ID */
  id: string;

  /** 会话ID */
  sessionId: string;

  /** 创建时间 */
  createdAt: number;

  /** 选择的牌阵 */
  cardSpread: CardInSpread[];

  /** AI解读 */
  interpretation: string;

  /** 用户笔记 */
  userNotes?: string;

  /** 用户评分 (1-5) */
  userRating?: number;

  /** 是否收藏 */
  isFavorite: boolean;

  /** 标签 */
  tags: string[];
}

/**
 * 用户偏好设置
 */
export interface UserPreferences {
  /** 音频设置 */
  audio: {
    /** 是否启用音频 */
    enabled: boolean;
    /** 音量 (0-1) */
    volume: number;
    /** 是否启用TTS */
    ttsEnabled: boolean;
  };

  /** 视觉设置 */
  visual: {
    /** 渲染质量 */
    quality: 'low' | 'medium' | 'high';
    /** 是否启用粒子特效 */
    particleEffects: boolean;
    /** 是否启用后处理效果 */
    postProcessing: boolean;
  };

  /** 隐私设置 */
  privacy: {
    /** 是否允许分析数据 */
    allowAnalytics: boolean;
    /** 是否保存占卜历史 */
    saveHistory: boolean;
  };
}

/**
 * 记忆碎片
 */
export interface MemoryFragment {
  /** 碎片ID */
  id: string;

  /** 关联的占卜记录ID */
  recordId: string;

  /** 碎片类型 */
  type: 'insight' | 'warning' | 'guidance' | 'reflection';

  /** 内容 */
  content: string;

  /** 发现时间 */
  discoveredAt: number;

  /** 是否已阅读 */
  isRead: boolean;

  /** 关联的命途 */
  relatedFatePath?: FatePath;
}

/**
 * 3D渲染相关类型定义
 */

/**
 * 卡牌3D状态
 */
export interface Card3DState {
  /** 卡牌ID */
  cardId: number;

  /** 3D位置 */
  position: {
    x: number;
    y: number;
    z: number;
  };

  /** 3D旋转 */
  rotation: {
    x: number;
    y: number;
    z: number;
  };

  /** 3D缩放 */
  scale: {
    x: number;
    y: number;
    z: number;
  };

  /** 是否可见 */
  visible: boolean;

  /** 是否被选中 */
  selected: boolean;

  /** 是否正面朝上 */
  faceUp: boolean;

  /** 动画状态 */
  animation?: {
    type: 'flip' | 'float' | 'move' | 'highlight';
    progress: number; // 0-1
    duration: number;
    easing: string;
  };
}

/**
 * 特效配置
 */
export interface EffectConfig {
  /** 特效ID */
  id: string;

  /** 特效类型 */
  type: 'ripple' | 'glow' | 'particle' | 'sparkle';

  /** 位置 */
  position: {
    x: number;
    y: number;
    z: number;
  };

  /** 强度 */
  intensity: number;

  /** 颜色 */
  color: string;

  /** 持续时间 (毫秒) */
  duration: number;

  /** 开始时间 */
  startTime: number;
}

/**
 * 工具类型
 */

/**
 * API响应包装器
 */
export interface ApiResponse<T = any> {
  /** 是否成功 */
  success: boolean;

  /** 数据 */
  data?: T;

  /** 错误信息 */
  error?: string;

  /** 错误代码 */
  errorCode?: string;

  /** 时间戳 */
  timestamp: number;
}

/**
 * 分页响应
 */
export interface PaginatedResponse<T> {
  /** 数据列表 */
  items: T[];

  /** 当前页码 */
  page: number;

  /** 每页数量 */
  pageSize: number;

  /** 总数量 */
  total: number;

  /** 总页数 */
  totalPages: number;

  /** 是否有下一页 */
  hasNext: boolean;

  /** 是否有上一页 */
  hasPrev: boolean;
}

/**
 * 加载状态
 */
export type LoadState = 'idle' | 'loading' | 'success' | 'error';

/**
 * 可选属性
 */
export type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

// 世界观分析相关导出
export * from './ending-types';
export * from './worldview-analysis';