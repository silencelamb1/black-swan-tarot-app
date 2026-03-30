import { ConfigManager } from '@/core/config-manager';
import { StorageService } from './storage-service';
import { AppConfig } from '@/core/app';
import { UserPreferences } from '@/types';

/**
 * 统一配置服务
 * 整合应用配置和用户偏好设置
 */
export class ConfigService {
  private static instance: ConfigService;
  private configManager: ConfigManager;
  private storageService: StorageService;
  private isInitialized = false;

  private constructor() {
    // 创建默认配置
    const defaultAppConfig: AppConfig = {
      renderer: {
        antialias: true,
        alpha: true,
        precision: 'highp',
        powerPreference: 'high-performance',
      },
      performance: {
        targetFPS: 60,
        enableStats: import.meta.env.DEV,
        enableDebug: import.meta.env.DEV,
      },
      features: {
        enableShadows: true,
        enablePostProcessing: true,
        enableParticles: true,
        enableEffects: true,
      },
    };

    this.configManager = new ConfigManager(defaultAppConfig);
    this.storageService = StorageService.getInstance();
  }

  /**
   * 获取配置服务单例
   */
  static getInstance(): ConfigService {
    if (!ConfigService.instance) {
      ConfigService.instance = new ConfigService();
    }
    return ConfigService.instance;
  }

  /**
   * 初始化配置服务
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      return;
    }

    try {
      // 初始化存储服务
      await this.storageService.initialize();

      // 尝试加载保存的用户偏好
      const savedPreferences = await this.storageService.getUserPreferences();
      if (savedPreferences) {
        console.log('已加载保存的用户偏好');
      }

      this.isInitialized = true;
      console.log('配置服务初始化完成');
    } catch (error) {
      console.error('配置服务初始化失败:', error);
      throw error;
    }
  }

  /**
   * 获取完整配置（应用配置 + 用户偏好）
   */
  async getFullConfig(): Promise<{
    appConfig: AppConfig;
    userPreferences: UserPreferences | null;
  }> {
    await this.ensureInitialized();

    const appConfig = this.configManager.getConfig();
    const userPreferences = await this.storageService.getUserPreferences();

    return {
      appConfig,
      userPreferences,
    };
  }

  /**
   * 获取应用配置
   */
  getAppConfig(): AppConfig {
    return this.configManager.getConfig();
  }

  /**
   * 更新应用配置
   */
  updateAppConfig(updates: Partial<AppConfig>): boolean {
    const success = this.configManager.updateConfig(updates);
    if (success) {
      console.log('应用配置已更新');
    }
    return success;
  }

  /**
   * 获取用户偏好设置
   */
  async getUserPreferences(): Promise<UserPreferences | null> {
    await this.ensureInitialized();
    return this.storageService.getUserPreferences();
  }

  /**
   * 更新用户偏好设置
   */
  async updateUserPreferences(updates: Partial<UserPreferences>): Promise<void> {
    await this.ensureInitialized();

    const currentPreferences = await this.storageService.getUserPreferences();
    const newPreferences: UserPreferences = {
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
      ...currentPreferences,
      ...updates,
    };

    await this.storageService.saveUserPreferences(newPreferences);
    console.log('用户偏好设置已更新');
  }

  /**
   * 获取音频设置
   */
  async getAudioSettings(): Promise<UserPreferences['audio']> {
    const preferences = await this.getUserPreferences();
    return preferences?.audio || {
      enabled: true,
      volume: 0.8,
      ttsEnabled: true,
    };
  }

  /**
   * 更新音频设置
   */
  async updateAudioSettings(updates: Partial<UserPreferences['audio']>): Promise<void> {
    const currentPreferences = await this.getUserPreferences();
    const currentAudio = currentPreferences?.audio || {
      enabled: true,
      volume: 0.8,
      ttsEnabled: true,
    };

    const newAudio = { ...currentAudio, ...updates };
    await this.updateUserPreferences({ audio: newAudio });
  }

  /**
   * 获取视觉设置
   */
  async getVisualSettings(): Promise<UserPreferences['visual']> {
    const preferences = await this.getUserPreferences();
    return preferences?.visual || {
      quality: 'medium',
      particleEffects: true,
      postProcessing: true,
    };
  }

  /**
   * 更新视觉设置
   */
  async updateVisualSettings(updates: Partial<UserPreferences['visual']>): Promise<void> {
    const currentPreferences = await this.getUserPreferences();
    const currentVisual = currentPreferences?.visual || {
      quality: 'medium',
      particleEffects: true,
      postProcessing: true,
    };

    const newVisual = { ...currentVisual, ...updates };
    await this.updateUserPreferences({ visual: newVisual });

    // 如果更新了渲染质量，可能需要更新应用配置
    if (updates.quality) {
      this.handleQualityChange(updates.quality);
    }
  }

  /**
   * 处理渲染质量变化
   */
  private handleQualityChange(quality: 'low' | 'medium' | 'high'): void {
    const updates: Partial<AppConfig> = {};

    switch (quality) {
      case 'low':
        updates.renderer = { antialias: false, alpha: true, precision: 'lowp', powerPreference: 'default' };
        updates.performance = { targetFPS: 30, enableStats: false, enableDebug: false };
        updates.features = { enableShadows: false, enablePostProcessing: false, enableParticles: false, enableEffects: false };
        break;

      case 'medium':
        updates.renderer = { antialias: true, alpha: true, precision: 'mediump', powerPreference: 'default' };
        updates.performance = { targetFPS: 60, enableStats: true, enableDebug: false };
        updates.features = { enableShadows: true, enablePostProcessing: true, enableParticles: true, enableEffects: true };
        break;

      case 'high':
        updates.renderer = { antialias: true, alpha: true, precision: 'highp', powerPreference: 'high-performance' };
        updates.performance = { targetFPS: 60, enableStats: true, enableDebug: true };
        updates.features = { enableShadows: true, enablePostProcessing: true, enableParticles: true, enableEffects: true };
        break;
    }

    this.configManager.updateConfig(updates);
    console.log(`渲染质量已切换为: ${quality}`);
  }

  /**
   * 获取隐私设置
   */
  async getPrivacySettings(): Promise<UserPreferences['privacy']> {
    const preferences = await this.getUserPreferences();
    return preferences?.privacy || {
      allowAnalytics: false,
      saveHistory: true,
    };
  }

  /**
   * 更新隐私设置
   */
  async updatePrivacySettings(updates: Partial<UserPreferences['privacy']>): Promise<void> {
    const currentPreferences = await this.getUserPreferences();
    const currentPrivacy = currentPreferences?.privacy || {
      allowAnalytics: false,
      saveHistory: true,
    };

    const newPrivacy = { ...currentPrivacy, ...updates };
    await this.updateUserPreferences({ privacy: newPrivacy });
  }

  /**
   * 重置所有设置为默认值
   */
  async resetToDefaults(): Promise<void> {
    // 重置应用配置
    const defaultAppConfig: AppConfig = {
      renderer: {
        antialias: true,
        alpha: true,
        precision: 'highp',
        powerPreference: 'high-performance',
      },
      performance: {
        targetFPS: 60,
        enableStats: import.meta.env.DEV,
        enableDebug: import.meta.env.DEV,
      },
      features: {
        enableShadows: true,
        enablePostProcessing: true,
        enableParticles: true,
        enableEffects: true,
      },
    };

    this.configManager.resetToDefault(defaultAppConfig);

    // 重置用户偏好
    const defaultPreferences: UserPreferences = {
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

    await this.storageService.saveUserPreferences(defaultPreferences);
    console.log('所有配置已重置为默认值');
  }

  /**
   * 导出所有配置
   */
  async exportConfig(): Promise<string> {
    const [appConfig, userPreferences] = await Promise.all([
      Promise.resolve(this.configManager.exportConfig()),
      this.getUserPreferences(),
    ]);

    const exportData = {
      appConfig: JSON.parse(appConfig),
      userPreferences,
      exportedAt: new Date().toISOString(),
      version: '1.0',
    };

    return JSON.stringify(exportData, null, 2);
  }

  /**
   * 导入配置
   */
  async importConfig(configString: string): Promise<boolean> {
    try {
      const configData = JSON.parse(configString);

      if (configData.appConfig) {
        const success = this.configManager.importConfig(JSON.stringify(configData.appConfig));
        if (!success) {
          throw new Error('应用配置导入失败');
        }
      }

      if (configData.userPreferences) {
        await this.storageService.saveUserPreferences(configData.userPreferences);
      }

      console.log('配置导入成功');
      return true;
    } catch (error) {
      console.error('配置导入失败:', error);
      return false;
    }
  }

  /**
   * 获取配置摘要
   */
  async getConfigSummary(): Promise<{
    appConfig: string;
    audio: string;
    visual: string;
    privacy: string;
  }> {
    const [appConfig, userPreferences] = await Promise.all([
      Promise.resolve(this.configManager.getConfigSummary()),
      this.getUserPreferences(),
    ]);

    const audio = userPreferences?.audio || { enabled: true, volume: 0.8, ttsEnabled: true };
    const visual = userPreferences?.visual || { quality: 'medium', particleEffects: true, postProcessing: true };
    const privacy = userPreferences?.privacy || { allowAnalytics: false, saveHistory: true };

    return {
      appConfig: `${appConfig.renderer} | ${appConfig.performance}`,
      audio: `Enabled: ${audio.enabled}, Volume: ${audio.volume}, TTS: ${audio.ttsEnabled}`,
      visual: `Quality: ${visual.quality}, Particles: ${visual.particleEffects}, Post-processing: ${visual.postProcessing}`,
      privacy: `Analytics: ${privacy.allowAnalytics}, Save History: ${privacy.saveHistory}`,
    };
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
   * 销毁配置服务
   */
  destroy(): void {
    // 关闭存储服务连接
    this.storageService.close();
    this.isInitialized = false;
    console.log('配置服务已销毁');
  }
}