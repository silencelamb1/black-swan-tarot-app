import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';

/**
 * 资源类型定义
 */
export enum ResourceType {
  GLTF_MODEL = 'gltf_model',
  TEXTURE = 'texture',
  AUDIO = 'audio',
  FONT = 'font',
  CUBE_TEXTURE = 'cube_texture',
}

/**
 * 资源加载配置
 */
export interface ResourceLoadConfig {
  /** 资源类型 */
  type: ResourceType;
  /** 资源路径 */
  path: string;
  /** 可选：资源名称（用于引用） */
  name?: string;
  /** 可选：加载选项 */
  options?: {
    /** 纹理配置 */
    texture?: {
      anisotropy?: number;
      colorSpace?: THREE.ColorSpace;
      flipY?: boolean;
    };
    /** 模型配置 */
    model?: {
      useDraco?: boolean;
      dracoDecoderPath?: string;
      returnFullGLTF?: boolean; // 是否返回完整的GLTF对象（包含动画数据）
    };
    /** 音频配置 */
    audio?: {
      volume?: number;
      loop?: boolean;
    };
  };
}

/**
 * 加载进度回调
 */
export interface LoadProgressCallback {
  (progress: number, total: number, current: number): void;
}

/**
 * 加载错误回调
 */
export interface LoadErrorCallback {
  (error: Error, resource: ResourceLoadConfig): void;
}

/**
 * 加载完成的资源项
 */
interface LoadedResource {
  type: ResourceType;
  path: string;
  name: string;
  data: any;
  loadedAt: number;
  size?: number;
}

/**
 * 资源加载管理器
 * 负责管理3D资源（模型、纹理、音频）的加载、缓存和错误处理
 */
export class ResourceManager {
  private loaders: Map<ResourceType, any> = new Map();
  private cache: Map<string, LoadedResource> = new Map();
  private loadingQueue: Array<ResourceLoadConfig> = [];
  private isInitialized = false;

  // 加载统计
  private totalLoaded = 0;
  private totalErrors = 0;

  // 回调函数
  private progressCallback: LoadProgressCallback | null = null;
  private errorCallback: LoadErrorCallback | null = null;
  private completeCallback: (() => void) | null = null;

  constructor() {
    // 初始化加载器
    this.initializeLoaders();
  }

  /**
   * 初始化加载器
   */
  private initializeLoaders(): void {
    console.log('正在初始化资源加载管理器...');

    // 初始化GLTFLoader（支持DRACO压缩）
    const gltfLoader = new GLTFLoader();

    // 配置DRACO加载器（如果需要）
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');
    dracoLoader.setDecoderConfig({ type: 'js' });
    gltfLoader.setDRACOLoader(dracoLoader);

    this.loaders.set(ResourceType.GLTF_MODEL, gltfLoader);

    // 初始化纹理加载器
    const textureLoader = new THREE.TextureLoader();
    this.loaders.set(ResourceType.TEXTURE, textureLoader);

    // 初始化音频加载器
    const audioLoader = new THREE.AudioLoader();
    this.loaders.set(ResourceType.AUDIO, audioLoader);

    // 初始化字体加载器
    const fontLoader = new FontLoader();
    this.loaders.set(ResourceType.FONT, fontLoader);

    // 初始化立方体贴图加载器
    const cubeTextureLoader = new THREE.CubeTextureLoader();
    this.loaders.set(ResourceType.CUBE_TEXTURE, cubeTextureLoader);

    // 初始化KTX2加载器（用于压缩纹理）
    try {
      const ktx2Loader = new KTX2Loader();
      ktx2Loader.setTranscoderPath('https://www.gstatic.com/basis-universal/');
      this.loaders.set('ktx2_texture' as ResourceType, ktx2Loader);
    } catch (error) {
      console.warn('KTX2加载器初始化失败，将使用标准纹理加载器:', error);
    }

    this.isInitialized = true;
    console.log('✓ 资源加载管理器已初始化');
  }

  /**
   * 设置进度回调
   */
  setProgressCallback(callback: LoadProgressCallback): void {
    this.progressCallback = callback;
  }

  /**
   * 设置错误回调
   */
  setErrorCallback(callback: LoadErrorCallback): void {
    this.errorCallback = callback;
  }

  /**
   * 设置完成回调
   */
  setCompleteCallback(callback: () => void): void {
    this.completeCallback = callback;
  }

  /**
   * 添加资源到加载队列
   */
  addResources(resources: ResourceLoadConfig | ResourceLoadConfig[]): void {
    if (Array.isArray(resources)) {
      this.loadingQueue.push(...resources);
    } else {
      this.loadingQueue.push(resources);
    }
  }

  /**
   * 开始加载所有队列中的资源
   */
  async loadAll(): Promise<Map<string, any>> {
    if (!this.isInitialized) {
      throw new Error('资源加载管理器未初始化');
    }

    console.log(`开始加载 ${this.loadingQueue.length} 个资源...`);

    const total = this.loadingQueue.length;
    let loaded = 0;

    // 创建加载结果映射
    const results = new Map<string, any>();

    // 按类型分组加载，优化并行加载
    const groupedResources = this.groupResourcesByType(this.loadingQueue);

    // 按顺序加载每组资源
    for (const [type, resources] of groupedResources) {
      console.log(`正在加载 ${resources.length} 个 ${type} 资源...`);

      // 并行加载同类型资源
      const promises = resources.map(async (resource) => {
        try {
          const result = await this.loadSingle(resource);

          // 存储结果
          const resourceName = resource.name || this.generateResourceName(resource);
          results.set(resourceName, result);

          // 更新进度
          loaded++;
          if (this.progressCallback) {
            this.progressCallback(loaded / total, total, loaded);
          }

          return result;
        } catch (error) {
          this.handleLoadError(error as Error, resource);
          return null;
        }
      });

      // 等待当前组加载完成
      await Promise.all(promises);
    }

    // 清空加载队列
    this.loadingQueue = [];

    // 调用完成回调
    if (this.completeCallback) {
      this.completeCallback();
    }

    console.log(`✓ 资源加载完成: ${this.totalLoaded} 成功, ${this.totalErrors} 失败`);

    return results;
  }

  /**
   * 按类型分组资源
   */
  private groupResourcesByType(resources: ResourceLoadConfig[]): Map<ResourceType, ResourceLoadConfig[]> {
    const grouped = new Map<ResourceType, ResourceLoadConfig[]>();

    for (const resource of resources) {
      if (!grouped.has(resource.type)) {
        grouped.set(resource.type, []);
      }
      grouped.get(resource.type)!.push(resource);
    }

    return grouped;
  }

  /**
   * 加载单个资源（公共方法）
   */
  async loadSingle(config: ResourceLoadConfig): Promise<any> {
    // 检查缓存
    const cacheKey = this.getCacheKey(config);
    const cached = this.cache.get(cacheKey);
    if (cached) {
      console.log(`从缓存加载资源: ${config.path}`);
      return cached.data;
    }

    console.log(`加载资源: ${config.path}`);

    const loader = this.loaders.get(config.type);
    if (!loader) {
      throw new Error(`未找到对应类型的加载器: ${config.type}`);
    }

    // 根据类型加载资源
    let result: any;
    switch (config.type) {
      case ResourceType.GLTF_MODEL:
        result = await this.loadGLTFModel(loader, config);
        break;

      case ResourceType.TEXTURE:
        result = await this.loadTexture(loader, config);
        break;

      case ResourceType.AUDIO:
        result = await this.loadAudio(loader, config);
        break;

      case ResourceType.FONT:
        result = await this.loadFont(loader, config);
        break;

      case ResourceType.CUBE_TEXTURE:
        result = await this.loadCubeTexture(loader, config);
        break;

      default:
        throw new Error(`不支持的资源类型: ${config.type}`);
    }

    // 缓存结果
    this.cacheResource(cacheKey, config, result);

    this.totalLoaded++;
    return result;
  }

  /**
   * 加载GLTF模型
   */
  private async loadGLTFModel(loader: GLTFLoader, config: ResourceLoadConfig): Promise<any> {
    return new Promise((resolve, reject) => {
      loader.load(
        config.path,
        (gltf) => {
          console.log(`✓ GLTF模型加载成功: ${config.path}`);
          // 根据配置决定返回完整GLTF对象还是仅场景
          const returnFullGLTF = config.options?.model?.returnFullGLTF ?? false;
          const result = returnFullGLTF ? gltf : gltf.scene;
          console.log(`返回类型: ${returnFullGLTF ? '完整GLTF对象' : '场景组'}`);
          resolve(result);
        },
        (progress) => {
          // 进度跟踪
          if (progress.lengthComputable) {
            const percent = (progress.loaded / progress.total) * 100;
            console.log(`GLTF加载进度: ${percent.toFixed(1)}%`);
          }
        },
        (error) => {
          console.error(`✗ GLTF模型加载失败: ${config.path}`, error);
          reject(error);
        }
      );
    });
  }

  /**
   * 加载纹理
   */
  private async loadTexture(loader: THREE.TextureLoader, config: ResourceLoadConfig): Promise<THREE.Texture> {
    return new Promise((resolve, reject) => {
      const onLoad = (texture: THREE.Texture) => {
        // 应用配置选项
        const options = config.options?.texture;
        if (options) {
          if (options.anisotropy !== undefined) {
            texture.anisotropy = options.anisotropy;
          }
          if (options.colorSpace !== undefined) {
            texture.colorSpace = options.colorSpace;
          }
          if (options.flipY !== undefined) {
            texture.flipY = options.flipY;
          }
        }

        // 设置默认属性
        texture.needsUpdate = true;
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;

        console.log(`✓ 纹理加载成功: ${config.path}`);
        resolve(texture);
      };

      const onError = (error: any) => {
        console.error(`✗ 纹理加载失败: ${config.path}`, error);
        reject(error);
      };

      loader.load(config.path, onLoad, undefined, onError);
    });
  }

  /**
   * 加载音频
   */
  private async loadAudio(loader: THREE.AudioLoader, config: ResourceLoadConfig): Promise<AudioBuffer> {
    return new Promise((resolve, reject) => {
      loader.load(
        config.path,
        (buffer) => {
          console.log(`✓ 音频加载成功: ${config.path}`);
          resolve(buffer);
        },
        undefined,
        (error) => {
          console.error(`✗ 音频加载失败: ${config.path}`, error);
          reject(error);
        }
      );
    });
  }

  /**
   * 加载字体
   */
  private async loadFont(loader: FontLoader, config: ResourceLoadConfig): Promise<any> {
    return new Promise((resolve, reject) => {
      loader.load(
        config.path,
        (font: any) => {
          console.log(`✓ 字体加载成功: ${config.path}`);
          resolve(font);
        },
        undefined,
        (error: any) => {
          console.error(`✗ 字体加载失败: ${config.path}`, error);
          reject(error);
        }
      );
    });
  }

  /**
   * 加载立方体贴图
   */
  private async loadCubeTexture(loader: THREE.CubeTextureLoader, config: ResourceLoadConfig): Promise<THREE.CubeTexture> {
    // 立方体贴图需要6个路径
    // 这里简化处理，假设config.path是一个包含6个路径的数组或字符串模式
    return new Promise((resolve, reject) => {
      // 如果是字符串，假设是目录路径，自动生成6个面的路径
      let paths: string[];
      if (typeof config.path === 'string') {
        const basePath = config.path.replace(/\/?$/, '/');
        paths = [
          `${basePath}px.jpg`, `${basePath}nx.jpg`,
          `${basePath}py.jpg`, `${basePath}ny.jpg`,
          `${basePath}pz.jpg`, `${basePath}nz.jpg`,
        ];
      } else {
        paths = config.path as string[];
      }

      loader.load(
        paths,
        (texture) => {
          console.log(`✓ 立方体贴图加载成功: ${config.path}`);
          resolve(texture);
        },
        undefined,
        (error) => {
          console.error(`✗ 立方体贴图加载失败: ${config.path}`, error);
          reject(error);
        }
      );
    });
  }

  /**
   * 处理加载错误
   */
  private handleLoadError(error: Error, resource: ResourceLoadConfig): void {
    this.totalErrors++;

    console.error(`资源加载错误 (${resource.type}): ${resource.path}`, error);

    // 调用错误回调
    if (this.errorCallback) {
      this.errorCallback(error, resource);
    }

    // 创建占位符资源
    return this.createPlaceholderResource(resource);
  }

  /**
   * 创建占位符资源
   */
  private createPlaceholderResource(config: ResourceLoadConfig): any {
    console.log(`创建占位符资源: ${config.path}`);

    switch (config.type) {
      case ResourceType.GLTF_MODEL:
        // 创建简单立方体作为模型占位符
        const geometry = new THREE.BoxGeometry(1, 1, 1);
        const material = new THREE.MeshBasicMaterial({
          color: 0xff0000,
          wireframe: true
        });
        const mesh = new THREE.Mesh(geometry, material);
        const group = new THREE.Group();
        group.add(mesh);
        return group;

      case ResourceType.TEXTURE:
        // 创建单色纹理占位符
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d')!;
        ctx.fillStyle = '#ff0000';
        ctx.fillRect(0, 0, 256, 256);
        ctx.fillStyle = '#ffffff';
        ctx.font = '20px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('Missing', 128, 128);

        const texture = new THREE.CanvasTexture(canvas);
        texture.needsUpdate = true;
        return texture;

      default:
        // 返回null作为占位符
        return null;
    }
  }

  /**
   * 缓存资源
   */
  private cacheResource(key: string, config: ResourceLoadConfig, data: any): void {
    const resource: LoadedResource = {
      type: config.type,
      path: config.path,
      name: config.name || this.generateResourceName(config),
      data,
      loadedAt: Date.now(),
    };

    this.cache.set(key, resource);
  }

  /**
   * 获取缓存键
   */
  private getCacheKey(config: ResourceLoadConfig): string {
    return `${config.type}:${config.path}`;
  }

  /**
   * 生成资源名称
   */
  private generateResourceName(config: ResourceLoadConfig): string {
    const path = config.path;
    const fileName = path.split('/').pop() || path;
    const nameWithoutExt = fileName.replace(/\.[^/.]+$/, '');
    return `${config.type}_${nameWithoutExt}`;
  }

  /**
   * 获取已加载的资源
   */
  getResource(name: string): any | null {
    // 先按名称查找
    for (const [_, resource] of this.cache) {
      if (resource.name === name) {
        return resource.data;
      }
    }

    // 按路径查找
    for (const [_, resource] of this.cache) {
      if (resource.path === name) {
        return resource.data;
      }
    }

    return null;
  }

  /**
   * 检查资源是否已加载
   */
  hasResource(name: string): boolean {
    return this.getResource(name) !== null;
  }

  /**
   * 清理缓存
   */
  clearCache(): void {
    // 清理Three.js资源
    for (const resource of this.cache.values()) {
      if (resource.data && resource.data.dispose) {
        resource.data.dispose();
      } else if (resource.data instanceof THREE.Texture) {
        resource.data.dispose();
      } else if (resource.data instanceof THREE.Material) {
        resource.data.dispose();
      } else if (resource.data instanceof THREE.BufferGeometry) {
        resource.data.dispose();
      }
    }

    this.cache.clear();
    console.log('资源缓存已清理');
  }

  /**
   * 获取加载统计
   */
  getStats(): { totalLoaded: number; totalErrors: number; cacheSize: number } {
    return {
      totalLoaded: this.totalLoaded,
      totalErrors: this.totalErrors,
      cacheSize: this.cache.size,
    };
  }

  /**
   * 销毁资源管理器
   */
  destroy(): void {
    this.clearCache();
    this.loadingQueue = [];
    this.progressCallback = null;
    this.errorCallback = null;
    this.completeCallback = null;
    this.isInitialized = false;

    console.log('资源管理器已销毁');
  }
}