import { AppConfig } from './app';

/**
 * 配置管理器
 * 负责管理应用配置的加载、保存和验证
 */
export class ConfigManager {
  private config: AppConfig;
  private readonly STORAGE_KEY = 'black_swan_tarot_config';

  constructor(defaultConfig: AppConfig) {
    // 尝试从本地存储加载配置，否则使用默认配置
    this.config = this.loadConfig() || defaultConfig;
  }

  /**
   * 获取当前配置
   */
  getConfig(): AppConfig {
    return { ...this.config }; // 返回副本以保持不可变性
  }

  /**
   * 更新配置
   */
  updateConfig(updates: Partial<AppConfig>): boolean {
    const newConfig = { ...this.config, ...updates };

    // 验证新配置
    if (!this.validateConfig(newConfig)) {
      console.error('配置验证失败');
      return false;
    }

    this.config = newConfig;

    // 保存到本地存储
    this.saveConfig();

    console.log('配置已更新', updates);
    return true;
  }

  /**
   * 重置为默认配置
   */
  resetToDefault(defaultConfig: AppConfig): void {
    this.config = { ...defaultConfig };
    this.saveConfig();
    console.log('配置已重置为默认值');
  }

  /**
   * 从本地存储加载配置
   */
  private loadConfig(): AppConfig | null {
    try {
      const savedConfig = localStorage.getItem(this.STORAGE_KEY);
      if (!savedConfig) {
        return null;
      }

      const parsedConfig = JSON.parse(savedConfig);

      // 验证加载的配置
      if (this.validateConfig(parsedConfig)) {
        console.log('从本地存储加载配置成功');
        return parsedConfig;
      } else {
        console.warn('本地存储中的配置无效，使用默认配置');
        return null;
      }
    } catch (error) {
      console.error('加载配置失败:', error);
      return null;
    }
  }

  /**
   * 保存配置到本地存储
   */
  private saveConfig(): void {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.config));
      console.log('配置已保存到本地存储');
    } catch (error) {
      console.error('保存配置失败:', error);
    }
  }

  /**
   * 验证配置
   */
  private validateConfig(config: any): config is AppConfig {
    if (!config || typeof config !== 'object') {
      return false;
    }

    // 验证渲染器配置
    if (!config.renderer || typeof config.renderer !== 'object') {
      return false;
    }

    const { renderer } = config;
    if (
      typeof renderer.antialias !== 'boolean' ||
      typeof renderer.alpha !== 'boolean' ||
      !['highp', 'mediump', 'lowp'].includes(renderer.precision) ||
      !['default', 'high-performance', 'low-power'].includes(renderer.powerPreference)
    ) {
      return false;
    }

    // 验证性能配置
    if (!config.performance || typeof config.performance !== 'object') {
      return false;
    }

    const { performance } = config;
    if (
      typeof performance.targetFPS !== 'number' ||
      performance.targetFPS < 1 ||
      performance.targetFPS > 120 ||
      typeof performance.enableStats !== 'boolean' ||
      typeof performance.enableDebug !== 'boolean'
    ) {
      return false;
    }

    // 验证功能配置
    if (!config.features || typeof config.features !== 'object') {
      return false;
    }

    const { features } = config;
    if (
      typeof features.enableShadows !== 'boolean' ||
      typeof features.enablePostProcessing !== 'boolean' ||
      typeof features.enableParticles !== 'boolean'
    ) {
      return false;
    }

    return true;
  }

  /**
   * 导出当前配置
   */
  exportConfig(): string {
    return JSON.stringify(this.config, null, 2);
  }

  /**
   * 导入配置
   */
  importConfig(configString: string): boolean {
    try {
      const parsedConfig = JSON.parse(configString);

      if (this.validateConfig(parsedConfig)) {
        this.config = parsedConfig;
        this.saveConfig();
        console.log('配置导入成功');
        return true;
      } else {
        console.error('导入的配置无效');
        return false;
      }
    } catch (error) {
      console.error('导入配置失败:', error);
      return false;
    }
  }

  /**
   * 获取配置摘要
   */
  getConfigSummary(): {
    renderer: string;
    performance: string;
    features: string[];
  } {
    const { renderer, performance, features } = this.config;

    return {
      renderer: `Antialias: ${renderer.antialias}, Precision: ${renderer.precision}`,
      performance: `Target FPS: ${performance.targetFPS}, Debug: ${performance.enableDebug}`,
      features: [
        features.enableShadows ? 'Shadows' : null,
        features.enablePostProcessing ? 'Post-Processing' : null,
        features.enableParticles ? 'Particles' : null,
      ].filter(Boolean) as string[],
    };
  }

  /**
   * 销毁配置管理器
   */
  destroy(): void {
    // 在销毁前保存配置
    this.saveConfig();
    console.log('配置管理器已销毁');
  }
}