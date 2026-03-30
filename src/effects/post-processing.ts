import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { ColorCorrectionShader } from 'three/addons/shaders/ColorCorrectionShader.js';
import { GammaCorrectionShader } from 'three/addons/shaders/GammaCorrectionShader.js';

/**
 * 后处理配置接口
 */
export interface PostProcessingConfig {
  enableBloom: boolean;
  bloomThreshold: number;
  bloomStrength: number;
  bloomRadius: number;
  enableColorCorrection: boolean;
  brightness: number;
  contrast: number;
  saturation: number;
  enableGammaCorrection: boolean;
  gamma?: number; // 可选，GammaCorrectionShader没有gamma uniform
}

/**
 * 默认后处理配置
 */
export const DEFAULT_POST_PROCESSING_CONFIG: PostProcessingConfig = {
  enableBloom: true,
  bloomThreshold: 0.4,
  bloomStrength: 0.8,
  bloomRadius: 0.1,
  enableColorCorrection: true,
  brightness: 1.0,
  contrast: 1.0,
  saturation: 1.2,
  enableGammaCorrection: true,
  gamma: 2.2,
};

/**
 * 后处理效果管理器
 * 管理辉光、色彩分级等后处理效果
 */
export class PostProcessingManager {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.Camera;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private colorCorrectionPass: ShaderPass | null = null;
  private gammaCorrectionPass: ShaderPass | null = null;

  private config: PostProcessingConfig;
  private isInitialized = false;

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    config: PostProcessingConfig = DEFAULT_POST_PROCESSING_CONFIG
  ) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.config = { ...config };
  }

  /**
   * 初始化后处理效果链
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      console.warn('后处理管理器已经初始化');
      return;
    }

    try {
      console.log('正在初始化后处理效果链...');

      // 创建效果合成器
      this.composer = new EffectComposer(this.renderer);
      this.composer.setSize(window.innerWidth, window.innerHeight);

      // 添加基础渲染通道
      const renderPass = new RenderPass(this.scene, this.camera);
      this.composer.addPass(renderPass);

      // 添加辉光效果
      if (this.config.enableBloom) {
        this.initializeBloomPass();
      }

      // 添加色彩校正
      if (this.config.enableColorCorrection) {
        this.initializeColorCorrectionPass();
      }

      // 添加伽马校正
      if (this.config.enableGammaCorrection) {
        this.initializeGammaCorrectionPass();
      }

      this.isInitialized = true;
      console.log('✓ 后处理效果链初始化完成');
    } catch (error) {
      console.error('后处理效果链初始化失败:', error);
      throw error;
    }
  }

  /**
   * 初始化辉光效果
   */
  private initializeBloomPass(): void {
    if (!this.composer) return;

    const { bloomThreshold, bloomStrength, bloomRadius } = this.config;

    // 创建辉光效果
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      bloomStrength,
      bloomRadius,
      bloomThreshold
    );

    // 配置辉光效果
    this.bloomPass.threshold = bloomThreshold;
    this.bloomPass.strength = bloomStrength;
    this.bloomPass.radius = bloomRadius;

    this.composer.addPass(this.bloomPass);
    console.log('✓ 辉光效果已初始化');
  }

  /**
   * 初始化色彩校正效果
   */
  private initializeColorCorrectionPass(): void {
    if (!this.composer) return;

    // 创建色彩校正着色器
    const colorCorrectionShader = ColorCorrectionShader;

    // 检查着色器uniforms是否存在
    if (!colorCorrectionShader.uniforms) {
      console.warn('ColorCorrectionShader uniforms 未定义，跳过色彩校正效果');
      return;
    }

    // 使用类型安全的访问方式
    const uniforms = colorCorrectionShader.uniforms as any;

    try {
      // ColorCorrectionShader的uniforms: tDiffuse, powRGB, mulRGB, addRGB
      if (!uniforms.powRGB || !uniforms.mulRGB || !uniforms.addRGB) {
        console.warn('ColorCorrectionShader缺少必要的uniforms，跳过色彩校正效果');
        return;
      }

      // 设置色彩校正参数
      // powRGB: 幂校正（默认2,2,2，设为1,1,1禁用幂校正）
      const pow = 1.0;
      // mulRGB: 亮度乘数
      const mul = this.config.brightness;
      // addRGB: 对比度偏移
      const add = (this.config.contrast - 1.0) * 0.5;

      uniforms.powRGB.value.set(pow, pow, pow);
      uniforms.mulRGB.value.set(mul, mul, mul);
      uniforms.addRGB.value.set(add, add, add);

      this.colorCorrectionPass = new ShaderPass(colorCorrectionShader);
      this.composer.addPass(this.colorCorrectionPass);
      console.log('✓ 色彩校正效果已初始化');
    } catch (error) {
      console.warn('初始化色彩校正效果时出错，跳过此效果:', error);
    }
  }

  /**
   * 初始化伽马校正效果
   */
  private initializeGammaCorrectionPass(): void {
    if (!this.composer) return;

    const gammaCorrectionShader = GammaCorrectionShader;

    // 检查着色器uniforms是否存在
    if (!gammaCorrectionShader.uniforms) {
      console.warn('GammaCorrectionShader uniforms 未定义，跳过伽马校正效果');
      return;
    }

    try {
      // GammaCorrectionShader没有可配置的uniforms，只有tDiffuse
      // 直接创建ShaderPass
      this.gammaCorrectionPass = new ShaderPass(gammaCorrectionShader);
      this.composer.addPass(this.gammaCorrectionPass);
      console.log('✓ 伽马校正效果已初始化（使用sRGB转换）');
    } catch (error) {
      console.warn('初始化伽马校正效果时出错，跳过此效果:', error);
    }
  }

  /**
   * 更新配置
   */
  updateConfig(newConfig: Partial<PostProcessingConfig>): void {
    const oldConfig = { ...this.config };
    this.config = { ...this.config, ...newConfig };

    // 更新辉光效果
    if (this.bloomPass) {
      if (newConfig.bloomThreshold !== undefined) {
        this.bloomPass.threshold = newConfig.bloomThreshold;
      }
      if (newConfig.bloomStrength !== undefined) {
        this.bloomPass.strength = newConfig.bloomStrength;
      }
      if (newConfig.bloomRadius !== undefined) {
        this.bloomPass.radius = newConfig.bloomRadius;
      }
    }

    // 更新色彩校正
    if (this.colorCorrectionPass) {
      const ccUniforms = this.colorCorrectionPass.uniforms as any;

      if (newConfig.brightness !== undefined && ccUniforms.mulRGB) {
        ccUniforms.mulRGB.value.set(newConfig.brightness, newConfig.brightness, newConfig.brightness);
      }

      if (newConfig.contrast !== undefined && ccUniforms.addRGB) {
        const add = (newConfig.contrast - 1.0) * 0.5;
        ccUniforms.addRGB.value.set(add, add, add);
      }

      if (newConfig.saturation !== undefined) {
        // 饱和度调整在ColorCorrectionShader中不支持，跳过
        console.warn('ColorCorrectionShader不支持饱和度调整，请使用其他着色器');
      }
    }

    // 更新伽马校正
    // GammaCorrectionShader没有可配置的gamma uniform
    if (newConfig.gamma !== undefined) {
      console.warn('GammaCorrectionShader不支持gamma配置，忽略gamma更新');
    }

    // 检查是否需要启用或禁用效果
    if (newConfig.enableBloom !== undefined && newConfig.enableBloom !== oldConfig.enableBloom) {
      this.toggleBloom(newConfig.enableBloom);
    }

    if (newConfig.enableColorCorrection !== undefined && newConfig.enableColorCorrection !== oldConfig.enableColorCorrection) {
      this.toggleColorCorrection(newConfig.enableColorCorrection);
    }

    if (newConfig.enableGammaCorrection !== undefined && newConfig.enableGammaCorrection !== oldConfig.enableGammaCorrection) {
      this.toggleGammaCorrection(newConfig.enableGammaCorrection);
    }

    console.log('后处理配置已更新');
  }

  /**
   * 切换辉光效果
   */
  toggleBloom(enabled: boolean): void {
    if (!this.composer) return;

    if (enabled && !this.bloomPass) {
      this.initializeBloomPass();
    } else if (!enabled && this.bloomPass) {
      this.composer.removePass(this.bloomPass);
      this.bloomPass.dispose();
      this.bloomPass = null;
    }
  }

  /**
   * 切换色彩校正
   */
  toggleColorCorrection(enabled: boolean): void {
    if (!this.composer) return;

    if (enabled && !this.colorCorrectionPass) {
      this.initializeColorCorrectionPass();
    } else if (!enabled && this.colorCorrectionPass) {
      this.composer.removePass(this.colorCorrectionPass);
      this.colorCorrectionPass = null;
    }
  }

  /**
   * 切换伽马校正
   */
  toggleGammaCorrection(enabled: boolean): void {
    if (!this.composer) return;

    if (enabled && !this.gammaCorrectionPass) {
      this.initializeGammaCorrectionPass();
    } else if (!enabled && this.gammaCorrectionPass) {
      this.composer.removePass(this.gammaCorrectionPass);
      this.gammaCorrectionPass = null;
    }
  }

  /**
   * 渲染后处理效果
   */
  render(): void {
    if (!this.isInitialized || !this.composer) {
      // 回退到普通渲染
      this.renderer.render(this.scene, this.camera);
      return;
    }

    this.composer.render();
  }

  /**
   * 处理窗口大小变化
   */
  onResize(): void {
    if (!this.isInitialized || !this.composer) return;

    this.composer.setSize(window.innerWidth, window.innerHeight);

    if (this.bloomPass) {
      this.bloomPass.setSize(window.innerWidth, window.innerHeight);
    }
  }

  /**
   * 启用高性能模式（降低后处理质量）
   */
  enablePerformanceMode(): void {
    this.updateConfig({
      bloomRadius: 0.05,
      bloomStrength: 0.5,
      bloomThreshold: 0.6,
    });
    console.log('启用后处理性能模式');
  }

  /**
   * 启用高质量模式（增强后处理效果）
   */
  enableQualityMode(): void {
    this.updateConfig({
      bloomRadius: 0.15,
      bloomStrength: 1.2,
      bloomThreshold: 0.3,
      saturation: 1.4,
    });
    console.log('启用后处理质量模式');
  }

  /**
   * 重置为默认配置
   */
  resetToDefault(): void {
    this.updateConfig(DEFAULT_POST_PROCESSING_CONFIG);
    console.log('后处理配置已重置为默认');
  }

  /**
   * 获取当前配置
   */
  getConfig(): PostProcessingConfig {
    return { ...this.config };
  }

  /**
   * 销毁后处理效果链
   */
  dispose(): void {
    if (!this.isInitialized) return;

    if (this.composer) {
      // 清理所有效果通道
      this.composer.passes.forEach(pass => {
        if (pass instanceof RenderPass) {
          // RenderPass不需要特殊清理
        } else if (pass instanceof UnrealBloomPass) {
          pass.dispose();
        } else if (pass instanceof ShaderPass) {
          // ShaderPass不需要特殊清理
        }
      });

      this.composer.dispose();
      this.composer = null;
    }

    this.bloomPass = null;
    this.colorCorrectionPass = null;
    this.gammaCorrectionPass = null;
    this.isInitialized = false;

    console.log('后处理效果链已销毁');
  }
}