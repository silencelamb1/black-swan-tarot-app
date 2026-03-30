import * as THREE from 'three';

/**
 * 边缘发光特效材质
 * 为卡牌添加可自定义颜色的边缘发光效果
 */
export class OutlineEffectMaterial extends THREE.ShaderMaterial {
  constructor(options?: {
    baseColor?: THREE.Color;
    outlineColor?: THREE.Color;
    outlineThickness?: number;
    outlineGlow?: number;
    pulseSpeed?: number;
  }) {
    const {
      baseColor = new THREE.Color(0x2a1b3d),
      outlineColor = new THREE.Color(0x9d8bff),
      outlineThickness = 0.05,
      outlineGlow = 1.0,
      pulseSpeed = 0.0, // 0表示不脉动
    } = options || {};

    const vertexShader = `
      varying vec3 vNormal;
      varying vec3 vPosition;
      varying vec3 vViewPosition;

      void main() {
        vNormal = normalize(normalMatrix * normal);
        vPosition = position;

        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewPosition = -mvPosition.xyz;

        gl_Position = projectionMatrix * mvPosition;
      }
    `;

    const fragmentShader = `
      uniform vec3 uBaseColor;
      uniform vec3 uOutlineColor;
      uniform float uOutlineThickness;
      uniform float uOutlineGlow;
      uniform float uPulseSpeed;
      uniform float uTime;
      uniform float uOutlineIntensity;
      uniform float uEdgeThreshold;

      varying vec3 vNormal;
      varying vec3 vViewPosition;

      // 计算菲涅尔效应（边缘发光基础）
      float fresnelEffect(vec3 viewDir, vec3 normal, float power) {
        return pow(1.0 - max(dot(viewDir, normal), 0.0), power);
      }

      // 平滑阶梯函数
      float smoothstepEdge(float edge0, float edge1, float x) {
        float t = clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0);
        return t * t * (3.0 - 2.0 * t);
      }

      void main() {
        // 归一化法线和视线方向
        vec3 normal = normalize(vNormal);
        vec3 viewDir = normalize(vViewPosition);

        // 计算基础菲涅尔效果
        float fresnel = fresnelEffect(viewDir, normal, 3.0);

        // 调整边缘检测阈值
        float edgeFactor = smoothstepEdge(uEdgeThreshold, 1.0, fresnel);

        // 计算脉动效果
        float pulseFactor = 1.0;
        if (uPulseSpeed > 0.0) {
          pulseFactor = 0.7 + 0.3 * sin(uTime * uPulseSpeed);
        }

        // 计算最终边缘强度
        float outlineStrength = edgeFactor * uOutlineIntensity * pulseFactor;

        // 计算边缘颜色
        vec3 outlineColor = uOutlineColor * uOutlineGlow;

        // 混合基础颜色和边缘颜色
        vec3 finalColor = mix(uBaseColor, outlineColor, outlineStrength);

        // 添加法线光照
        vec3 lightDir = normalize(vec3(1.0, 1.0, 1.0));
        float diffuse = max(dot(normal, lightDir), 0.2);
        finalColor *= diffuse;

        gl_FragColor = vec4(finalColor, 1.0);
      }
    `;

    super({
      uniforms: {
        uBaseColor: { value: baseColor },
        uOutlineColor: { value: outlineColor },
        uOutlineThickness: { value: outlineThickness },
        uOutlineGlow: { value: outlineGlow },
        uPulseSpeed: { value: pulseSpeed },
        uTime: { value: 0 },
        uOutlineIntensity: { value: 0 },
        uEdgeThreshold: { value: 0.7 },
      },
      vertexShader,
      fragmentShader,
      transparent: false,
      side: THREE.DoubleSide,
    });
  }

  /**
   * 设置边缘发光强度
   */
  setOutlineIntensity(intensity: number): void {
    this.uniforms.uOutlineIntensity.value = intensity;
  }

  /**
   * 设置边缘颜色
   */
  setOutlineColor(color: THREE.Color): void {
    this.uniforms.uOutlineColor.value = color;
  }

  /**
   * 设置脉动速度（0表示不脉动）
   */
  setPulseSpeed(speed: number): void {
    this.uniforms.uPulseSpeed.value = speed;
  }

  /**
   * 更新时间
   */
  updateTime(time: number): void {
    this.uniforms.uTime.value = time;
  }

  /**
   * 启用边缘发光
   */
  enable(): void {
    this.setOutlineIntensity(1.0);
  }

  /**
   * 禁用边缘发光
   */
  disable(): void {
    this.setOutlineIntensity(0);
  }
}

/**
 * 边缘发光特效管理器
 * 管理卡牌的边缘发光效果
 */
export class OutlineEffectManager {
  private scene: THREE.Scene;
  private outlineMaterials: Map<number, OutlineEffectMaterial> = new Map();
  private clock: THREE.Clock;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.clock = new THREE.Clock();
  }

  /**
   * 为卡牌添加边缘发光材质
   */
  addOutlineToCard(cardIndex: number, mesh: THREE.Mesh, options?: {
    outlineColor?: THREE.Color;
    pulseSpeed?: number;
    glow?: number;
  }): void {
    const {
      outlineColor = new THREE.Color(0x9d8bff),
      pulseSpeed = 0.0,
      glow = 1.0,
    } = options || {};

    const outlineMaterial = new OutlineEffectMaterial({
      baseColor: new THREE.Color(0x2a1b3d),
      outlineColor,
      outlineThickness: 0.05,
      outlineGlow: glow,
      pulseSpeed,
    });

    mesh.material = outlineMaterial;
    this.outlineMaterials.set(cardIndex, outlineMaterial);
  }

  /**
   * 启用卡牌的边缘发光
   */
  enableOutline(cardIndex: number, pulse: boolean = false): void {
    const material = this.outlineMaterials.get(cardIndex);
    if (!material) {
      console.warn(`卡牌 ${cardIndex} 没有边缘发光材质`);
      return;
    }

    material.enable();
    if (pulse) {
      material.setPulseSpeed(2.0);
    }

    console.log(`启用卡牌 ${cardIndex} 的边缘发光效果`);
  }

  /**
   * 禁用卡牌的边缘发光
   */
  disableOutline(cardIndex: number): void {
    const material = this.outlineMaterials.get(cardIndex);
    if (!material) {
      console.warn(`卡牌 ${cardIndex} 没有边缘发光材质`);
      return;
    }

    material.disable();
    material.setPulseSpeed(0.0);

    console.log(`禁用卡牌 ${cardIndex} 的边缘发光效果`);
  }

  /**
   * 设置卡牌边缘发光颜色
   */
  setOutlineColor(cardIndex: number, color: THREE.Color): void {
    const material = this.outlineMaterials.get(cardIndex);
    if (!material) {
      console.warn(`卡牌 ${cardIndex} 没有边缘发光材质`);
      return;
    }

    material.setOutlineColor(color);
  }

  /**
   * 触发脉动边缘发光
   */
  pulseOutline(cardIndex: number, duration: number = 2.0): void {
    const material = this.outlineMaterials.get(cardIndex);
    if (!material) {
      console.warn(`卡牌 ${cardIndex} 没有边缘发光材质`);
      return;
    }

    material.enable();
    material.setPulseSpeed(3.0);

    console.log(`触发卡牌 ${cardIndex} 的脉动边缘发光效果`);

    // 定时关闭脉动
    setTimeout(() => {
      if (this.outlineMaterials.has(cardIndex)) {
        material.setPulseSpeed(0.0);
      }
    }, duration * 1000);
  }

  /**
   * 更新所有边缘发光效果
   */
  update(): void {
    const currentTime = this.clock.getElapsedTime();

    for (const material of this.outlineMaterials.values()) {
      material.updateTime(currentTime);
    }
  }

  /**
   * 移除卡牌的边缘发光效果
   */
  removeOutlineFromCard(cardIndex: number): void {
    const material = this.outlineMaterials.get(cardIndex);
    if (material) {
      material.dispose();
    }
    this.outlineMaterials.delete(cardIndex);
  }

  /**
   * 清理所有边缘发光效果
   */
  dispose(): void {
    for (const material of this.outlineMaterials.values()) {
      material.dispose();
    }
    this.outlineMaterials.clear();
  }
}