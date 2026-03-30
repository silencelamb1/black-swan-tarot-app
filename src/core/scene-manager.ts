import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { AppConfig } from './app';
import { ResourceManager, ResourceType } from './resource-manager';
import { CharacterAnimator } from './character-animator';

/**
 * 场景管理器
 * 负责Three.js场景的创建、管理和渲染
 */
export class SceneManager {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private controls: OrbitControls | null = null;
  private config: AppConfig;
  private resourceManager: ResourceManager;

  private isInitialized = false;
  private isPaused = false;

  // 事件回调
  private onCardHoverCallback: ((cardIndex: number, position: THREE.Vector3) => void) | null = null;
  private onCardSelectCallback: ((cardIndex: number, position: THREE.Vector3) => void) | null = null;
  private onCardFlipCallback: ((cardIndex: number, position: THREE.Vector3) => void) | null = null;
  private onSpreadFormedCallback: ((positions: THREE.Vector3[]) => void) | null = null;

  // 交互系统
  private raycaster: THREE.Raycaster;
  private mouse: THREE.Vector2;
  private hoveredCardIndex: number | null = null;
  private selectedCardIndices: number[] = [];
  private isPointerDown = false;

  // 角色管理
  private characterAnimator: CharacterAnimator | null = null;

  // 独立卡牌网格（用于支持不同正面材质）
  private frontMeshes: THREE.Mesh[] = [];
  private backMeshes: THREE.Mesh[] = [];

  // 视觉状态配置
  private readonly visualConfig = {
    hover: {
      yOffset: 0, // 悬停时不再上浮，改为高亮效果
      scale: 1.0, // 悬停时不再放大
      animationDuration: 200, // 动画持续时间（毫秒）
    },
    select: {
      yOffset: 0.6, // 选中时上浮高度
      scale: 1.1, // 选中时放大
      animationDuration: 300, // 动画持续时间（毫秒）
    },
    normal: {
      yOffset: 0, // 正常状态高度
      scale: 1.0, // 正常大小
      animationDuration: 200, // 动画持续时间（毫秒）
    },
  };

  // 牌阵布局配置
  private readonly spreadConfig = {
    threeCardSpread: {
      positions: [
        new THREE.Vector3(-3, 1.5, 0),  // 过去/左边位置
        new THREE.Vector3(0, 2.0, 0),   // 现在/中心位置
        new THREE.Vector3(3, 1.5, 0),   // 未来/右边位置
      ],
      rotations: [
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -0.2), // 轻微左转
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0),    // 正面朝前
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.2),  // 轻微右转
      ],
      animationDuration: 800, // 牌移动动画持续时间（毫秒）
      spreadRadius: 4.0, // 牌阵半径
    },
  };

  constructor(config: AppConfig) {
    this.config = config;
    this.resourceManager = new ResourceManager();

    // 创建基础Three.js对象
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera();
    this.renderer = new THREE.WebGLRenderer();

    // 初始化交互系统
    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();
    this.hoveredCardIndex = null;
    this.selectedCardIndices = [];
    this.isPointerDown = false;
  }

  /**
   * 初始化场景
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      console.warn('场景管理器已经初始化');
      return;
    }

    try {
      console.log('正在初始化3D场景...');

      // 1. 初始化渲染器
      this.initializeRenderer();

      // 2. 初始化相机
      this.initializeCamera();

      // 3. 初始化相机控制
      this.initializeControls();

      // 4. 初始化场景
      this.initializeScene();

      // 5. 预加载核心资源
      await this.preloadResources();

      // 6. 初始化灯光
      this.initializeLights();

      // 7. 初始化占卜桌
      this.initializeDivinationTable();

      // 8. 初始化卡牌
      await this.initializeCards();

      // 9. 异步加载角色模型（不阻塞主流程）- 已禁用，专注于AI对话功能
      // this.loadCharacterModel().catch(error => {
      //   console.warn('角色模型加载失败，但不影响主流程:', error);
      // });

      // 10. 初始化交互事件监听器
      this.initializeInteractionEvents();

      this.isInitialized = true;
      console.log('✓ 3D场景初始化完成');
    } catch (error) {
      console.error('场景初始化失败:', error);
      throw error;
    }
  }

  /**
   * 初始化渲染器
   */
  private initializeRenderer(): void {
    const { antialias, alpha, precision, powerPreference } = this.config.renderer;

    this.renderer = new THREE.WebGLRenderer({
      antialias,
      alpha,
      precision: precision as WebGLPowerPreference,
      powerPreference: powerPreference as WebGLPowerPreference,
    });

    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    if (this.config.features.enableShadows) {
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    // 将渲染器canvas添加到DOM
    const appElement = document.getElementById('app');
    if (appElement) {
      appElement.appendChild(this.renderer.domElement);
    } else {
      document.body.appendChild(this.renderer.domElement);
    }

    console.log('✓ 渲染器已初始化');
  }

  /**
   * 初始化相机
   */
  private initializeCamera(): void {
    this.camera = new THREE.PerspectiveCamera(
      60, // 视野角度
      window.innerWidth / window.innerHeight, // 宽高比
      0.1, // 近平面
      1000 // 远平面
    );

    // 设置相机位置 - 俯视牌桌
    this.camera.position.set(0, 10, 15);
    this.camera.lookAt(0, 0, 0);

    console.log('✓ 相机已初始化');
  }

  /**
   * 初始化相机控制
   */
  private initializeControls(): void {
    if (!this.renderer || !this.camera) {
      console.warn('渲染器或相机未初始化，无法创建控制');
      return;
    }

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);

    // 配置轨道控制
    this.controls.enableDamping = true; // 启用阻尼效果，使相机移动更平滑
    this.controls.dampingFactor = 0.05;
    this.controls.screenSpacePanning = false; // 保持在轨道平面内平移
    this.controls.minDistance = 5; // 最小缩放距离
    this.controls.maxDistance = 12; // 最大缩放距离
    this.controls.maxPolarAngle = Math.PI / 2.2; // 最大俯仰角，限制在稍微超过水平面的位置
    this.controls.minPolarAngle = Math.PI / 6; // 最小俯仰角，避免从正上方看

    // 限制旋转速度
    this.controls.rotateSpeed = 0.8;
    this.controls.zoomSpeed = 0.8;
    this.controls.panSpeed = 0.8;

    // 设置目标点（牌桌中心）
    this.controls.target.set(0, 0, 0);
    this.controls.update();

    console.log('✓ 相机控制已初始化');
  }

  /**
   * 初始化场景
   */
  private initializeScene(): void {
    // 设置场景背景
    this.scene.background = new THREE.Color(0x0a0a14);

    // 添加雾效
    this.scene.fog = new THREE.Fog(0x0a0a14, 5, 30);

    console.log('✓ 场景已初始化');
  }

  /**
   * 初始化灯光
   */
  private initializeLights(): void {
    // 1. 环境光 - 提供基础照明，紫色调增强神秘感
    const ambientLight = new THREE.AmbientLight(0x4a3b8c, 0.5); // 降低强度，增强紫色调
    this.scene.add(ambientLight);

    // 2. 主方向光（模拟月光）- 从左上角照射，创造戏剧性阴影
    const directionalLight = new THREE.DirectionalLight(0x9d8bff, 1.5); // 增强强度
    directionalLight.position.set(-8, 15, 5); // 调整位置，创造更有趣的阴影角度
    directionalLight.castShadow = this.config.features.enableShadows;

    if (directionalLight.castShadow) {
      directionalLight.shadow.mapSize.width = 1024; // 降低分辨率以提升性能
      directionalLight.shadow.mapSize.height = 1024;
      directionalLight.shadow.camera.near = 0.1;
      directionalLight.shadow.camera.far = 100;
      directionalLight.shadow.camera.left = -30;
      directionalLight.shadow.camera.right = 30;
      directionalLight.shadow.camera.top = 30;
      directionalLight.shadow.camera.bottom = -30;
      directionalLight.shadow.bias = -0.001; // 减少阴影瑕疵
    }

    this.scene.add(directionalLight);

    // 3. 补光（从右下方）- 减少阴影对比度，使场景更柔和
    const fillLight = new THREE.DirectionalLight(0x6d5acf, 0.6);
    fillLight.position.set(5, -3, 3);
    this.scene.add(fillLight);

    // 4. 卡牌区域聚光灯 - 突出牌桌中心
    const spotlight = new THREE.SpotLight(0x8a7aff, 2, 30, Math.PI / 6, 0.5, 1);
    spotlight.position.set(0, 12, 0);
    spotlight.target.position.set(0, 0, 0);
    this.scene.add(spotlight);
    this.scene.add(spotlight.target);

    // 5. 氛围点光源 - 在卡牌周围创建神秘光晕
    const pointLight1 = new THREE.PointLight(0x7b68ee, 0.8, 15);
    pointLight1.position.set(6, 2, 6);
    this.scene.add(pointLight1);

    const pointLight2 = new THREE.PointLight(0x9370db, 0.6, 12);
    pointLight2.position.set(-6, 3, -6);
    this.scene.add(pointLight2);

    // 6. 边缘光 - 突出卡牌轮廓
    const rimLight = new THREE.DirectionalLight(0xaf8eff, 0.4);
    rimLight.position.set(0, 5, -10);
    this.scene.add(rimLight);

    console.log('✓ 灯光系统已初始化（环境光 + 方向光 + 补光 + 聚光灯 + 点光源 + 边缘光）');
  }

  /**
   * 初始化占卜桌
   */
  private initializeDivinationTable(): void {
    console.log('正在初始化占卜牌桌...');

    // 1. 桌子主体 - 使用更复杂的几何体，添加圆角效果暗示
    const tableGeometry = new THREE.BoxGeometry(12, 0.4, 8);
    const tableMaterial = new THREE.MeshStandardMaterial({
      color: 0x1a1029, // 深紫色
      roughness: 0.85,
      metalness: 0.15,
      emissive: 0x0a0a1a, // 微弱的自发光
      emissiveIntensity: 0.05,
    });

    const table = new THREE.Mesh(tableGeometry, tableMaterial);
    table.position.y = -0.2; // 调整位置
    table.receiveShadow = true;
    table.castShadow = true;
    this.scene.add(table);

    // 2. 桌子边缘装饰 - 使用多个细长立方体模拟雕花边缘
    const edgeHeight = 0.1;
    const edgeWidth = 0.15;

    // 前边缘
    const frontEdge = new THREE.Mesh(
      new THREE.BoxGeometry(12.3, edgeHeight, edgeWidth),
      new THREE.MeshStandardMaterial({
        color: 0x9d8bff,
        roughness: 0.3,
        metalness: 0.7,
        emissive: 0x4a3b8c,
        emissiveIntensity: 0.1,
      })
    );
    frontEdge.position.set(0, 0.05, 4.05);
    frontEdge.receiveShadow = true;
    frontEdge.castShadow = true;
    this.scene.add(frontEdge);

    // 后边缘
    const backEdge = new THREE.Mesh(
      new THREE.BoxGeometry(12.3, edgeHeight, edgeWidth),
      frontEdge.material
    );
    backEdge.position.set(0, 0.05, -4.05);
    this.scene.add(backEdge);

    // 左边缘
    const leftEdge = new THREE.Mesh(
      new THREE.BoxGeometry(edgeWidth, edgeHeight, 8.3),
      frontEdge.material
    );
    leftEdge.position.set(-6.05, 0.05, 0);
    this.scene.add(leftEdge);

    // 右边缘
    const rightEdge = new THREE.Mesh(
      new THREE.BoxGeometry(edgeWidth, edgeHeight, 8.3),
      frontEdge.material
    );
    rightEdge.position.set(6.05, 0.05, 0);
    this.scene.add(rightEdge);

    // 3. 桌布 - 使用圆形几何体，更符合占卜桌审美
    const clothGeometry = new THREE.CircleGeometry(5.5, 32);
    const clothMaterial = new THREE.MeshStandardMaterial({
      color: 0x2a1b3d,
      roughness: 0.95,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });

    const cloth = new THREE.Mesh(clothGeometry, clothMaterial);
    cloth.rotation.x = -Math.PI / 2;
    cloth.position.y = 0.02;
    cloth.receiveShadow = true;
    this.scene.add(cloth);

    // 4. 桌布装饰图案 - 简单几何图案暗示塔罗符号
    const patternGeometry = new THREE.RingGeometry(4.8, 5.2, 24);
    const patternMaterial = new THREE.MeshStandardMaterial({
      color: 0x9d8bff,
      roughness: 0.4,
      metalness: 0.6,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.3,
    });

    const pattern = new THREE.Mesh(patternGeometry, patternMaterial);
    pattern.rotation.x = -Math.PI / 2;
    pattern.position.y = 0.025;
    this.scene.add(pattern);

    // 5. 桌子腿（四个角落）
    const legGeometry = new THREE.CylinderGeometry(0.2, 0.3, 1.2, 8);
    const legMaterial = new THREE.MeshStandardMaterial({
      color: 0x1a1029,
      roughness: 0.7,
      metalness: 0.3,
    });

    const legPositions = [
      [-5.5, -0.8, 3.5],
      [5.5, -0.8, 3.5],
      [-5.5, -0.8, -3.5],
      [5.5, -0.8, -3.5],
    ];

    legPositions.forEach(([x, y, z]) => {
      const leg = new THREE.Mesh(legGeometry, legMaterial);
      leg.position.set(x, y, z);
      leg.castShadow = true;
      leg.receiveShadow = true;
      this.scene.add(leg);
    });

    // 6. 桌面中心装饰 - 占卜焦点点
    const centerMark = new THREE.Mesh(
      new THREE.CircleGeometry(0.3, 16),
      new THREE.MeshStandardMaterial({
        color: 0xffd700,
        roughness: 0.2,
        metalness: 0.8,
        emissive: 0xffaa00,
        emissiveIntensity: 0.2,
        side: THREE.DoubleSide,
      })
    );
    centerMark.rotation.x = -Math.PI / 2;
    centerMark.position.y = 0.03;
    this.scene.add(centerMark);

    console.log('✓ 占卜牌桌已初始化（包含主体、边缘装饰、桌布、图案、桌腿、中心标记）');
  }

  /**
   * 初始化卡牌（使用InstancedMesh实例化渲染优化性能）
   */
  private async initializeCards(): Promise<void> {
    console.log('正在初始化塔罗牌（使用InstancedMesh实例化渲染）...');

    // 卡牌尺寸定义（标准塔罗牌比例）
    const cardWidth = 0.7;
    const cardHeight = 0.002; // 厚度
    const cardDepth = 1.0;

    // 创建卡牌几何体（简化版本，适合InstancedMesh）
    const cardGeometry = new THREE.BoxGeometry(cardWidth, cardHeight, cardDepth);

    const backTexture = new THREE.TextureLoader().load('./card_image/card-back.png');
    // 创建卡牌背面材质（标准塔罗牌背图案占位符）- 共享
    const cardBackMaterial = new THREE.MeshStandardMaterial({
      map: backTexture,
      color: 0x9d8bff,
      roughness: 0.3,
      metalness: 0.7,
      emissive: 0x4a3b8c,
      emissiveIntensity: 0.1,
      name: 'card_back',
      side: THREE.BackSide,
    });

    // 为22张卡牌创建独立的正面材质
    const cardFrontMaterials: THREE.MeshStandardMaterial[] = [];
    for (let i = 0; i < 22; i++) {
      // 尝试加载每张卡牌独特的正面纹理
      // 假设纹理文件命名格式：card-front-0.png, card-front-1.png, ...
      // 暂时使用统一的纹理，后续可以替换为不同纹理
      const frontTexture = new THREE.TextureLoader().load('./card_image/card-front.png');
      const cardFrontMaterial = new THREE.MeshStandardMaterial({
        map: frontTexture,
        color: 0x2a1b3d,
        roughness: 0.4,
        metalness: 0.2,
        emissive: 0x1a1029,
        emissiveIntensity: 0.05,
        name: `card_front_${i}`,
        side: THREE.FrontSide,
      });
      cardFrontMaterials.push(cardFrontMaterial);
    }

    // 创建22个独立的卡牌Mesh（正面和背面）
    // 由于需要每张卡牌有不同的正面材质，不能使用InstancedMesh
    const instanceCount = 22;

    // 清空之前的网格数组
    this.frontMeshes = [];
    this.backMeshes = [];

    // 位置分布算法：圆形布局，带有轻微高度变化
    console.log(`开始创建卡牌Mesh，共${instanceCount}张`);
    for (let i = 0; i < instanceCount; i++) {
      console.log(`创建卡牌 ${i}/${instanceCount-1}`);
      // 计算角度和半径
      const angle = (i / instanceCount) * Math.PI * 2;
      const radius = 4.5; // 布局半径

      // 位置分布：圆形，带有轻微随机偏移
      const position = new THREE.Vector3();
      position.x = Math.cos(angle) * radius + (Math.random() - 0.5) * 0.3;
      position.z = Math.sin(angle) * radius + (Math.random() - 0.5) * 0.3;
      position.y = 0.5 + Math.sin(angle * 3) * 0.1 + (Math.random() - 0.5) * 0.05;

      // 旋转：面向中心，带有轻微随机旋转
      const lookAtCenter = new THREE.Vector3(0, position.y, 0);
      const direction = lookAtCenter.clone().sub(position).normalize();
      const quaternion = new THREE.Quaternion();
      quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), direction);

      // 添加轻微随机偏航旋转
      const randomYaw = (Math.random() - 0.5) * 0.3;
      quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), randomYaw));

      // 创建正面Mesh（使用独特的正面材质）
      const frontMesh = new THREE.Mesh(cardGeometry, cardFrontMaterials[i]);
      frontMesh.position.copy(position);
      frontMesh.quaternion.copy(quaternion);
      frontMesh.castShadow = true;
      frontMesh.receiveShadow = true;
      frontMesh.userData = { cardIndex: i, isFront: true };

      // 创建背面Mesh（共享背面材质）
      const backMesh = new THREE.Mesh(cardGeometry, cardBackMaterial);
      backMesh.position.copy(position);
      backMesh.quaternion.copy(quaternion);
      backMesh.castShadow = true;
      backMesh.receiveShadow = true;
      backMesh.userData = { cardIndex: i, isFront: false };

      // 初始状态：所有卡牌正面朝上，背面隐藏
      backMesh.visible = false;

      // 添加到场景
      this.scene.add(frontMesh);
      this.scene.add(backMesh);

      // 存储引用
      this.frontMeshes.push(frontMesh);
      this.backMeshes.push(backMesh);
      console.log(`卡牌 ${i} Mesh已创建并添加到数组`);

    // 存储引用以便后续访问
    const cardInstances = [];
    console.log(`开始创建卡牌实例数据，frontMeshes长度=${this.frontMeshes.length}, backMeshes长度=${this.backMeshes.length}`);
    for (let i = 0; i < instanceCount; i++) {
      // 从独立Mesh获取位置和旋转
      //const frontMesh = this.frontMeshes[i];
      //const backMesh = this.backMeshes[i];
      const frontMesh = this.frontMeshes[0];
      const backMesh = this.backMeshes[0];
      // 安全检查：确保Mesh已创建
      if (!frontMesh || !backMesh) {
        console.error(`卡牌Mesh未正确创建: i=${i}, frontMesh=${frontMesh}, backMesh=${backMesh}`);
        console.error(`frontMeshes长度: ${this.frontMeshes.length}, backMeshes长度: ${this.backMeshes.length}`);
        throw new Error(`卡牌Mesh未正确创建: i=${i}, frontMeshes长度=${this.frontMeshes.length}, backMeshes长度=${this.backMeshes.length}`);
      }

      cardInstances.push({
        cardId: i,
        cardName: `大阿卡那${i + 1}`,
        isReversed: false,
        isSelected: false,
        isFaceUp: true, // 初始正面朝上
        frontInstanceId: i,
        backInstanceId: i,
        frontMesh: frontMesh,
        backMesh: backMesh,
        position: frontMesh.position.clone(),
        quaternion: frontMesh.quaternion.clone(),

        // 动画状态
        isAnimating: false,
        animationType: 'none', // 'none' | 'flip' | 'hover' | 'select' | 'return' | 'select_return'
        animationStartTime: 0,
        animationDuration: 0,
        animationProgress: 0, // 0到1

        // 翻转动画状态
        flipStartRotation: new THREE.Quaternion(),
        flipTargetRotation: new THREE.Quaternion(),
        flipIsFaceUp: true, // 动画开始时的面朝状态

        // 视觉状态
        visualState: 'normal', // 'normal' | 'hovered' | 'selected'
        basePosition: frontMesh.position.clone(), // 原始位置（无偏移）
        currentYOffset: 0, // 当前Y轴偏移
        targetYOffset: 0, // 目标Y轴偏移
        baseScale: new THREE.Vector3(1, 1, 1), // 原始缩放
        currentScale: 1.0, // 当前缩放值
        targetScale: 1.0, // 目标缩放值
        colorModifier: new THREE.Color(0xffffff), // 颜色修饰（用于高亮）

        // 物理状态
        targetPosition: frontMesh.position.clone(), // 物理目标位置
        targetRotation: frontMesh.quaternion.clone(), // 物理目标旋转
        velocity: new THREE.Vector3(0, 0, 0), // 线速度
        angularVelocity: new THREE.Vector3(0, 0, 0), // 角速度（轴角表示）
        springConstant: 15.0, // 弹簧常数
        damping: 0.8, // 阻尼系数
        isPhysicsEnabled: true, // 是否启用物理模拟
        stackOffset: new THREE.Vector3(0, 0, 0), // 堆叠偏移（用于堆叠效果）
        stackRotation: new THREE.Quaternion(), // 堆叠旋转偏移

        // 牌阵状态
        isInSpread: false, // 是否在牌阵中
        spreadIndex: -1, // 牌阵中的位置索引（-1表示不在牌阵中）
        spreadType: 'none', // 牌阵类型：'none' | 'threeCardSpread'
        spreadTargetPosition: frontMesh.position.clone(), // 牌阵目标位置
        spreadTargetRotation: frontMesh.quaternion.clone(), // 牌阵目标旋转
        spreadStartPosition: frontMesh.position.clone(), // 移动动画起始位置
        spreadStartRotation: frontMesh.quaternion.clone(), // 移动动画起始旋转
      });

      // 初始化视觉状态属性（已经在创建对象时设置）
      const card = cardInstances[i];
      card.currentYOffset = 0;
      card.targetYOffset = 0;
      card.currentScale = 1.0;
      card.targetScale = 1.0;

      // 初始化物理状态属性
      card.velocity.set(0, 0, 0);
      card.angularVelocity.set(0, 0, 0);
      card.springConstant = 8.0; // 更柔和的弹簧效果
      card.damping = 0.6; // 更少的阻尼，更平滑的运动

      // 堆叠效果：轻微随机位置偏移和旋转，模拟自然堆叠
      const randomOffsetX = (Math.random() - 0.5) * 0.03;
      const randomOffsetY = (Math.random() - 0.5) * 0.01;
      const randomOffsetZ = (Math.random() - 0.5) * 0.03;
      card.stackOffset.set(randomOffsetX, randomOffsetY, randomOffsetZ);

      // 随机旋转：绕随机轴的微小旋转
      const randomAxis = new THREE.Vector3(
        Math.random() - 0.5,
        Math.random() - 0.5,
        Math.random() - 0.5
      ).normalize();
      const randomAngle = (Math.random() - 0.5) * 0.1; // 最大0.1弧度
      card.stackRotation.setFromAxisAngle(randomAxis, randomAngle);
    }

    // 将卡牌实例数据存储到场景用户数据中
    this.scene.userData.cardInstances = cardInstances;

    console.log(`✓ 独立卡牌Mesh渲染系统已初始化 (${instanceCount}张牌)`);
    console.log('  - 正面独立Mesh: 每张牌独立正面材质，支持不同纹理');
    console.log('  - 背面独立Mesh: 共享背面材质，支持翻转动画');
    console.log('  - 圆形位置分布算法: 均匀分布，带有自然随机偏移');
    console.log('  - 22个独立正面材质: 支持每张牌不同的正面图片');
  }}

  /**
   * Preload core resources
   * Load placeholder textures, basic models and other necessary resources
   */
  private async preloadResources(): Promise<void> {
    console.log('正在预加载核心资源...');

    // 暂时不添加实际资源路径，只初始化资源管理器
    // 在实际项目中，这里会添加核心资源如：
    // - 卡牌正面/背面纹理
    // - 占卜桌纹理
    // - 环境纹理
    // - 基本音效

    // 设置资源加载回调
    this.resourceManager.setProgressCallback((progress, total, current) => {
      console.log(`资源加载进度: ${current}/${total} (${(progress * 100).toFixed(1)}%)`);
    });

    this.resourceManager.setErrorCallback((error, resource) => {
      console.error(`资源加载错误: ${resource.path}`, error);
    });

    this.resourceManager.setCompleteCallback(() => {
      console.log('✓ 资源加载完成');
    });

    // 注意：这里没有添加实际资源，所以不会触发加载
    // 在实际项目中，会添加如下资源：
    // this.resourceManager.addResources([
    //   {
    //     type: ResourceType.TEXTURE,
    //     path: '/assets/textures/card-back.jpg',
    //     name: 'card_back_texture',
    //     options: {
    //       texture: {
    //         anisotropy: 4,
    //         flipY: false
    //       }
    //     }
    //   }
    // ]);

    console.log('✓ 资源管理器已配置（等待实际资源路径）');
  }

  /**
   * 初始化交互事件监听器
   */
  private initializeInteractionEvents(): void {
    console.log('正在初始化交互事件监听器...');

    const canvas = this.renderer.domElement;

    // 鼠标移动事件 - 悬停检测
    canvas.addEventListener('mousemove', (event) => {
      this.onPointerMove(event);
    });

    // 触摸移动事件 - 移动端悬停检测
    canvas.addEventListener('touchmove', (event) => {
      event.preventDefault(); // 防止页面滚动
      if (event.touches.length === 1) {
        this.onPointerMove(event.touches[0]);
      }
    }, { passive: false });

    // 鼠标点击事件 - 卡牌选择
    canvas.addEventListener('mousedown', (event) => {
      this.onPointerDown(event);
    });

    // 触摸开始事件 - 移动端卡牌选择
    canvas.addEventListener('touchstart', (event) => {
      event.preventDefault(); // 防止页面滚动
      if (event.touches.length === 1) {
        this.onPointerDown(event.touches[0]);
      }
    }, { passive: false });

    // 鼠标释放事件
    canvas.addEventListener('mouseup', (event) => {
      this.onPointerUp(event);
    });

    // 触摸结束事件
    canvas.addEventListener('touchend', (event) => {
      event.preventDefault();
      this.onPointerUp(event);
    }, { passive: false });

    // 鼠标离开canvas时清除悬停状态
    canvas.addEventListener('mouseleave', () => {
      this.onPointerLeave();
    });

    console.log('✓ 交互事件监听器已初始化');
  }

  /**
   * 处理指针移动事件
   */
  private onPointerMove(event: MouseEvent | Touch): void {
    if (!this.isInitialized || this.isPaused) {
      return;
    }

    // 计算归一化的设备坐标 (-1到+1)
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    // 使用射线投射检测悬停的卡牌
    this.checkCardHover();
  }

  /**
   * 处理指针按下事件
   */
  private onPointerDown(_event: MouseEvent | Touch): void {
    if (!this.isInitialized || this.isPaused) {
      return;
    }

    this.isPointerDown = true;
  }

  /**
   * 处理指针释放事件
   */
  private onPointerUp(_event: MouseEvent | TouchEvent): void {
    if (!this.isInitialized || this.isPaused || !this.isPointerDown) {
      return;
    }

    this.isPointerDown = false;

    // 检查是否点击了卡牌
    this.checkCardSelection();
  }

  /**
   * 处理指针离开canvas事件
   */
  private onPointerLeave(): void {
    if (!this.isInitialized || this.isPaused) {
      return;
    }

    this.clearCardHover();
  }

  /**
   * 检测卡牌悬停
   */
  private checkCardHover(): void {
    // 更新射线投射器
    this.raycaster.setFromCamera(this.mouse, this.camera);

    // 检测与所有正面卡牌Mesh的交集
    let closestIntersect: THREE.Intersection | null = null;
    let hoveredCardIndex: number | null = null;

    for (let i = 0; i < this.frontMeshes.length; i++) {
      const frontMesh = this.frontMeshes[i];
      const intersects = this.raycaster.intersectObject(frontMesh);

      if (intersects.length > 0) {
        const intersect = intersects[0];
        // 找到最近的交集（距离最小的）
        if (!closestIntersect || intersect.distance < closestIntersect.distance) {
          closestIntersect = intersect;
          hoveredCardIndex = i;
        }
      }
    }

    if (hoveredCardIndex !== null && closestIntersect) {
      this.setCardHover(hoveredCardIndex);
    } else {
      this.clearCardHover();
    }
  }

  /**
   * 设置卡牌悬停状态
   */
  private setCardHover(cardIndex: number): void {
    if (this.hoveredCardIndex === cardIndex) {
      return; // 已经是悬停状态
    }

    // 清除之前的悬停状态
    if (this.hoveredCardIndex !== null) {
      this.clearCardHover();
    }

    // 设置新的悬停状态
    this.hoveredCardIndex = cardIndex;
    console.log(`卡牌 ${cardIndex} 悬停`);

    // 添加悬停视觉效果
    this.setCardVisualState(cardIndex, 'hovered');

    // 触发悬停事件回调
    if (this.onCardHoverCallback) {
      const cardInstances = this.scene.userData.cardInstances as any[];
      if (cardInstances && cardIndex >= 0 && cardIndex < cardInstances.length) {
        const card = cardInstances[cardIndex];
        const position = new THREE.Vector3(
          card.position.x,
          card.position.y + card.currentYOffset, // 包含悬停偏移
          card.position.z
        );
        this.onCardHoverCallback(cardIndex, position);
      }
    }
  }

  /**
   * 清除卡牌悬停状态
   */
  private clearCardHover(): void {
    if (this.hoveredCardIndex === null) {
      return;
    }

    const cardIndex = this.hoveredCardIndex;
    this.hoveredCardIndex = null;

    console.log(`卡牌 ${cardIndex} 离开悬停`);

    // 移除悬停视觉效果，但如果卡牌被选中则保持选中状态
    if (!this.selectedCardIndices.includes(cardIndex)) {
      this.setCardVisualState(cardIndex, 'normal');
    }
  }

  /**
   * 检测卡牌选择
   */
  private checkCardSelection(): void {
    // 如果当前有悬停的卡牌，则选择它
    if (this.hoveredCardIndex !== null) {
      this.selectCard(this.hoveredCardIndex);
    }
  }

  /**
   * 选择卡牌（支持多选）
   */
  private selectCard(cardIndex: number): void {
    const cardInstances = this.scene.userData.cardInstances as any[];
    if (!cardInstances || cardIndex < 0 || cardIndex >= cardInstances.length) {
      return;
    }

    // 检查卡牌是否已经在牌阵中
    const card = cardInstances[cardIndex];
    if (card.isInSpread) {
      console.log(`卡牌 ${cardIndex} 已在牌阵中，不能重复选择`);
      return;
    }

    // 切换选择状态：如果已经选中则取消选中，否则添加到选中列表
    const index = this.selectedCardIndices.indexOf(cardIndex);
    if (index !== -1) {
      // 已选中，取消选中
      this.deselectCard(cardIndex);
      return;
    }

    // 限制最多选择3张牌用于牌阵
    if (this.selectedCardIndices.length >= 3) {
      console.log('已达到最大选择数量（3张）');
      return;
    }

    // 添加到选中列表
    this.selectedCardIndices.push(cardIndex);
    console.log(`选中卡牌 ${cardIndex} (已选择 ${this.selectedCardIndices.length}/3 张)`);

    // 添加选择视觉效果
    this.setCardVisualState(cardIndex, 'selected');

    // 触发选择事件回调
    if (this.onCardSelectCallback) {
      const position = new THREE.Vector3(
        card.position.x,
        card.position.y + card.currentYOffset, // 包含悬停偏移
        card.position.z
      );
      this.onCardSelectCallback(cardIndex, position);
    }

    // 触发翻牌动画
    this.flipCard(cardIndex);

    // 检查是否已选择3张牌，如果是则移动到牌阵
    if (this.selectedCardIndices.length === 3) {
      console.log('已选择3张牌，正在创建牌阵...');
      setTimeout(() => {
        this.moveCardsToSpread(this.selectedCardIndices.slice());
      }, 500); // 等待翻牌动画完成后移动
    }
  }

  /**
   * 设置卡牌视觉状态
   * @param cardIndex 卡牌索引
   * @param state 视觉状态: 'normal' | 'hovered' | 'selected'
   */
  private setCardVisualState(cardIndex: number, state: 'normal' | 'hovered' | 'selected'): void {
    const cardInstances = this.scene.userData.cardInstances as any[];
    if (!cardInstances || cardIndex < 0 || cardIndex >= cardInstances.length) {
      return;
    }

    const card = cardInstances[cardIndex];

    // 根据视觉状态获取配置
    let config;
    let animationType;
    switch (state) {
      case 'hovered':
        config = this.visualConfig.hover;
        animationType = 'hover';
        card.colorModifier.set(0xffccff); // 浅紫色高亮
        break;
      case 'selected':
        config = this.visualConfig.select;
        animationType = 'select';
        card.colorModifier.set(0xff99ff); // 更亮的紫色高亮
        break;
      case 'normal':
        config = this.visualConfig.normal;
        animationType = 'return';
        card.colorModifier.set(0xffffff); // 白色（无高亮）
        break;
    }

    // 更新目标状态
    card.visualState = state;
    card.targetYOffset = config.yOffset;
    card.targetScale = config.scale;

    // 更新物理目标位置：基础位置 + Y轴偏移
    const targetPosition = new THREE.Vector3();
    targetPosition.copy(card.basePosition);
    targetPosition.y += config.yOffset;
    card.targetPosition.copy(targetPosition);

    // 如果状态变化，启动动画
    if (!card.isAnimating || (card.animationType !== 'hover' && card.animationType !== 'select' && card.animationType !== 'return' && card.animationType !== 'select_return')) {
      card.isAnimating = true;
      card.animationType = animationType;
      card.animationStartTime = performance.now();
      card.animationDuration = config.animationDuration;
      card.animationProgress = 0;
    }

    console.log(`卡牌 ${cardIndex} 视觉状态设置为: ${state}`);
  }

  /**
   * 取消选择卡牌
   */
  private deselectCard(cardIndex: number): void {
    const index = this.selectedCardIndices.indexOf(cardIndex);
    if (index === -1) {
      return; // 未选中
    }

    // 从选中列表中移除
    this.selectedCardIndices.splice(index, 1);
    console.log(`取消选中卡牌 ${cardIndex} (剩余 ${this.selectedCardIndices.length} 张)`);

    // 将卡牌视觉状态设置为正常
    this.setCardVisualState(cardIndex, 'normal');

    // 取消翻牌动画（如果需要的话）
    // 这里可以添加逻辑来取消进行中的翻牌动画
  }

  /**
   * 翻牌动画
   */
  private flipCard(cardIndex: number): void {
    console.log(`开始翻牌动画: 卡牌 ${cardIndex}`);

    // 获取卡牌实例
    const cardInstances = this.scene.userData.cardInstances as any[];
    if (!cardInstances || cardIndex < 0 || cardIndex >= cardInstances.length) {
      console.error(`无效的卡牌索引: ${cardIndex}`);
      return;
    }

    const card = cardInstances[cardIndex];

    // 如果已经在动画中，忽略
    if (card.isAnimating) {
      return;
    }

    // 设置动画参数
    card.isAnimating = true;
    card.animationType = 'flip';
    card.animationStartTime = performance.now();
    card.animationDuration = 1000; // 1秒
    card.animationProgress = 0;

    // 保存当前旋转作为起始旋转
    card.flipStartRotation.copy(card.quaternion);

    // 计算目标旋转：绕局部Y轴旋转180度
    // 注意：卡牌面向中心，Y轴是向上的全局轴
    // 绕Y轴旋转180度
    const yAxis = new THREE.Vector3(0, 1, 0);
    const halfTurn = new THREE.Quaternion().setFromAxisAngle(yAxis, Math.PI);

    // 应用旋转到当前旋转
    card.flipTargetRotation.copy(card.flipStartRotation).multiply(halfTurn);

    // 记录当前面朝状态
    card.flipIsFaceUp = card.isFaceUp;

    console.log(`卡牌 ${cardIndex} 开始翻转动画，从 ${card.isFaceUp ? '正面' : '背面'} 翻到 ${!card.isFaceUp ? '正面' : '背面'}`);

    // 触发翻转事件回调
    if (this.onCardFlipCallback) {
      const position = new THREE.Vector3(
        card.position.x,
        card.position.y + card.currentYOffset,
        card.position.z
      );
      this.onCardFlipCallback(cardIndex, position);
    }
  }

  /**
   * 将选中的卡牌移动到三牌牌阵位置
   * @param selectedCards 选中的卡牌索引数组（最多3张）
   */
  moveCardsToSpread(selectedCards: number[]): void {
    if (selectedCards.length === 0 || selectedCards.length > 3) {
      console.warn(`牌阵需要1-3张卡牌，当前选择: ${selectedCards.length}张`);
      return;
    }

    console.log(`正在将${selectedCards.length}张卡牌移动到三牌牌阵位置...`);

    const cardInstances = this.scene.userData.cardInstances as any[];
    if (!cardInstances) {
      console.error('卡牌实例数据未初始化');
      return;
    }

    // 清空选中列表（牌阵形成后）
    this.selectedCardIndices = [];

    // 重置所有卡牌的牌阵状态
    for (const card of cardInstances) {
      if (card.isInSpread) {
        this.removeCardFromSpread(card.cardId);
      }
    }

    // 收集牌阵位置用于事件回调
    const spreadPositions: THREE.Vector3[] = [];

    // 将选中的卡牌移动到牌阵位置
    selectedCards.forEach((cardIndex, index) => {
      if (cardIndex < 0 || cardIndex >= cardInstances.length) {
        console.error(`无效的卡牌索引: ${cardIndex}`);
        return;
      }

      const card = cardInstances[cardIndex];
      const spreadConfig = this.spreadConfig.threeCardSpread;

      if (index < spreadConfig.positions.length) {
        // 设置牌阵状态
        card.isInSpread = true;
        card.spreadIndex = index;
        card.spreadType = 'threeCardSpread';

        // 设置牌阵目标位置和旋转
        card.spreadTargetPosition.copy(spreadConfig.positions[index]);
        card.spreadTargetRotation.copy(spreadConfig.rotations[index]);

        // 更新物理系统的目标位置和旋转
        card.targetPosition.copy(spreadConfig.positions[index]);
        card.targetRotation.copy(spreadConfig.rotations[index]);

        // 调整物理参数以获得更稳定的牌阵位置
        card.springConstant = 12.0; // 更强的弹簧，更快到达位置
        card.damping = 1.2; // 更高的阻尼，更稳定的停止

        // 保存当前位置和旋转作为动画起始点
        card.spreadStartPosition.copy(card.position);
        card.spreadStartRotation.copy(card.quaternion);

        // 不再使用线性动画，改为启用物理模拟
        // 物理系统会自动平滑移动到目标位置
        console.log(`卡牌 ${cardIndex} 物理目标设置为牌阵位置 ${index + 1}`);

        console.log(`卡牌 ${cardIndex} 将移动到牌阵位置 ${index + 1}: (${spreadConfig.positions[index].x.toFixed(2)}, ${spreadConfig.positions[index].y.toFixed(2)}, ${spreadConfig.positions[index].z.toFixed(2)})`);
      }
    });
  }

  /**
   * 从牌阵中移除卡牌
   */
  private removeCardFromSpread(cardIndex: number): void {
    const cardInstances = this.scene.userData.cardInstances as any[];
    if (!cardInstances || cardIndex < 0 || cardIndex >= cardInstances.length) {
      return;
    }

    const card = cardInstances[cardIndex];

    // 重置牌阵状态
    card.isInSpread = false;
    card.spreadIndex = -1;
    card.spreadType = 'none';

    // 设置目标位置为原始位置
    card.spreadTargetPosition.copy(card.basePosition);

    // 计算面向中心的旋转
    const lookAtCenter = new THREE.Vector3(0, card.basePosition.y, 0);
    const direction = lookAtCenter.clone().sub(card.basePosition).normalize();
    const targetRotation = new THREE.Quaternion();
    targetRotation.setFromUnitVectors(new THREE.Vector3(0, 0, 1), direction);
    card.spreadTargetRotation.copy(targetRotation);

    // 更新物理系统的目标位置和旋转
    card.targetPosition.copy(card.basePosition);
    card.targetRotation.copy(targetRotation);

    // 恢复原始物理参数
    card.springConstant = 8.0;
    card.damping = 0.6;

    // 保存当前位置和旋转作为动画起始点
    card.spreadStartPosition.copy(card.position);
    card.spreadStartRotation.copy(card.quaternion);

    // 不再使用线性动画，改为启用物理模拟
    console.log(`卡牌 ${cardIndex} 物理目标重置为原始位置`);

    console.log(`卡牌 ${cardIndex} 从牌阵中移除，将返回原始位置`);
  }

  /**
   * 更新场景
   */
  update(_deltaTime: number): void {
    if (!this.isInitialized || this.isPaused) {
      return;
    }

    // 更新相机控制（启用阻尼效果时需要）
    if (this.controls) {
      this.controls.update();
    }

    // 更新卡牌动画
    this.updateCardAnimations();

    // 更新卡牌物理模拟（传递时间增量）
    this.updateCardPhysics(_deltaTime * 0.001); // 将毫秒转换为秒

    // 更新角色动画
    if (this.characterAnimator) {
      this.characterAnimator.update(_deltaTime * 0.001); // 转换为秒
    }

    // 更新场景中的其他动画效果
    // 这里可以添加卡牌浮动动画、粒子效果等
  }

  /**
   * 更新卡牌动画
   */
  private updateCardAnimations(): void {
    const cardInstances = this.scene.userData.cardInstances as any[];
    if (!cardInstances) {
      return;
    }

    const currentTime = performance.now();

    for (const card of cardInstances) {
      if (!card.isAnimating) {
        continue;
      }

      // 计算动画进度
      const elapsed = currentTime - card.animationStartTime;
      let progress = Math.min(elapsed / card.animationDuration, 1.0);

      // 应用缓动函数 (easeOutCubic)
      progress = this.easeOutCubic(progress);

      card.animationProgress = progress;

      // 根据动画类型处理
      if (card.animationType === 'flip') {
        this.updateFlipAnimation(card, progress);
      } else if (card.animationType === 'hover' || card.animationType === 'select' || card.animationType === 'return' || card.animationType === 'select_return') {
        this.updateVisualStateAnimation(card, progress);
      }

      // 检查动画是否完成
      if (progress >= 1.0) {
        this.completeAnimation(card);
      }
    }
  }

  /**
   * easeOutCubic 缓动函数
   * @param t 进度 (0-1)
   * @returns 缓动后的进度
   */
  private easeOutCubic(t: number): number {
    return 1 - Math.pow(1 - t, 3);
  }

  /**
   * 更新卡牌物理模拟
   * @param deltaTime 时间增量（秒）
   */
  private updateCardPhysics(deltaTime: number): void {
    const cardInstances = this.scene.userData.cardInstances as any[];
    if (!cardInstances) {
      return;
    }

    // 确保deltaTime在合理范围内（防止超大时间步长）
    const dt = Math.min(deltaTime, 0.1);

    for (const card of cardInstances) {
      if (!card.isPhysicsEnabled) {
        continue;
      }

      // 确保card.quaternion是有效的THREE.Quaternion对象
      if (!(card.quaternion instanceof THREE.Quaternion)) {
        // 从组件创建有效的四元数
        card.quaternion = new THREE.Quaternion(
          card.quaternion?.x || 0,
          card.quaternion?.y || 0,
          card.quaternion?.z || 0,
          card.quaternion?.w !== undefined ? card.quaternion.w : 1
        );
      }

      // 1. 计算目标位置（包括堆叠偏移）
      const targetPositionWithOffset = new THREE.Vector3();
      targetPositionWithOffset.copy(card.targetPosition);
      targetPositionWithOffset.add(card.stackOffset);

      // 2. 计算目标旋转（包括堆叠旋转）
      const targetRotationWithOffset = new THREE.Quaternion();
      targetRotationWithOffset.copy(card.targetRotation);
      targetRotationWithOffset.multiply(card.stackRotation);

      // 3. 弹簧阻尼系统：位置更新
      const positionDiff = new THREE.Vector3();
      positionDiff.subVectors(targetPositionWithOffset, card.position);

      // 弹簧力：F = k * x
      const springForce = new THREE.Vector3();
      springForce.copy(positionDiff).multiplyScalar(card.springConstant);

      // 阻尼力：F = -d * v
      const dampingForce = new THREE.Vector3();
      dampingForce.copy(card.velocity).multiplyScalar(-card.damping);

      // 合力：F_total = springForce + dampingForce
      const totalForce = new THREE.Vector3();
      totalForce.addVectors(springForce, dampingForce);

      // 更新速度：v = v + a * dt (假设质量=1，所以a = F)
      card.velocity.addScaledVector(totalForce, dt);

      // 添加轻微的重力效果（向下的小力），使卡牌有轻微的下沉感
      // 但只在卡牌未悬停/选中时应用，否则会抵消上浮效果
      if (card.visualState === 'normal') {
        const gravityForce = new THREE.Vector3(0, -0.5, 0); // 轻微向下的力
        card.velocity.addScaledVector(gravityForce, dt);
      }

      // 限制最大速度，防止物理不稳定
      const maxSpeed = 5.0;
      if (card.velocity.lengthSq() > maxSpeed * maxSpeed) {
        card.velocity.normalize().multiplyScalar(maxSpeed);
      }

      // 更新位置：x = x + v * dt
      card.position.addScaledVector(card.velocity, dt);

      // 4. 弹簧阻尼系统：旋转更新（使用角速度）
      // 计算旋转差异（四元数差异）
      const rotationDiff = new THREE.Quaternion();
      rotationDiff.copy(targetRotationWithOffset);

      // 创建当前旋转的四元数
      const currentQuat = new THREE.Quaternion(
        card.quaternion?.x || 0,
        card.quaternion?.y || 0,
        card.quaternion?.z || 0,
        card.quaternion?.w !== undefined ? card.quaternion.w : 1
      );

      // 对于单位四元数，逆就是共轭
      const inverseQuat = currentQuat.clone().conjugate();
      rotationDiff.multiply(inverseQuat);

      // 将四元数差异转换为轴角表示
      const axis = new THREE.Vector3();
      const angle = 2 * Math.acos(Math.min(Math.max(rotationDiff.w, -1), 1));
      if (angle > 0.0001) {
        const s = Math.sqrt(1 - rotationDiff.w * rotationDiff.w);
        axis.set(rotationDiff.x / s, rotationDiff.y / s, rotationDiff.z / s);
      } else {
        axis.set(0, 1, 0); // 默认轴
      }

      // 弹簧扭矩：τ = k * θ
      const springTorque = axis.clone().multiplyScalar(angle * card.springConstant * 0.5);

      // 阻尼扭矩：τ = -d * ω
      const dampingTorque = card.angularVelocity.clone().multiplyScalar(-card.damping * 0.5);

      // 总扭矩
      const totalTorque = new THREE.Vector3();
      totalTorque.addVectors(springTorque, dampingTorque);

      // 更新角速度
      card.angularVelocity.addScaledVector(totalTorque, dt);

      // 限制最大角速度，防止旋转过快
      const maxAngularSpeed = 2.0; // 弧度/秒
      if (card.angularVelocity.lengthSq() > maxAngularSpeed * maxAngularSpeed) {
        card.angularVelocity.normalize().multiplyScalar(maxAngularSpeed);
      }

      // 将角速度转换为旋转增量（四元数）
      const angularSpeed = card.angularVelocity.length();
      if (angularSpeed > 0.0001) {
        const rotationAxis = card.angularVelocity.clone().normalize();
        const rotationAngle = angularSpeed * dt;
        const rotationDelta = new THREE.Quaternion();
        rotationDelta.setFromAxisAngle(rotationAxis, rotationAngle);

        // 应用旋转增量
        card.quaternion.multiply(rotationDelta);
        card.quaternion.normalize();
      }

      // 5. 更新InstancedMesh矩阵（应用物理更新后的位置和旋转）
      this.updateCardInstanceMatrix(card);
    }
  }

  /**
   * 更新翻转动画
   */
  private updateFlipAnimation(card: any, progress: number): void {
    // 使用四元数插值
    // 使用clone和slerp进行插值
    const interpolatedQuaternion = new THREE.Quaternion();
    interpolatedQuaternion.copy(card.flipStartRotation).slerp(card.flipTargetRotation, progress);
    card.quaternion.copy(interpolatedQuaternion);

    // 在90度（进度0.5）时切换卡牌面朝状态和可见性
    if (progress >= 0.5 && card.animationProgress < 0.5) {
      card.isFaceUp = !card.flipIsFaceUp;
      console.log(`卡牌 ${card.cardId} 翻转至 ${card.isFaceUp ? '正面' : '背面'}`);

      // 切换正面和背面Mesh的可见性
      if (card.frontMesh && card.backMesh) {
        card.frontMesh.visible = card.isFaceUp;
        card.backMesh.visible = !card.isFaceUp;
      }
    }

    // 更新实例矩阵
    this.updateCardInstanceMatrix(card);
  }

  /**
   * 更新视觉状态动画（悬停、选择、返回动画）
   */
  private updateVisualStateAnimation(card: any, progress: number): void {
    // 插值计算当前Y轴偏移和缩放
    card.currentYOffset = card.currentYOffset + (card.targetYOffset - card.currentYOffset) * progress;
    card.currentScale = card.currentScale + (card.targetScale - card.currentScale) * progress;

    // 更新实例矩阵
    this.updateCardInstanceMatrix(card);
  }

  /**
   * 更新卡牌实例矩阵（考虑视觉状态）
   */
  private updateCardInstanceMatrix(card: any): void {
    // 确保card.quaternion是有效的THREE.Quaternion对象
    if (!(card.quaternion instanceof THREE.Quaternion)) {
      // 从组件创建有效的四元数
      card.quaternion = new THREE.Quaternion(
        card.quaternion?.x || 0,
        card.quaternion?.y || 0,
        card.quaternion?.z || 0,
        card.quaternion?.w !== undefined ? card.quaternion.w : 1
      );
    }

    // 使用物理计算的位置和旋转，添加视觉Y轴偏移（悬停/选择效果）
    const positionWithOffset = new THREE.Vector3();
    positionWithOffset.copy(card.position);
    positionWithOffset.y += card.currentYOffset;

    // 直接更新正面和背面Mesh的位置、旋转和缩放
    if (card.frontMesh && card.frontMesh instanceof THREE.Mesh) {
      card.frontMesh.position.copy(positionWithOffset);
      card.frontMesh.quaternion.copy(card.quaternion);
      card.frontMesh.scale.set(card.currentScale, card.currentScale, card.currentScale);
    }

    if (card.backMesh && card.backMesh instanceof THREE.Mesh) {
      card.backMesh.position.copy(positionWithOffset);
      card.backMesh.quaternion.copy(card.quaternion);
      card.backMesh.scale.set(card.currentScale, card.currentScale, card.currentScale);
    }

    // TODO: 应用颜色修饰到材质（需要在材质中添加颜色修饰支持）
  }

  /**
   * 完成动画
   */
  private completeAnimation(card: any): void {
    const completedAnimationType = card.animationType;

    card.isAnimating = false;
    card.animationType = 'none';
    card.animationProgress = 1.0;

    // 确保最终状态正确
    if (completedAnimationType === 'flip') {
      card.quaternion.copy(card.flipTargetRotation);
      card.isFaceUp = !card.flipIsFaceUp; // 确保面朝状态已切换
      // 设置正确的可见性
      if (card.frontMesh && card.backMesh) {
        card.frontMesh.visible = card.isFaceUp;
        card.backMesh.visible = !card.isFaceUp;
      }
    } else if (completedAnimationType === 'hover' || completedAnimationType === 'select' ||
               completedAnimationType === 'return' || completedAnimationType === 'select_return') {
      // 确保视觉状态值完全匹配目标值
      card.currentYOffset = card.targetYOffset;
      card.currentScale = card.targetScale;
    }

    // 更新实例矩阵
    this.updateCardInstanceMatrix(card);

    console.log(`卡牌 ${card.cardId} 动画完成 (类型: ${completedAnimationType})`);
  }

  /**
   * 渲染场景
   */
  render(): void {
    if (!this.isInitialized || this.isPaused) {
      return;
    }

    this.renderer.render(this.scene, this.camera);
  }

  /**
   * 处理窗口大小变化
   */
  onResize(): void {
    if (!this.isInitialized) {
      return;
    }

    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  /**
   * 暂停场景更新和渲染
   */
  pause(): void {
    this.isPaused = true;
  }

  /**
   * 恢复场景更新和渲染
   */
  resume(): void {
    this.isPaused = false;
  }

  /**
   * 异步加载角色模型
   */
  private async loadCharacterModel(): Promise<void> {
    try {
      console.log('正在加载黑天鹅角色模型...');

      // 模型路径 - 需要根据实际文件位置调整
      const modelPath = '/static/model/黑天鹅.glb';

      // 加载完整GLTF对象（包含动画数据）
      const gltf = await this.resourceManager.loadSingle({
        type: ResourceType.GLTF_MODEL,
        path: modelPath,
        name: 'black-swan-character',
        options: {
          model: {
            returnFullGLTF: true
          }
        }
      });

      const model = gltf.scene;

      // 调整模型位置和朝向
      // 牌桌后方，坐在椅子高度，侧对牌桌
      model.position.set(0, 0.5, -4); // 降低高度，稍微靠近牌桌
      model.scale.set(0.4, 0.4, 0.4); // 减小缩放比例，解决模型过大问题
      console.log(`角色模型位置: x=${model.position.x.toFixed(2)}, y=${model.position.y.toFixed(2)}, z=${model.position.z.toFixed(2)}`);
      console.log(`角色模型旋转: y=${model.rotation.y.toFixed(2)} (${(model.rotation.y * 180 / Math.PI).toFixed(1)}度)`);
      console.log(`角色模型缩放: x=${model.scale.x.toFixed(2)}, y=${model.scale.y.toFixed(2)}, z=${model.scale.z.toFixed(2)}`);

      // 调整旋转：侧对牌桌（150度），不完全背对用户
      model.rotation.y = Math.PI * 150 / 180; // 150度旋转，稍微侧对牌桌

      // 添加阴影
      model.traverse((child: THREE.Object3D) => {
        if (child instanceof THREE.Mesh) {
          child.castShadow = true;
          child.receiveShadow = true;
        }
      });

      this.scene.add(model);

      // 计算模型边界框，输出尺寸信息
      const bbox = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      bbox.getSize(size);
      const center = new THREE.Vector3();
      bbox.getCenter(center);
      console.log(`模型边界框尺寸: 宽=${size.x.toFixed(2)}, 高=${size.y.toFixed(2)}, 深=${size.z.toFixed(2)}`);
      console.log(`模型边界框中心: x=${center.x.toFixed(2)}, y=${center.y.toFixed(2)}, z=${center.z.toFixed(2)}`);

      // 初始化动画控制器
      this.characterAnimator = new CharacterAnimator(model, gltf.animations || []);

      // 如果没有预定义动画，设置手动姿势
      if (!this.characterAnimator.hasPredefinedAnimations()) {
        console.log('模型没有预定义动画，将设置撑头姿势');
        this.characterAnimator.setPose('head_rest');
        console.log('撑头姿势已设置，等待动画更新');
      }

      console.log('✓ 黑天鹅角色模型加载完成');
    } catch (error) {
      console.error('黑天鹅角色模型加载失败:', error);
      // 创建占位符模型
      this.createCharacterPlaceholder();
    }
  }

  /**
   * 创建角色占位符模型
   */
  private createCharacterPlaceholder(): void {
    console.log('创建角色占位符模型...');

    // 创建简单模型作为占位符
    const geometry = new THREE.ConeGeometry(0.5, 1.5, 8);
    const material = new THREE.MeshStandardMaterial({
      color: 0x9d8bff,
      emissive: 0x413b6b,
      emissiveIntensity: 0.3
    });

    const placeholder = new THREE.Mesh(geometry, material);
    placeholder.position.set(0, 1.5, -5);
    placeholder.castShadow = true;
    placeholder.receiveShadow = true;

    this.scene.add(placeholder);

    // 即使有占位符也创建动画控制器（用于浮动效果）
    this.characterAnimator = new CharacterAnimator(placeholder, []);

    console.log('角色占位符已创建');
  }

  /**
   * 销毁场景，释放资源
   */
  destroy(): void {
    // 清理Three.js对象
    this.scene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose();

        if (Array.isArray(object.material)) {
          object.material.forEach(material => material.dispose());
        } else {
          object.material.dispose();
        }
      }
    });

    // 销毁角色动画控制器
    if (this.characterAnimator) {
      this.characterAnimator.destroy();
      this.characterAnimator = null;
    }

    this.renderer.dispose();
    this.isInitialized = false;

    console.log('场景管理器已销毁');
  }

  /**
   * 设置卡牌悬停事件回调
   */
  setOnCardHoverCallback(callback: (cardIndex: number, position: THREE.Vector3) => void): void {
    this.onCardHoverCallback = callback;
  }

  /**
   * 设置卡牌选择事件回调
   */
  setOnCardSelectCallback(callback: (cardIndex: number, position: THREE.Vector3) => void): void {
    this.onCardSelectCallback = callback;
  }

  /**
   * 设置卡牌翻转事件回调
   */
  setOnCardFlipCallback(callback: (cardIndex: number, position: THREE.Vector3) => void): void {
    this.onCardFlipCallback = callback;
  }

  /**
   * 设置牌阵形成事件回调
   */
  setOnSpreadFormedCallback(callback: (positions: THREE.Vector3[]) => void): void {
    this.onSpreadFormedCallback = callback;
  }

  /**
   * 获取Three.js场景对象
   */
  getScene(): THREE.Scene {
    return this.scene;
  }

  /**
   * 获取Three.js相机对象
   */
  getCamera(): THREE.PerspectiveCamera {
    return this.camera;
  }

  /**
   * 获取Three.js渲染器对象
   */
  getRenderer(): THREE.WebGLRenderer {
    return this.renderer;
  }
}