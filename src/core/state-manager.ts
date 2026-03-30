/**
 * 应用状态定义
 */
import { WorldviewAnalysis } from '@/types/worldview-analysis';

export enum AppState {
  /** 初始状态，播放开场动画 */
  IDLE = 'idle',

  /** 黑天鹅欢迎阶段 */
  GREETING = 'greeting',

  /** 选牌阶段 */
  CARD_SELECTION = 'card_selection',

  /** 占卜解读阶段 */
  DIVINATION = 'divination',

  /** 自由对话阶段 */
  DIALOGUE = 'dialogue',

  /** 完成阶段 */
  COMPLETED = 'completed',

  /** 错误状态 */
  ERROR = 'error',
}

/**
 * 卡牌选择状态
 */
export interface CardSelectionState {
  /** 已选择的卡牌ID数组 */
  selectedCardIds: number[];

  /** 最大可选牌数 */
  maxSelection: number;

  /** 是否允许取消选择 */
  allowDeselect: boolean;
}

/**
 * 占卜会话状态
 */
export interface DivinationSession {
  /** 会话ID */
  id: string;

  /** 创建时间戳 */
  createdAt: number;

  /** 选择的牌阵 */
  cardSpread: Array<{
    cardId: number;
    isReversed: boolean;
    position: 'past' | 'present' | 'future';
  }>;

  /** AI解读结果 */
  interpretation?: string;

  /** 命途推荐结果（兼容旧版） */
  fatePathRecommendation?: {
    primaryPath: string;
    secondaryPath: string;
    confidence: number;
  };

  /** 世界观分析结果 */
  worldviewAnalysis?: WorldviewAnalysis;

  /** 用户评价 */
  userRating?: number;

  /** 是否已保存 */
  isSaved: boolean;
}

/**
 * 用户偏好设置
 */
export interface UserPreferences {
  /** 音频设置 */
  audio: {
    enabled: boolean;
    volume: number;
    ttsEnabled: boolean;
  };

  /** 视觉设置 */
  visual: {
    quality: 'low' | 'medium' | 'high';
    particleEffects: boolean;
    postProcessing: boolean;
  };

  /** 隐私设置 */
  privacy: {
    allowAnalytics: boolean;
    saveHistory: boolean;
  };
}

/**
 * 状态管理器
 * 负责管理应用的各种状态和状态转换
 */
export class StateManager {
  private currentState: AppState = AppState.IDLE;
  private previousState: AppState | null = null;
  private cardSelectionState: CardSelectionState;
  private currentSession: DivinationSession | null = null;
  private userPreferences: UserPreferences;

  /** 状态变化监听器 */
  private stateChangeListeners: Array<(newState: AppState, oldState: AppState | null) => void> = [];

  /** 卡牌添加到牌阵监听器 */
  private cardAddedToSpreadListeners: Array<(cardId: number, isReversed: boolean, position: 'past' | 'present' | 'future') => void> = [];

  constructor() {
    // 初始化默认状态
    this.cardSelectionState = {
      selectedCardIds: [],
      maxSelection: 3,
      allowDeselect: true,
    };

    // 初始化默认用户偏好
    this.userPreferences = {
      audio: {
        enabled: true,
        volume: 0.8,
        ttsEnabled: true,
      },
      visual: {
        quality: 'medium',
        particleEffects: true,
        postProcessing: true,
      },
      privacy: {
        allowAnalytics: false,
        saveHistory: true,
      },
    };
  }

  /**
   * 获取当前状态
   */
  getCurrentState(): AppState {
    return this.currentState;
  }

  /**
   * 获取上一个状态
   */
  getPreviousState(): AppState | null {
    return this.previousState;
  }

  /**
   * 切换状态
   */
  transitionTo(newState: AppState): boolean {
    // 检查状态转换是否有效
    if (!this.isValidTransition(newState)) {
      console.warn(`无效的状态转换: ${this.currentState} -> ${newState}`);
      console.warn(`当前状态 ${this.currentState} 允许的转换: ${this.getAllowedTransitions().join(', ')}`);
      return false;
    }

    // 记录上一个状态
    this.previousState = this.currentState;

    // 更新当前状态
    const oldState = this.currentState;
    this.currentState = newState;

    console.log(`状态转换: ${oldState} -> ${newState}`);

    // 执行状态进入动作
    this.onStateEnter(newState, oldState);

    // 通知监听器
    this.notifyStateChange(newState, oldState);

    return true;
  }

  /**
   * 检查状态转换是否有效
   */
  private isValidTransition(newState: AppState): boolean {
    // 定义允许的状态转换
    const validTransitions: Record<AppState, AppState[]> = {
      [AppState.IDLE]: [AppState.GREETING, AppState.ERROR],
      [AppState.GREETING]: [AppState.CARD_SELECTION, AppState.ERROR],
      [AppState.CARD_SELECTION]: [AppState.DIVINATION, AppState.ERROR],
      [AppState.DIVINATION]: [AppState.DIALOGUE, AppState.COMPLETED, AppState.ERROR],
      [AppState.DIALOGUE]: [AppState.ERROR], // 移除自动转换到 COMPLETED，需要用户手动操作
      [AppState.COMPLETED]: [AppState.IDLE, AppState.ERROR],
      [AppState.ERROR]: [AppState.IDLE],
    };

    return validTransitions[this.currentState]?.includes(newState) || false;
  }

  /**
   * 获取当前状态允许的转换列表
   */
  private getAllowedTransitions(): string[] {
    const validTransitions: Record<AppState, AppState[]> = {
      [AppState.IDLE]: [AppState.GREETING, AppState.ERROR],
      [AppState.GREETING]: [AppState.CARD_SELECTION, AppState.ERROR],
      [AppState.CARD_SELECTION]: [AppState.DIVINATION, AppState.ERROR],
      [AppState.DIVINATION]: [AppState.DIALOGUE, AppState.COMPLETED, AppState.ERROR],
      [AppState.DIALOGUE]: [AppState.ERROR], // 移除自动转换到 COMPLETED，需要用户手动操作
      [AppState.COMPLETED]: [AppState.IDLE, AppState.ERROR],
      [AppState.ERROR]: [AppState.IDLE],
    };

    return validTransitions[this.currentState]?.map(state => state.toString()) || [];
  }

  /**
   * 状态进入时的处理
   */
  private onStateEnter(newState: AppState, _oldState: AppState): void {
    switch (newState) {
      case AppState.GREETING:
        this.startGreetingPhase();
        break;

      case AppState.CARD_SELECTION:
        this.startCardSelectionPhase();
        break;

      case AppState.DIVINATION:
        this.startDivinationPhase();
        break;

      case AppState.DIALOGUE:
        this.startDialoguePhase();
        break;

      case AppState.COMPLETED:
        this.completeSession();
        break;

      case AppState.ERROR:
        this.handleErrorState();
        break;
    }
  }

  /**
   * 开始欢迎阶段
   */
  private startGreetingPhase(): void {
    console.log('开始欢迎阶段');
    // 重置卡牌选择状态
    this.resetCardSelection();
  }

  /**
   * 开始选牌阶段
   */
  private startCardSelectionPhase(): void {
    console.log('开始选牌阶段');
    // 创建新会话
    this.createNewSession();
  }

  /**
   * 开始占卜解读阶段
   */
  private startDivinationPhase(): void {
    console.log('开始占卜解读阶段');
    // 确保选择了足够的牌
    if (this.cardSelectionState.selectedCardIds.length !== this.cardSelectionState.maxSelection) {
      console.error('选牌数量不足，无法开始占卜');
      this.transitionTo(AppState.ERROR);
      return;
    }

    // 占卜解读阶段 - UI层会处理流式显示
    console.log('占卜阶段开始，UI将处理流式显示');
    // 不需要在这里调用API，UI会处理
  }

  /**
   * 开始对话阶段
   */
  private startDialoguePhase(): void {
    console.log('开始对话阶段');

    // 不再自动完成，等待用户交互
    console.log('对话阶段开始，等待用户交互');
    // 这里可以初始化对话界面，但不要自动跳转
  }

  /**
   * 完成会话
   */
  private completeSession(): void {
    console.log('完成占卜会话');

    if (this.currentSession) {
      this.currentSession.isSaved = true;
      // 这里可以添加保存到本地存储的逻辑
    }
  }


  /**
   * 处理错误状态
   */
  private handleErrorState(): void {
    console.error('进入错误状态');
    // 这里可以添加错误恢复逻辑
  }

  /**
   * 重置卡牌选择
   */
  resetCardSelection(): void {
    this.cardSelectionState.selectedCardIds = [];
    if (this.currentSession) {
      this.currentSession.cardSpread = [];
    }
    console.log('卡牌选择已重置');
  }

  /**
   * 添加卡牌到牌阵
   */
  private addCardToSpread(cardId: number): void {
    if (!this.currentSession) {
      console.error('没有活跃的会话，无法添加卡牌到牌阵');
      return;
    }

    // 基于选择顺序确定位置
    const positionOrder: Array<'past' | 'present' | 'future'> = ['past', 'present', 'future'];
    const positionIndex = this.currentSession.cardSpread.length;
    const position = positionOrder[positionIndex] || 'present';

    // 随机决定是否逆位（50%概率）
    const isReversed = Math.random() > 0.5;

    this.currentSession.cardSpread.push({
      cardId,
      isReversed,
      position,
      selectedAt: Date.now(),
    } as any);

    console.log(`添加卡牌到牌阵: ID=${cardId}, 位置=${position}, 逆位=${isReversed}`);

    // 通知监听器卡牌已添加到牌阵
    this.notifyCardAddedToSpread(cardId, isReversed, position);
  }

  /**
   * 从牌阵中移除卡牌
   */
  private removeCardFromSpread(cardId: number): void {
    if (!this.currentSession) {
      console.error('没有活跃的会话，无法从牌阵移除卡牌');
      return;
    }

    const index = this.currentSession.cardSpread.findIndex(card => card.cardId === cardId);
    if (index !== -1) {
      this.currentSession.cardSpread.splice(index, 1);
      console.log(`从牌阵移除卡牌: ID=${cardId}`);
    }
  }

  /**
   * 选择一张卡牌
   */
  selectCard(cardId: number): boolean {
    if (this.currentState !== AppState.CARD_SELECTION) {
      console.warn('当前不在选牌阶段');
      return false;
    }

    if (this.cardSelectionState.selectedCardIds.includes(cardId)) {
      // 如果允许取消选择，则取消选择
      if (this.cardSelectionState.allowDeselect) {
        const index = this.cardSelectionState.selectedCardIds.indexOf(cardId);
        this.cardSelectionState.selectedCardIds.splice(index, 1);
        this.removeCardFromSpread(cardId);
        console.log(`取消选择卡牌 ${cardId}`);
        return true;
      }
      return false;
    }

    // 检查是否达到最大选择数量
    if (this.cardSelectionState.selectedCardIds.length >= this.cardSelectionState.maxSelection) {
      console.warn(`已达到最大选择数量 (${this.cardSelectionState.maxSelection})`);
      return false;
    }

    // 选择卡牌
    this.cardSelectionState.selectedCardIds.push(cardId);
    this.addCardToSpread(cardId);
    console.log(`选择卡牌 ${cardId}`);

    // 如果选择了足够数量的牌，自动进入占卜阶段
    if (this.cardSelectionState.selectedCardIds.length === this.cardSelectionState.maxSelection) {
      console.log(`已选择 ${this.cardSelectionState.maxSelection} 张牌，准备进入占卜解读阶段`);
      setTimeout(() => {
        const success = this.transitionTo(AppState.DIVINATION);
        console.log(`状态转换到 DIVINATION: ${success ? '成功' : '失败'}`);
        if (!success) {
          console.warn('状态转换失败，当前状态:', this.currentState);
        }
      }, 1000);
    }

    return true;
  }

  /**
   * 创建新的占卜会话
   */
  createNewSession(): void {
    const sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    this.currentSession = {
      id: sessionId,
      createdAt: Date.now(),
      cardSpread: [],
      isSaved: false,
    };

    console.log(`创建新会话: ${sessionId}`);
  }

  /**
   * 获取当前会话
   */
  getCurrentSession(): DivinationSession | null {
    return this.currentSession;
  }

  /**
   * 设置世界观分析结果
   */
  setWorldviewAnalysis(analysis: WorldviewAnalysis): boolean {
    if (!this.currentSession) {
      console.warn('没有活跃的会话，无法设置世界观分析');
      return false;
    }

    this.currentSession.worldviewAnalysis = analysis;

    // 同时更新兼容字段
    this.currentSession.fatePathRecommendation = {
      primaryPath: analysis.fateAnalysis.primary.path,
      secondaryPath: analysis.fateAnalysis.secondary?.path || '',
      confidence: analysis.fateAnalysis.confidence
    };

    console.log('世界观分析结果已设置', analysis);
    return true;
  }

  /**
   * 获取卡牌选择状态
   */
  getCardSelectionState(): CardSelectionState {
    return { ...this.cardSelectionState }; // 返回副本以保持不可变性
  }

  /**
   * 获取用户偏好设置
   */
  getUserPreferences(): UserPreferences {
    return { ...this.userPreferences }; // 返回副本以保持不可变性
  }

  /**
   * 更新用户偏好设置
   */
  updateUserPreferences(updates: Partial<UserPreferences>): void {
    this.userPreferences = {
      ...this.userPreferences,
      ...updates,
    };

    console.log('用户偏好已更新', updates);
  }

  /**
   * 添加状态变化监听器
   */
  addStateChangeListener(listener: (newState: AppState, oldState: AppState | null) => void): void {
    this.stateChangeListeners.push(listener);
  }

  /**
   * 移除状态变化监听器
   */
  removeStateChangeListener(listener: (newState: AppState, oldState: AppState | null) => void): void {
    const index = this.stateChangeListeners.indexOf(listener);
    if (index > -1) {
      this.stateChangeListeners.splice(index, 1);
    }
  }

  /**
   * 通知状态变化
   */
  private notifyStateChange(newState: AppState, oldState: AppState): void {
    this.stateChangeListeners.forEach(listener => {
      try {
        listener(newState, oldState);
      } catch (error) {
        console.error('状态变化监听器执行出错:', error);
      }
    });
  }

  /**
   * 添加卡牌添加到牌阵监听器
   */
  addCardAddedToSpreadListener(listener: (cardId: number, isReversed: boolean, position: 'past' | 'present' | 'future') => void): void {
    this.cardAddedToSpreadListeners.push(listener);
  }

  /**
   * 移除卡牌添加到牌阵监听器
   */
  removeCardAddedToSpreadListener(listener: (cardId: number, isReversed: boolean, position: 'past' | 'present' | 'future') => void): void {
    const index = this.cardAddedToSpreadListeners.indexOf(listener);
    if (index > -1) {
      this.cardAddedToSpreadListeners.splice(index, 1);
    }
  }

  /**
   * 通知卡牌添加到牌阵
   */
  private notifyCardAddedToSpread(cardId: number, isReversed: boolean, position: 'past' | 'present' | 'future'): void {
    this.cardAddedToSpreadListeners.forEach(listener => {
      try {
        listener(cardId, isReversed, position);
      } catch (error) {
        console.error('卡牌添加到牌阵监听器执行出错:', error);
      }
    });
  }

  /**
   * 销毁状态管理器
   */
  destroy(): void {
    this.stateChangeListeners = [];
    this.cardAddedToSpreadListeners = [];
    this.currentSession = null;
    console.log('状态管理器已销毁');
  }
}