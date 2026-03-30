import * as THREE from 'three';
import { SceneManager } from './scene-manager';
import { UIManager } from './ui-manager';
import { StateManager, AppState } from './state-manager';
import { ConfigManager } from './config-manager';
import { EffectManager, DEFAULT_EFFECT_MANAGER_CONFIG } from '../effects/effect-manager';

/**
 * 应用配置接口
 */
export interface AppConfig {
  // 3D渲染配置
  renderer: {
    antialias: boolean;
    alpha: boolean;
    precision: 'highp' | 'mediump' | 'lowp';
    powerPreference: 'default' | 'high-performance' | 'low-power';
  };

  // 性能配置
  performance: {
    targetFPS: number;
    enableStats: boolean;
    enableDebug: boolean;
  };

  // 功能配置
  features: {
    enableShadows: boolean;
    enablePostProcessing: boolean;
    enableParticles: boolean;
    enableEffects: boolean;
  };
}

/**
 * 主应用类
 * 负责协调所有子系统和模块
 */
export class App {
  private sceneManager: SceneManager | null = null;
  private uiManager: UIManager | null = null;
  private stateManager: StateManager | null = null;
  private configManager: ConfigManager | null = null;
  private effectManager: EffectManager | null = null;

  private isInitialized = false;
  private animationFrameId: number | null = null;
  private lastTime = 0;

  /**
   * 占卜流程状态跟踪
   */
  // private divinationFlowState = {
  //   isInProgress: false,
  //   startTime: 0,
  //   currentPhase: '',
  // };

  /**
   * 默认应用配置
   */
  private readonly defaultConfig: AppConfig = {
    renderer: {
      antialias: true,
      alpha: true,
      precision: 'highp',
      powerPreference: 'high-performance',
    },
    performance: {
      targetFPS: 60,
      enableStats: import.meta.env.DEV, // 开发模式下启用统计
      enableDebug: import.meta.env.DEV, // 开发模式下启用调试
    },
    features: {
      enableShadows: true,
      enablePostProcessing: true,
      enableParticles: true,
      enableEffects: true,
    },
  };

  /**
   * 初始化应用
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      console.warn('应用已经初始化');
      return;
    }

    try {
      console.log('正在初始化黑天鹅塔罗牌应用...');

      // 1. 初始化配置管理器
      this.configManager = new ConfigManager(this.defaultConfig);
      console.log('✓ 配置管理器已初始化');

      // 2. 初始化状态管理器
      this.stateManager = new StateManager();
      console.log('✓ 状态管理器已初始化');

      // 3. 初始化UI管理器
      this.uiManager = new UIManager(this.stateManager);
      await this.uiManager.initialize();
      console.log('✓ UI管理器已初始化');

      // 4. 初始化场景管理器
      this.sceneManager = new SceneManager(this.configManager.getConfig());
      await this.sceneManager.initialize();
      console.log('✓ 场景管理器已初始化');

      // 4.1 设置场景管理器回调
      if (this.sceneManager && this.stateManager) {
        // 卡牌选择回调
        this.sceneManager.setOnCardSelectCallback((cardIndex: number, position: THREE.Vector3) => {
          console.log(`场景管理器报告卡牌选择: ${cardIndex} 位置:`, position);
          // 将卡牌索引传递给状态管理器
          this.stateManager!.selectCard(cardIndex);
        });
        console.log('✓ 场景管理器回调已设置');
      }

      // 4.2 设置卡牌添加到牌阵监听器
      if (this.stateManager && this.uiManager) {
        this.stateManager.addCardAddedToSpreadListener((cardId, isReversed, position) => {
          console.log(`卡牌添加到牌阵: ID=${cardId}, 逆位=${isReversed}, 位置=${position}`);
          // 将卡牌选择消息添加到对话中
          this.uiManager!.addCardSelectionMessage(cardId, isReversed);
        });
        console.log('✓ 卡牌添加到牌阵监听器已设置');
      }

      // 5. 初始化特效管理器
      if (this.configManager.getConfig().features.enableEffects && this.sceneManager) {
        const renderer = this.sceneManager.getRenderer();
        const scene = this.sceneManager.getScene();
        const camera = this.sceneManager.getCamera();

        this.effectManager = new EffectManager(
          scene,
          renderer,
          camera,
          DEFAULT_EFFECT_MANAGER_CONFIG
        );
        await this.effectManager.initialize();
        console.log('✓ 特效管理器已初始化');
      }

      // 6. 启动渲染循环
      this.startRenderLoop();

      // 6. 标记为已初始化
      this.isInitialized = true;
      console.log('✅ 应用初始化完成');

      // 7. 启动占卜流程
      if (this.stateManager) {
        setTimeout(() => {
          console.log('🎯 启动占卜流程：欢迎阶段');
          this.stateManager!.transitionTo(AppState.GREETING);
        }, 500);
      }
    } catch (error) {
      console.error('应用初始化失败:', error);
      throw error;
    }
  }

  /**
   * 启动渲染循环
   */
  private startRenderLoop(): void {
    const animate = (currentTime: number) => {
      this.animationFrameId = requestAnimationFrame(animate);

      // 计算时间增量（秒）
      const deltaTime = this.lastTime ? (currentTime - this.lastTime) / 1000 : 0;
      this.lastTime = currentTime;

      // 更新场景
      if (this.sceneManager) {
        this.sceneManager.update(deltaTime);
      }

      // 更新UI
      if (this.uiManager) {
        this.uiManager.update(deltaTime);
      }

      // 更新特效
      if (this.effectManager) {
        this.effectManager.update();
      }

      // 渲染场景（使用特效管理器进行后处理渲染）
      if (this.effectManager) {
        this.effectManager.render();
      } else if (this.sceneManager) {
        // 回退到普通渲染
        this.sceneManager.render();
      }
    };

    // 启动动画循环
    this.animationFrameId = requestAnimationFrame(animate);
  }

  /**
   * 处理窗口大小变化
   */
  onResize(): void {
    if (this.sceneManager) {
      this.sceneManager.onResize();
    }

    if (this.uiManager) {
      this.uiManager.onResize();
    }

    if (this.effectManager) {
      this.effectManager.onResize();
    }
  }

  /**
   * 暂停应用
   */
  pause(): void {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }

    if (this.sceneManager) {
      this.sceneManager.pause();
    }

    console.log('应用已暂停');
  }

  /**
   * 恢复应用
   */
  resume(): void {
    if (!this.isInitialized) {
      console.warn('应用未初始化，无法恢复');
      return;
    }

    if (this.animationFrameId === null) {
      this.startRenderLoop();
    }

    if (this.sceneManager) {
      this.sceneManager.resume();
    }

    console.log('应用已恢复');
  }

  /**
   * 销毁应用，释放资源
   */
  destroy(): void {
    // 停止渲染循环
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }

    // 销毁场景管理器
    if (this.sceneManager) {
      this.sceneManager.destroy();
      this.sceneManager = null;
    }

    // 销毁UI管理器
    if (this.uiManager) {
      this.uiManager.destroy();
      this.uiManager = null;
    }

    // 销毁状态管理器
    if (this.stateManager) {
      this.stateManager.destroy();
      this.stateManager = null;
    }

    // 销毁特效管理器
    if (this.effectManager) {
      this.effectManager.dispose();
      this.effectManager = null;
    }

    // 销毁配置管理器
    if (this.configManager) {
      this.configManager.destroy();
      this.configManager = null;
    }

    this.isInitialized = false;
    console.log('应用已销毁');
  }

  /**
   * 获取应用当前状态
   */
  getStatus(): { isInitialized: boolean; isRunning: boolean } {
    return {
      isInitialized: this.isInitialized,
      isRunning: this.animationFrameId !== null,
    };
  }
}