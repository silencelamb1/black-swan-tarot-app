import * as THREE from 'three';

/**
 * 角色动画控制器
 * 负责管理角色模型的动画播放和状态
 */
export class CharacterAnimator {
  private model: THREE.Object3D;
  private mixer: THREE.AnimationMixer | null = null;
  private animations: Map<string, THREE.AnimationAction> = new Map();
  private currentAction: THREE.AnimationAction | null = null;

  // 变换动画参数
  private idleAnimationEnabled = true;
  private idleAmplitude = 0.05; // 浮动幅度
  private idleFrequency = 0.5; // 浮动频率 (Hz)
  private idleRotationAmplitude = 0.02; // 旋转幅度 (弧度)
  private idleTime = 0;

  // 原始位置和旋转（用于动画基准）
  private originalPosition = new THREE.Vector3();
  private originalRotation = new THREE.Euler();

  constructor(model: THREE.Object3D, gltfAnimations: THREE.AnimationClip[] = []) {
    this.model = model;

    // 保存原始变换
    this.originalPosition.copy(model.position);
    this.originalRotation.copy(model.rotation);

    // 如果有预定义动画，初始化动画混合器
    if (gltfAnimations && gltfAnimations.length > 0) {
      this.mixer = new THREE.AnimationMixer(model);

      // 注册所有动画片段
      gltfAnimations.forEach((clip) => {
        const action = this.mixer!.clipAction(clip);
        this.animations.set(clip.name, action);
      });

      console.log(`角色动画控制器初始化，包含 ${gltfAnimations.length} 个预定义动画`);
    } else {
      console.log('角色模型没有预定义动画，将使用变换动画');
    }
  }

  /**
   * 播放指定动画
   * @param name 动画名称
   * @param fadeDuration 淡入淡出时间（秒）
   */
  play(name: string, fadeDuration: number = 0.3): void {
    // 如果有预定义动画
    if (this.animations.has(name)) {
      const action = this.animations.get(name)!;

      if (this.currentAction) {
        // 淡出当前动画
        this.currentAction.fadeOut(fadeDuration);
      }

      // 淡入新动画
      action.reset().fadeIn(fadeDuration).play();
      this.currentAction = action;
      this.idleAnimationEnabled = false; // 禁用空闲变换动画
      console.log(`播放预定义动画: ${name}`);
    } else {
      console.warn(`动画 "${name}" 不存在，将使用变换动画`);
      this.idleAnimationEnabled = true;
    }
  }

  /**
   * 停止当前动画
   * @param fadeDuration 淡出时间
   */
  stop(fadeDuration: number = 0.3): void {
    if (this.currentAction) {
      this.currentAction.fadeOut(fadeDuration);
      this.currentAction = null;
    }
    this.idleAnimationEnabled = true; // 重新启用空闲动画
  }

  /**
   * 更新动画
   * @param deltaTime 时间增量（秒）
   */
  update(deltaTime: number): void {
    // 更新预定义动画混合器
    if (this.mixer) {
      this.mixer.update(deltaTime);
    }

    // 更新空闲变换动画
    if (this.idleAnimationEnabled) {
      this.updateIdleAnimation(deltaTime);
    }
  }

  /**
   * 更新空闲动画（轻微浮动和旋转）
   */
  private updateIdleAnimation(deltaTime: number): void {
    this.idleTime += deltaTime;

    // 垂直浮动（类似呼吸）
    const floatOffset = Math.sin(this.idleTime * Math.PI * 2 * this.idleFrequency) * this.idleAmplitude;

    // 轻微旋转（类似放松姿态）
    const rotationOffset = Math.sin(this.idleTime * Math.PI * 2 * this.idleFrequency * 0.7) * this.idleRotationAmplitude;

    // 应用变换
    this.model.position.y = this.originalPosition.y + floatOffset;
    this.model.rotation.z = this.originalRotation.z + rotationOffset * 0.3;
    this.model.rotation.x = this.originalRotation.x + rotationOffset * 0.1;
  }

  /**
   * 设置空闲动画参数
   */
  setIdleAnimationParams(amplitude: number, frequency: number, rotationAmplitude: number): void {
    this.idleAmplitude = amplitude;
    this.idleFrequency = frequency;
    this.idleRotationAmplitude = rotationAmplitude;
  }

  /**
   * 获取可用动画列表
   */
  getAnimationNames(): string[] {
    return Array.from(this.animations.keys());
  }

  /**
   * 检查是否有预定义动画
   */
  hasPredefinedAnimations(): boolean {
    return this.animations.size > 0;
  }

  /**
   * 手动设置姿势（如果模型有骨骼）
   * 这是一个简化版本，需要根据实际模型骨骼结构调整
   */
  setPose(poseName: string): void {
    console.log(`尝试设置姿势: ${poseName}`);

    // 根据姿势名称调用相应的姿势应用方法
    switch (poseName) {
      case 'head_rest':
        // 模拟用手撑住头的姿势
        this.applyHeadRestPose();
        break;
      case 'idle':
        // 空闲姿势：重置为默认空闲动画
        this.resetToIdlePose();
        break;
      case 'standing':
        // 站立姿势：直立，手臂自然下垂
        this.applyStandingPose();
        break;
      default:
        console.warn(`未知姿势: ${poseName}，使用默认空闲姿势`);
        this.resetToIdlePose();
        break;
    }
  }

  /**
   * 应用撑头姿势（用手撑住头）
   */
  private applyHeadRestPose(): void {
    console.log('正在应用撑头姿势...');

    let bonesFound = 0;
    let adjustmentsMade = 0;

    // 收集所有骨骼名称用于调试
    const boneNames: string[] = [];
    this.traverseAndFindBones(this.model, (bone) => {
      boneNames.push(bone.name);
    });

    if (boneNames.length > 0) {
      console.log(`发现 ${boneNames.length} 个骨骼:`, boneNames);
    } else {
      console.log('未发现任何骨骼，模型可能没有骨骼系统');
    }

    this.traverseAndFindBones(this.model, (bone) => {
      const boneName = bone.name.toLowerCase();

      // 输出当前骨骼信息用于调试
      if (boneNames.length <= 20) { // 只在小规模骨骼系统中输出详细调试
        console.log(`检查骨骼: "${bone.name}" (小写: "${boneName}")`);
      }

      // 头部骨骼：轻微低头和倾斜
      // 支持英文和中文关键词
      if (boneName.includes('head') || boneName.includes('skull') ||
          boneName.includes('头') || boneName.includes('头部') || boneName.includes('脑袋')) {
        // 低头 (绕X轴旋转)
        bone.rotation.x += 0.3; // 约17度低头
        // 向一侧轻微倾斜 (绕Z轴旋转)
        bone.rotation.z += 0.15; // 约8.5度倾斜
        bonesFound++;
        adjustmentsMade++;
        console.log(`调整头部骨骼: ${bone.name}, 旋转: x=${bone.rotation.x.toFixed(3)}, z=${bone.rotation.z.toFixed(3)}`);
      }
      // 颈部骨骼：支持头部动作
      // 支持英文和中文关键词
      else if (boneName.includes('neck') || boneName.includes('cervical') ||
               boneName.includes('颈') || boneName.includes('脖子') || boneName.includes('颈部')) {
        // 向同一侧倾斜
        bone.rotation.z += 0.1; // 约5.7度倾斜
        // 轻微前倾
        bone.rotation.x += 0.15; // 约8.5度前倾
        bonesFound++;
        adjustmentsMade++;
        console.log(`调整颈部骨骼: ${bone.name}, 旋转: x=${bone.rotation.x.toFixed(3)}, z=${bone.rotation.z.toFixed(3)}`);
      }
      // 肩部骨骼：抬起一侧肩膀
      // 支持英文和中文关键词
      else if (boneName.includes('shoulder') || boneName.includes('clavicle') ||
               boneName.includes('肩') || boneName.includes('肩膀')) {
        // 检查是左肩还是右肩（假设右手撑头）
        // 支持英文和中文左右标识
        if (boneName.includes('right') || boneName.includes('r_') || boneName.includes('_r') ||
            boneName.includes('右') || boneName.includes('r') || boneName.includes('right')) {
          // 右肩：向前抬起（绕Z轴负方向）
          bone.rotation.z -= 0.4; // 约23度抬起
          // 轻微向前（绕X轴）
          bone.rotation.x += 0.2; // 约11.5度向前
          bonesFound++;
          adjustmentsMade++;
          console.log(`调整右肩骨骼: ${bone.name}, 旋转: x=${bone.rotation.x.toFixed(3)}, z=${bone.rotation.z.toFixed(3)}`);
        }
      }
      // 上臂骨骼：弯曲肘部
      // 支持英文和中文关键词
      else if (boneName.includes('upperarm') || boneName.includes('bicep') ||
               (boneName.includes('arm') && !boneName.includes('forearm')) ||
               boneName.includes('上臂') || boneName.includes('大臂') || boneName.includes('臂')) {
        // 检查是左臂还是右臂（假设右手撑头）
        // 支持英文和中文左右标识
        if (boneName.includes('right') || boneName.includes('r_') || boneName.includes('_r') ||
            boneName.includes('右') || boneName.includes('r') || boneName.includes('right')) {
          // 右臂：抬起（绕X轴负方向）和弯曲（绕Z轴）
          bone.rotation.x -= 0.7; // 约40度抬起
          bone.rotation.z += 0.5; // 约28.6度弯曲
          bonesFound++;
          adjustmentsMade++;
          console.log(`调整右上臂骨骼: ${bone.name}, 旋转: x=${bone.rotation.x.toFixed(3)}, z=${bone.rotation.z.toFixed(3)}`);
        }
      }
      // 前臂骨骼：进一步弯曲
      // 支持英文和中文关键词
      else if (boneName.includes('forearm') || boneName.includes('elbow') ||
               boneName.includes('lowerarm') ||
               boneName.includes('前臂') || boneName.includes('小臂') || boneName.includes('肘')) {
        // 检查是左臂还是右臂
        // 支持英文和中文左右标识
        if (boneName.includes('right') || boneName.includes('r_') || boneName.includes('_r') ||
            boneName.includes('右') || boneName.includes('r') || boneName.includes('right')) {
          // 前臂：弯曲（绕X轴）
          bone.rotation.x += 1.2; // 约68.8度弯曲
          bonesFound++;
          adjustmentsMade++;
          console.log(`调整右前臂骨骼: ${bone.name}, 旋转: x=${bone.rotation.x.toFixed(3)}`);
        }
      }
      // 手部骨骼：手腕弯曲，手指放松
      // 支持英文和中文关键词
      else if (boneName.includes('hand') || boneName.includes('wrist') ||
               boneName.includes('手') || boneName.includes('手腕')) {
        // 检查是左手还是右手
        // 支持英文和中文左右标识
        if (boneName.includes('right') || boneName.includes('r_') || boneName.includes('_r') ||
            boneName.includes('右') || boneName.includes('r') || boneName.includes('right')) {
          // 手腕：轻微弯曲（绕X轴）
          bone.rotation.x += 0.3; // 约17度弯曲
          // 手腕旋转（绕Z轴）
          bone.rotation.z += 0.2; // 约11.5度旋转
          bonesFound++;
          adjustmentsMade++;
          console.log(`调整右手骨骼: ${bone.name}, 旋转: x=${bone.rotation.x.toFixed(3)}, z=${bone.rotation.z.toFixed(3)}`);
        }
      }
    });

    console.log(`撑头姿势应用完成: 找到 ${bonesFound} 个骨骼, 进行了 ${adjustmentsMade} 处调整`);

    // 如果没有找到任何骨骼，尝试使用变换动画模拟姿势
    if (bonesFound === 0) {
      console.log('未找到骨骼，将使用变换动画模拟撑头姿势');
      this.simulateHeadRestWithTransformAnimation();
    }
  }

  /**
   * 使用变换动画模拟撑头姿势（当模型没有骨骼时）
   */
  private simulateHeadRestWithTransformAnimation(): void {
    console.log('使用变换动画模拟撑头姿势');

    // 修改空闲动画参数，模拟撑头姿势的轻微动作
    // 减小浮动幅度，增加旋转幅度，模拟头部支撑动作
    this.idleAmplitude = 0.02; // 更小的浮动幅度
    this.idleFrequency = 0.3; // 更慢的频率
    this.idleRotationAmplitude = 0.05; // 更大的旋转幅度

    // 还可以在这里添加额外的变换来模拟姿势
    // 例如：整体模型轻微倾斜
    this.model.rotation.z += 0.1; // 整体轻微倾斜

    console.log('变换动画参数已调整为撑头姿势模式');
  }

  /**
   * 遍历模型查找骨骼
   */
  private traverseAndFindBones(object: THREE.Object3D, callback: (bone: THREE.Bone) => void): void {
    object.traverse((child) => {
      if (child instanceof THREE.Bone) {
        callback(child);
      }
    });
  }

  /**
   * 重置为空闲姿势（默认参数）
   */
  private resetToIdlePose(): void {
    console.log('重置为空闲姿势');

    // 重置空闲动画参数为默认值
    this.idleAmplitude = 0.05;
    this.idleFrequency = 0.5;
    this.idleRotationAmplitude = 0.02;

    // 如果有骨骼，可以尝试重置骨骼旋转
    // 这里简化处理，仅重置变换动画参数
    console.log('空闲动画参数已重置为默认值');
  }

  /**
   * 应用站立姿势（直立，手臂自然下垂）
   */
  private applyStandingPose(): void {
    console.log('应用站立姿势');

    // 站立姿势：重置所有骨骼旋转为初始状态
    // 这里需要根据实际模型骨骼结构实现
    // 目前只记录日志
    console.log('站立姿势应用（需要根据模型骨骼实现）');

    // 如果没有骨骼，使用默认空闲参数
    this.resetToIdlePose();
  }

  /**
   * 销毁资源
   */
  destroy(): void {
    if (this.mixer) {
      this.mixer.stopAllAction();
      // 注意：AnimationMixer没有dispose方法
    }
    this.animations.clear();
  }
}