import * as THREE from 'three';

/**
 * 粒子类型枚举
 */
export enum ParticleType {
  MEMORY_BUTTERFLY = 'memory_butterfly',
  STARLIGHT = 'starlight',
  FATE_ENERGY = 'fate_energy',
  SMOKE = 'smoke',
}

/**
 * 粒子配置接口
 */
interface ParticleConfig {
  type: ParticleType;
  count: number;
  position: THREE.Vector3;
  size: number;
  color: THREE.Color;
  velocity: THREE.Vector3;
  velocityRandomness: number;
  lifetime: number;
  sizeOverLifetime?: boolean;
  fadeInOut?: boolean;
  rotationSpeed?: number;
}

/**
 * 粒子系统管理器
 * 管理各种类型的粒子效果：记忆蝴蝶、星光、命途能量等
 */
export class ParticleSystemManager {
  private scene: THREE.Scene;
  private particleGroups: Map<string, THREE.Points> = new Map();
  private particleConfigs: Map<string, ParticleConfig> = new Map();
  private particleData: Map<string, {
    positions: Float32Array;
    velocities: Float32Array;
    lifetimes: Float32Array;
    ages: Float32Array;
    rotations: Float32Array;
    rotationSpeeds: Float32Array;
    colors: Float32Array;
    sizes: Float32Array;
  }> = new Map();

  private clock: THREE.Clock;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.clock = new THREE.Clock();
  }

  /**
   * 创建粒子系统
   */
  createParticleSystem(id: string, config: ParticleConfig): void {
    // 检查是否已存在
    if (this.particleGroups.has(id)) {
      console.warn(`粒子系统 ${id} 已存在`);
      return;
    }

    // 创建粒子几何体
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(config.count * 3);
    const colors = new Float32Array(config.count * 3);
    const sizes = new Float32Array(config.count);
    const velocities = new Float32Array(config.count * 3);
    const lifetimes = new Float32Array(config.count);
    const ages = new Float32Array(config.count);
    const rotations = new Float32Array(config.count);
    const rotationSpeeds = new Float32Array(config.count);

    // 初始化粒子数据
    for (let i = 0; i < config.count; i++) {
      // 位置：以配置位置为中心，随机偏移
      const baseX = config.position.x;
      const baseY = config.position.y;
      const baseZ = config.position.z;

      // 根据粒子类型设置不同的初始位置分布
      let offsetX, offsetY, offsetZ;
      switch (config.type) {
        case ParticleType.MEMORY_BUTTERFLY:
          // 蝴蝶：在中心区域随机分布
          offsetX = (Math.random() - 0.5) * 2.0;
          offsetY = (Math.random() - 0.5) * 1.0;
          offsetZ = (Math.random() - 0.5) * 2.0;
          break;
        case ParticleType.STARLIGHT:
          // 星光：在较大范围内随机分布
          offsetX = (Math.random() - 0.5) * 5.0;
          offsetY = (Math.random() - 0.5) * 3.0;
          offsetZ = (Math.random() - 0.5) * 5.0;
          break;
        case ParticleType.FATE_ENERGY:
          // 命途能量：在垂直方向上分布
          offsetX = (Math.random() - 0.5) * 1.0;
          offsetY = Math.random() * 2.0;
          offsetZ = (Math.random() - 0.5) * 1.0;
          break;
        case ParticleType.SMOKE:
          // 烟雾：在水平面上分布
          offsetX = (Math.random() - 0.5) * 3.0;
          offsetY = 0;
          offsetZ = (Math.random() - 0.5) * 3.0;
          break;
        default:
          offsetX = offsetY = offsetZ = 0;
      }

      positions[i * 3] = baseX + offsetX;
      positions[i * 3 + 1] = baseY + offsetY;
      positions[i * 3 + 2] = baseZ + offsetZ;

      // 颜色
      colors[i * 3] = config.color.r;
      colors[i * 3 + 1] = config.color.g;
      colors[i * 3 + 2] = config.color.b;

      // 大小：基础大小加随机
      const sizeRandomness = 0.5;
      sizes[i] = config.size * (0.8 + Math.random() * sizeRandomness);

      // 速度：基础速度加随机
      velocities[i * 3] = config.velocity.x + (Math.random() - 0.5) * config.velocityRandomness;
      velocities[i * 3 + 1] = config.velocity.y + (Math.random() - 0.5) * config.velocityRandomness;
      velocities[i * 3 + 2] = config.velocity.z + (Math.random() - 0.5) * config.velocityRandomness;

      // 生命周期
      lifetimes[i] = config.lifetime * (0.7 + Math.random() * 0.6); // 70%-130%的随机生命周期
      ages[i] = 0;

      // 旋转和旋转速度
      rotations[i] = Math.random() * Math.PI * 2;
      rotationSpeeds[i] = (Math.random() - 0.5) * 2.0 * (config.rotationSpeed || 0.5);
    }

    // 设置几何体属性
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

    // 创建粒子材质
    const material = new THREE.PointsMaterial({
      size: config.size,
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });

    // 根据粒子类型调整材质
    switch (config.type) {
      case ParticleType.MEMORY_BUTTERFLY:
        material.map = this.createButterflyTexture();
        material.blending = THREE.NormalBlending;
        break;
      case ParticleType.STARLIGHT:
        material.map = this.createStarTexture();
        material.blending = THREE.AdditiveBlending;
        break;
      case ParticleType.FATE_ENERGY:
        material.map = this.createEnergyTexture();
        material.blending = THREE.AdditiveBlending;
        break;
    }

    // 创建粒子系统
    const particleSystem = new THREE.Points(geometry, material);
    particleSystem.userData.id = id;
    this.scene.add(particleSystem);

    // 存储引用和数据
    this.particleGroups.set(id, particleSystem);
    this.particleConfigs.set(id, config);
    this.particleData.set(id, {
      positions,
      velocities,
      lifetimes,
      ages,
      rotations,
      rotationSpeeds,
      colors,
      sizes,
    });

    console.log(`创建粒子系统: ${id} (类型: ${config.type}, 数量: ${config.count})`);
  }

  /**
   * 创建记忆蝴蝶纹理（占位符）
   */
  private createButterflyTexture(): THREE.Texture {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;

    // 绘制简单的蝴蝶形状
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(32, 20, 15, 8, 0, 0, Math.PI * 2);
    ctx.ellipse(32, 44, 15, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // 添加翅膀细节
    ctx.strokeStyle = '#9d8bff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(32, 20);
    ctx.lineTo(20, 10);
    ctx.moveTo(32, 20);
    ctx.lineTo(44, 10);
    ctx.stroke();

    const texture = new THREE.CanvasTexture(canvas);
    return texture;
  }

  /**
   * 创建星光纹理（占位符）
   */
  private createStarTexture(): THREE.Texture {
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext('2d')!;

    // 绘制星光形状
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(16, 16, 8, 0, Math.PI * 2);

    // 添加星芒
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4;
      const x1 = 16 + Math.cos(angle) * 8;
      const y1 = 16 + Math.sin(angle) * 8;
      const x2 = 16 + Math.cos(angle) * 12;
      const y2 = 16 + Math.sin(angle) * 12;
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
    }

    ctx.fill();

    const texture = new THREE.CanvasTexture(canvas);
    return texture;
  }

  /**
   * 创建能量纹理（占位符）
   */
  private createEnergyTexture(): THREE.Texture {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;

    // 绘制能量球
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, '#ffffff');
    gradient.addColorStop(0.3, '#9d8bff');
    gradient.addColorStop(1, 'rgba(157, 139, 255, 0)');

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(32, 32, 32, 0, Math.PI * 2);
    ctx.fill();

    const texture = new THREE.CanvasTexture(canvas);
    return texture;
  }

  /**
   * 更新所有粒子系统
   */
  update(): void {
    const deltaTime = this.clock.getDelta();

    for (const [id, particleSystem] of this.particleGroups.entries()) {
      const config = this.particleConfigs.get(id)!;
      const data = this.particleData.get(id)!;
      const geometry = particleSystem.geometry;

      // 更新每个粒子
      for (let i = 0; i < config.count; i++) {
        // 更新年龄
        data.ages[i] += deltaTime;

        // 检查粒子是否死亡
        if (data.ages[i] >= data.lifetimes[i]) {
          // 重置粒子
          this.resetParticle(id, i);
          continue;
        }

        // 计算生命周期进度 (0-1)
        const lifeProgress = data.ages[i] / data.lifetimes[i];

        // 更新位置
        data.positions[i * 3] += data.velocities[i * 3] * deltaTime;
        data.positions[i * 3 + 1] += data.velocities[i * 3 + 1] * deltaTime;
        data.positions[i * 3 + 2] += data.velocities[i * 3 + 2] * deltaTime;

        // 更新旋转
        data.rotations[i] += data.rotationSpeeds[i] * deltaTime;

        // 根据粒子类型应用特殊运动
        switch (config.type) {
          case ParticleType.MEMORY_BUTTERFLY:
            // 蝴蝶：上下浮动
            data.positions[i * 3 + 1] += Math.sin(data.ages[i] * 2 + i) * 0.1 * deltaTime;
            // 蝴蝶：轻微转向
            data.velocities[i * 3] += (Math.random() - 0.5) * 0.1 * deltaTime;
            data.velocities[i * 3 + 2] += (Math.random() - 0.5) * 0.1 * deltaTime;
            break;
          case ParticleType.STARLIGHT:
            // 星光：轻微闪烁
            const twinkle = 0.8 + 0.2 * Math.sin(data.ages[i] * 5 + i);
            data.sizes[i] = data.sizes[i] * twinkle;
            break;
          case ParticleType.FATE_ENERGY:
            // 命途能量：向上流动，轻微螺旋
            const spiralRadius = 0.5;
            const spiralSpeed = 1.0;
            data.positions[i * 3] += Math.sin(data.ages[i] * spiralSpeed + i) * spiralRadius * deltaTime;
            data.positions[i * 3 + 2] += Math.cos(data.ages[i] * spiralSpeed + i) * spiralRadius * deltaTime;
            break;
        }

        // 应用生命周期效果
        if (config.fadeInOut) {
          // 淡入淡出效果
          const alpha = this.calculateAlpha(lifeProgress);
          // 这里可以通过更新颜色alpha来实现，但需要修改材质
        }

        if (config.sizeOverLifetime) {
          // 大小随生命周期变化
          data.sizes[i] = data.sizes[i] * this.calculateSizeScale(lifeProgress);
        }
      }

      // 更新几何体属性
      const positionAttr = geometry.getAttribute('position') as THREE.BufferAttribute;
      positionAttr.array = data.positions;
      positionAttr.needsUpdate = true;

      const sizeAttr = geometry.getAttribute('size') as THREE.BufferAttribute;
      sizeAttr.array = data.sizes;
      sizeAttr.needsUpdate = true;
    }
  }

  /**
   * 重置单个粒子
   */
  private resetParticle(systemId: string, particleIndex: number): void {
    const config = this.particleConfigs.get(systemId)!;
    const data = this.particleData.get(systemId)!;

    // 重置位置到系统原点
    data.positions[particleIndex * 3] = config.position.x;
    data.positions[particleIndex * 3 + 1] = config.position.y;
    data.positions[particleIndex * 3 + 2] = config.position.z;

    // 重置年龄
    data.ages[particleIndex] = 0;

    // 重置生命周期（轻微随机）
    data.lifetimes[particleIndex] = config.lifetime * (0.7 + Math.random() * 0.6);

    // 重置速度（轻微随机）
    data.velocities[particleIndex * 3] = config.velocity.x + (Math.random() - 0.5) * config.velocityRandomness;
    data.velocities[particleIndex * 3 + 1] = config.velocity.y + (Math.random() - 0.5) * config.velocityRandomness;
    data.velocities[particleIndex * 3 + 2] = config.velocity.z + (Math.random() - 0.5) * config.velocityRandomness;

    // 重置大小
    const sizeRandomness = 0.5;
    data.sizes[particleIndex] = config.size * (0.8 + Math.random() * sizeRandomness);
  }

  /**
   * 计算透明度（淡入淡出曲线）
   */
  private calculateAlpha(lifeProgress: number): number {
    // 淡入 -> 保持 -> 淡出
    if (lifeProgress < 0.2) {
      return lifeProgress / 0.2; // 淡入
    } else if (lifeProgress > 0.8) {
      return (1 - lifeProgress) / 0.2; // 淡出
    }
    return 1.0; // 保持
  }

  /**
   * 计算大小缩放（生命周期曲线）
   */
  private calculateSizeScale(lifeProgress: number): number {
    // 开始时较小，中间最大，结束时较小
    if (lifeProgress < 0.3) {
      return 0.5 + lifeProgress / 0.3 * 0.5; // 增长
    } else if (lifeProgress > 0.7) {
      return 1.0 - (lifeProgress - 0.7) / 0.3; // 缩小
    }
    return 1.0; // 最大
  }

  /**
   * 创建预定义粒子效果
   */

  /**
   * 创建记忆蝴蝶效果
   */
  createMemoryButterflies(position: THREE.Vector3, count: number = 20): string {
    const id = `butterflies_${Date.now()}`;
    this.createParticleSystem(id, {
      type: ParticleType.MEMORY_BUTTERFLY,
      count,
      position,
      size: 0.5,
      color: new THREE.Color(0x9d8bff),
      velocity: new THREE.Vector3(0, 0.2, 0),
      velocityRandomness: 0.5,
      lifetime: 10,
      fadeInOut: true,
      rotationSpeed: 0.5,
    });
    return id;
  }

  /**
   * 创建星光效果
   */
  createStarlight(position: THREE.Vector3, count: number = 50): string {
    const id = `starlight_${Date.now()}`;
    this.createParticleSystem(id, {
      type: ParticleType.STARLIGHT,
      count,
      position,
      size: 0.2,
      color: new THREE.Color(0xffd700),
      velocity: new THREE.Vector3(0, 0, 0),
      velocityRandomness: 0.1,
      lifetime: 5,
      sizeOverLifetime: true,
      fadeInOut: true,
    });
    return id;
  }

  /**
   * 创建命途能量效果
   */
  createFateEnergy(position: THREE.Vector3, count: number = 30): string {
    const id = `fate_energy_${Date.now()}`;
    this.createParticleSystem(id, {
      type: ParticleType.FATE_ENERGY,
      count,
      position,
      size: 0.3,
      color: new THREE.Color(0xff69b4),
      velocity: new THREE.Vector3(0, 0.5, 0),
      velocityRandomness: 0.3,
      lifetime: 8,
      fadeInOut: true,
      sizeOverLifetime: true,
    });
    return id;
  }

  /**
   * 创建烟雾效果
   */
  createSmoke(position: THREE.Vector3, count: number = 40): string {
    const id = `smoke_${Date.now()}`;
    this.createParticleSystem(id, {
      type: ParticleType.SMOKE,
      count,
      position,
      size: 0.4,
      color: new THREE.Color(0x888888),
      velocity: new THREE.Vector3(0, 0.3, 0),
      velocityRandomness: 0.4,
      lifetime: 7,
      fadeInOut: true,
      sizeOverLifetime: true,
    });
    return id;
  }

  /**
   * 移除粒子系统
   */
  removeParticleSystem(id: string): void {
    const particleSystem = this.particleGroups.get(id);
    if (particleSystem) {
      this.scene.remove(particleSystem);
      particleSystem.geometry.dispose();
      if (Array.isArray(particleSystem.material)) {
        particleSystem.material.forEach(m => m.dispose());
      } else {
        particleSystem.material.dispose();
      }
    }

    this.particleGroups.delete(id);
    this.particleConfigs.delete(id);
    this.particleData.delete(id);

    console.log(`移除粒子系统: ${id}`);
  }

  /**
   * 清理所有粒子系统
   */
  dispose(): void {
    for (const [id] of this.particleGroups.entries()) {
      this.removeParticleSystem(id);
    }
    this.particleGroups.clear();
    this.particleConfigs.clear();
    this.particleData.clear();
  }
}