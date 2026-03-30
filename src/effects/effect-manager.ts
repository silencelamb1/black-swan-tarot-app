import * as THREE from 'three';
import { RippleEffectManager } from './ripple-effect';
import { OutlineEffectManager } from './outline-effect';
import { ParticleSystemManager, ParticleType } from './particle-system';
import { PostProcessingManager, PostProcessingConfig, DEFAULT_POST_PROCESSING_CONFIG } from './post-processing';

/**
 * 特效管理器配置
 */
export interface EffectManagerConfig {
  enableRippleEffects: boolean;
  enableOutlineEffects: boolean;
  enableParticleSystems: boolean;
  enablePostProcessing: boolean;
  postProcessingConfig: PostProcessingConfig;
  performanceMode: boolean;
}

/**
 * 默认特效管理器配置
 */
export const DEFAULT_EFFECT_MANAGER_CONFIG: EffectManagerConfig = {
  enableRippleEffects: true,
  enableOutlineEffects: true,
  enableParticleSystems: true,
  enablePostProcessing: true,
  postProcessingConfig: DEFAULT_POST_PROCESSING_CONFIG,
  performanceMode: false,
};

/**
 * 特效事件类型
 */
export enum EffectEventType {
  CARD_HOVER = 'card_hover',
  CARD_SELECT = 'card_select',
  CARD_FLIP = 'card_flip',
  SPREAD_FORMED = 'spread_formed',
  DIVINATION_START = 'divination_start',
  DIVINATION_COMPLETE = 'divination_complete',
}

/**
 * 特效事件数据
 */
export interface EffectEventData {
  cardIndex?: number;
  position?: THREE.Vector3;
  intensity?: number;
  duration?: number;
}

/**
 * 特效管理器
 * 统一管理所有视觉特效：波纹、边缘发光、粒子系统、后处理
 */
export class EffectManager {
  private scene: THREE.Scene;
  private renderer: THREE.WebGLRenderer;
  private camera: THREE.Camera;

  private rippleEffectManager: RippleEffectManager | null = null;
  private outlineEffectManager: OutlineEffectManager | null = null;
  private particleSystemManager: ParticleSystemManager | null = null;
  private postProcessingManager: PostProcessingManager | null = null;

  private config: EffectManagerConfig;
  private isInitialized = false;

  private eventListeners: Map<EffectEventType, ((data: EffectEventData) => void)[]> = new Map();

  constructor(
    scene: THREE.Scene,
    renderer: THREE.WebGLRenderer,
    camera: THREE.Camera,
    config: EffectManagerConfig = DEFAULT_EFFECT_MANAGER_CONFIG
  ) {
    this.scene = scene;
    this.renderer = renderer;
    this.camera = camera;
    this.config = { ...config };
  }

  /**
   * 初始化特效管理器
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      console.warn('特效管理器已经初始化');
      return;
    }

    try {
      console.log('正在初始化特效管理器...');

      // 初始化波纹特效管理器
      if (this.config.enableRippleEffects) {
        this.rippleEffectManager = new RippleEffectManager(this.scene);
        console.log('✓ 波纹特效管理器已初始化');
      }

      // 初始化边缘发光特效管理器
      if (this.config.enableOutlineEffects) {
        this.outlineEffectManager = new OutlineEffectManager(this.scene);
        console.log('✓ 边缘发光特效管理器已初始化');
      }

      // 初始化粒子系统管理器
      if (this.config.enableParticleSystems) {
        this.particleSystemManager = new ParticleSystemManager(this.scene);
        console.log('✓ 粒子系统管理器已初始化');
      }

      // 初始化后处理管理器
      if (this.config.enablePostProcessing) {
        this.postProcessingManager = new PostProcessingManager(
          this.renderer,
          this.scene,
          this.camera,
          this.config.postProcessingConfig
        );
        await this.postProcessingManager.initialize();
        console.log('✓ 后处理管理器已初始化');
      }

      // 应用性能模式
      if (this.config.performanceMode) {
        this.enablePerformanceMode();
      }

      this.isInitialized = true;
      console.log('✓ 特效管理器初始化完成');
    } catch (error) {
      console.error('特效管理器初始化失败:', error);
      throw error;
    }
  }

  /**
   * 更新所有特效
   */
  update(): void {
    if (!this.isInitialized) return;

    // 更新波纹特效
    if (this.rippleEffectManager) {
      this.rippleEffectManager.update();
    }

    // 更新边缘发光特效
    if (this.outlineEffectManager) {
      this.outlineEffectManager.update();
    }

    // 更新粒子系统
    if (this.particleSystemManager) {
      this.particleSystemManager.update();
    }
  }

  /**
   * 渲染后处理效果
   */
  render(): void {
    if (!this.isInitialized) return;

    if (this.postProcessingManager) {
      this.postProcessingManager.render();
    } else {
      // 回退到普通渲染
      this.renderer.render(this.scene, this.camera);
    }
  }

  /**
   * 处理特效事件
   */
  handleEvent(eventType: EffectEventType, data: EffectEventData = {}): void {
    if (!this.isInitialized) return;

    console.log(`处理特效事件: ${eventType}`, data);

    switch (eventType) {
      case EffectEventType.CARD_HOVER:
        this.onCardHover(data);
        break;
      case EffectEventType.CARD_SELECT:
        this.onCardSelect(data);
        break;
      case EffectEventType.CARD_FLIP:
        this.onCardFlip(data);
        break;
      case EffectEventType.SPREAD_FORMED:
        this.onSpreadFormed(data);
        break;
      case EffectEventType.DIVINATION_START:
        this.onDivinationStart(data);
        break;
      case EffectEventType.DIVINATION_COMPLETE:
        this.onDivinationComplete(data);
        break;
    }

    // 触发事件监听器
    const listeners = this.eventListeners.get(eventType);
    if (listeners) {
      listeners.forEach(listener => listener(data));
    }
  }

  /**
   * 卡牌悬停事件处理
   */
  private onCardHover(data: EffectEventData): void {
    const { cardIndex, position } = data;

    // 边缘发光效果
    if (this.outlineEffectManager && cardIndex !== undefined) {
      this.outlineEffectManager.enableOutline(cardIndex, false);
    }

    // 轻微粒子效果
    if (this.particleSystemManager && position) {
      const particlePos = new THREE.Vector3(
        position.x,
        position.y + 0.5,
        position.z
      );
      this.particleSystemManager.createStarlight(particlePos, 5);
    }
  }

  /**
   * 卡牌选择事件处理
   */
  private onCardSelect(data: EffectEventData): void {
    const { cardIndex, position, intensity = 1.0 } = data;

    // 波纹效果
    if (this.rippleEffectManager && position) {
      this.rippleEffectManager.triggerRipple(cardIndex || 0, position, {
        duration: 1.5,
        maxRadius: 2.0,
        intensity,
      });
    }

    // 脉动边缘发光效果
    if (this.outlineEffectManager && cardIndex !== undefined) {
      this.outlineEffectManager.pulseOutline(cardIndex, 1.0);
    }

    // 粒子效果
    if (this.particleSystemManager && position) {
      const particlePos = new THREE.Vector3(
        position.x,
        position.y + 0.3,
        position.z
      );
      this.particleSystemManager.createMemoryButterflies(particlePos, 10);
      this.particleSystemManager.createStarlight(particlePos, 8);
    }
  }

  /**
   * 卡牌翻转事件处理
   */
  private onCardFlip(data: EffectEventData): void {
    const { position } = data;

    // 粒子效果
    if (this.particleSystemManager && position) {
      const particlePos = new THREE.Vector3(
        position.x,
        position.y + 0.2,
        position.z
      );
      this.particleSystemManager.createFateEnergy(particlePos, 15);
    }
  }

  /**
   * 牌阵形成事件处理
   */
  private onSpreadFormed(data: EffectEventData): void {
    const { position = new THREE.Vector3(0, 1, 0) } = data;

    // 大型粒子效果
    if (this.particleSystemManager) {
      this.particleSystemManager.createMemoryButterflies(position, 30);
      this.particleSystemManager.createStarlight(position, 50);
      this.particleSystemManager.createFateEnergy(position, 20);

      // 烟雾效果
      const smokePos = new THREE.Vector3(position.x, position.y - 0.5, position.z);
      this.particleSystemManager.createSmoke(smokePos, 25);
    }

    // 增强后处理效果
    if (this.postProcessingManager) {
      // 临时增强辉光效果
      const originalConfig = this.postProcessingManager.getConfig();
      this.postProcessingManager.updateConfig({
        bloomStrength: originalConfig.bloomStrength * 1.5,
        bloomRadius: originalConfig.bloomRadius * 1.2,
      });

      // 2秒后恢复
      setTimeout(() => {
        if (this.postProcessingManager) {
          this.postProcessingManager.updateConfig({
            bloomStrength: originalConfig.bloomStrength,
            bloomRadius: originalConfig.bloomRadius,
          });
        }
      }, 2000);
    }
  }

  /**
   * 占卜开始事件处理
   */
  private onDivinationStart(data: EffectEventData): void {
    const { position = new THREE.Vector3(0, 2, 0) } = data;

    // 环境粒子效果
    if (this.particleSystemManager) {
      this.particleSystemManager.createMemoryButterflies(position, 40);
    }

    // 后处理效果调整
    if (this.postProcessingManager) {
      this.postProcessingManager.updateConfig({
        saturation: 1.4,
        bloomStrength: 1.0,
      });
    }
  }

  /**
   * 占卜完成事件处理
   */
  private onDivinationComplete(data: EffectEventData): void {
    const { position = new THREE.Vector3(0, 3, 0) } = data;

    // 盛大粒子效果
    if (this.particleSystemManager) {
      this.particleSystemManager.createMemoryButterflies(position, 60);
      this.particleSystemManager.createStarlight(position, 80);
      this.particleSystemManager.createFateEnergy(position, 40);

      // 多个位置的粒子效果
      for (let i = 0; i < 5; i++) {
        const offset = new THREE.Vector3(
          (Math.random() - 0.5) * 4,
          Math.random() * 2,
          (Math.random() - 0.5) * 4
        );
        const particlePos = position.clone().add(offset);
        this.particleSystemManager.createStarlight(particlePos, 10);
      }
    }

    // 后处理效果增强
    if (this.postProcessingManager) {
      const originalConfig = this.postProcessingManager.getConfig();
      this.postProcessingManager.updateConfig({
        bloomStrength: originalConfig.bloomStrength * 2.0,
        bloomRadius: originalConfig.bloomRadius * 1.5,
        saturation: 1.6,
      });

      // 5秒后恢复
      setTimeout(() => {
        if (this.postProcessingManager) {
          this.postProcessingManager.updateConfig({
            bloomStrength: originalConfig.bloomStrength,
            bloomRadius: originalConfig.bloomRadius,
            saturation: originalConfig.saturation,
          });
        }
      }, 5000);
    }
  }

  /**
   * 为卡牌添加特效支持
   */
  setupCardEffects(cardIndex: number, mesh: THREE.Mesh): void {
    if (!this.isInitialized) return;

    // 添加波纹特效
    if (this.rippleEffectManager) {
      this.rippleEffectManager.addRippleToCard(cardIndex, mesh);
    }

    // 添加边缘发光特效
    if (this.outlineEffectManager) {
      this.outlineEffectManager.addOutlineToCard(cardIndex, mesh, {
        outlineColor: new THREE.Color(0x9d8bff),
        pulseSpeed: 0,
        glow: 1.0,
      });
    }
  }

  /**
   * 移除卡牌的特效支持
   */
  removeCardEffects(cardIndex: number): void {
    if (this.rippleEffectManager) {
      this.rippleEffectManager.removeRippleFromCard(cardIndex);
    }
    if (this.outlineEffectManager) {
      this.outlineEffectManager.removeOutlineFromCard(cardIndex);
    }
  }

  /**
   * 添加事件监听器
   */
  addEventListener(eventType: EffectEventType, callback: (data: EffectEventData) => void): void {
    if (!this.eventListeners.has(eventType)) {
      this.eventListeners.set(eventType, []);
    }
    this.eventListeners.get(eventType)!.push(callback);
  }

  /**
   * 移除事件监听器
   */
  removeEventListener(eventType: EffectEventType, callback: (data: EffectEventData) => void): void {
    const listeners = this.eventListeners.get(eventType);
    if (!listeners) return;

    const index = listeners.indexOf(callback);
    if (index !== -1) {
      listeners.splice(index, 1);
    }
  }

  /**
   * 启用性能模式
   */
  enablePerformanceMode(): void {
    this.config.performanceMode = true;

    // 禁用部分特效
    this.config.enableRippleEffects = false;
    this.config.enableParticleSystems = false;

    // 调整后处理配置
    if (this.postProcessingManager) {
      this.postProcessingManager.enablePerformanceMode();
    }

    console.log('特效性能模式已启用');
  }

  /**
   * 禁用性能模式
   */
  disablePerformanceMode(): void {
    this.config.performanceMode = false;

    // 恢复特效
    this.config.enableRippleEffects = true;
    this.config.enableParticleSystems = true;

    // 恢复后处理配置
    if (this.postProcessingManager) {
      this.postProcessingManager.resetToDefault();
    }

    console.log('特效性能模式已禁用');
  }

  /**
   * 更新配置
   */
  updateConfig(newConfig: Partial<EffectManagerConfig>): void {
    this.config = { ...this.config, ...newConfig };

    // 更新后处理配置
    if (newConfig.postProcessingConfig && this.postProcessingManager) {
      this.postProcessingManager.updateConfig(newConfig.postProcessingConfig);
    }

    console.log('特效管理器配置已更新');
  }

  /**
   * 获取当前配置
   */
  getConfig(): EffectManagerConfig {
    return { ...this.config };
  }

  /**
   * 处理窗口大小变化
   */
  onResize(): void {
    if (this.postProcessingManager) {
      this.postProcessingManager.onResize();
    }
  }

  /**
   * 清理所有特效资源
   */
  dispose(): void {
    if (!this.isInitialized) return;

    if (this.rippleEffectManager) {
      this.rippleEffectManager.dispose();
      this.rippleEffectManager = null;
    }

    if (this.outlineEffectManager) {
      this.outlineEffectManager.dispose();
      this.outlineEffectManager = null;
    }

    if (this.particleSystemManager) {
      this.particleSystemManager.dispose();
      this.particleSystemManager = null;
    }

    if (this.postProcessingManager) {
      this.postProcessingManager.dispose();
      this.postProcessingManager = null;
    }

    this.eventListeners.clear();
    this.isInitialized = false;

    console.log('特效管理器已清理');
  }
}