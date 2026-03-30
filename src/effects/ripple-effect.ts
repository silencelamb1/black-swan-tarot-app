import * as THREE from 'three';

/**
 * 波纹特效Shader材质
 * 在卡牌表面产生径向波纹扩散效果
 */
export class RippleEffectMaterial extends THREE.ShaderMaterial {
  constructor(options?: {
    baseColor?: THREE.Color;
    rippleColor?: THREE.Color;
    rippleSpeed?: number;
    rippleWidth?: number;
    rippleAttenuation?: number;
  }) {
    const {
      baseColor = new THREE.Color(0x2a1b3d),
      rippleColor = new THREE.Color(0x9d8bff),
      rippleSpeed = 2.0,
      rippleWidth = 0.1,
      rippleAttenuation = 2.0,
    } = options || {};

    const vertexShader = `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vPosition;

      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vPosition = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `;

    const fragmentShader = `
      uniform vec3 uBaseColor;
      uniform vec3 uRippleColor;
      uniform float uTime;
      uniform float uRippleSpeed;
      uniform float uRippleWidth;
      uniform float uRippleAttenuation;
      uniform vec3 uRippleCenter;
      uniform float uRippleRadius;
      uniform float uRippleIntensity;

      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vPosition;

      // 平滑阶梯函数
      float smoothstepEdge(float edge0, float edge1, float x) {
        float t = clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0);
        return t * t * (3.0 - 2.0 * t);
      }

      void main() {
        // 计算到波纹中心的距离
        vec3 toCenter = vPosition - uRippleCenter;
        float distanceToCenter = length(toCenter);

        // 计算波纹进度（基于时间）
        float rippleProgress = fract(uTime * uRippleSpeed);
        float rippleDistance = rippleProgress * uRippleRadius;

        // 计算波纹强度
        float rippleStrength = 0.0;

        if (uRippleIntensity > 0.0 && uRippleRadius > 0.0) {
          // 计算波纹带位置
          float innerEdge = rippleDistance - uRippleWidth * 0.5;
          float outerEdge = rippleDistance + uRippleWidth * 0.5;

          // 计算波纹强度（基于距离衰减）
          float distanceFactor = smoothstepEdge(innerEdge, outerEdge, distanceToCenter);
          float attenuation = pow(1.0 - rippleProgress, uRippleAttenuation);
          rippleStrength = distanceFactor * attenuation * uRippleIntensity;
        }

        // 计算基础颜色
        vec3 color = uBaseColor;

        // 添加法线光照
        vec3 lightDir = normalize(vec3(1.0, 1.0, 1.0));
        float diffuse = max(dot(vNormal, lightDir), 0.2);
        color *= diffuse;

        // 混合波纹颜色
        color = mix(color, uRippleColor, rippleStrength);

        // 添加边缘发光（基于波纹强度）
        float edgeGlow = rippleStrength * 0.5;
        color += uRippleColor * edgeGlow;

        gl_FragColor = vec4(color, 1.0);
      }
    `;

    super({
      uniforms: {
        uBaseColor: { value: baseColor },
        uRippleColor: { value: rippleColor },
        uTime: { value: 0 },
        uRippleSpeed: { value: rippleSpeed },
        uRippleWidth: { value: rippleWidth },
        uRippleAttenuation: { value: rippleAttenuation },
        uRippleCenter: { value: new THREE.Vector3(0, 0, 0) },
        uRippleRadius: { value: 0 },
        uRippleIntensity: { value: 0 },
      },
      vertexShader,
      fragmentShader,
      transparent: false,
      side: THREE.DoubleSide,
    });
  }

  /**
   * 更新波纹参数
   */
  updateRipple(center: THREE.Vector3, radius: number, intensity: number, time: number): void {
    this.uniforms.uRippleCenter.value.copy(center);
    this.uniforms.uRippleRadius.value = radius;
    this.uniforms.uRippleIntensity.value = intensity;
    this.uniforms.uTime.value = time;
  }

  /**
   * 重置波纹效果
   */
  resetRipple(): void {
    this.uniforms.uRippleIntensity.value = 0;
    this.uniforms.uRippleRadius.value = 0;
  }

  /**
   * 更新时间
   */
  updateTime(time: number): void {
    this.uniforms.uTime.value = time;
  }
}

/**
 * 波纹特效管理器
 * 管理多个卡牌上的波纹效果
 */
export class RippleEffectManager {
  private scene: THREE.Scene;
  private rippleMaterials: Map<number, RippleEffectMaterial> = new Map();
  private activeRipples: Map<number, {
    startTime: number;
    duration: number;
    center: THREE.Vector3;
    maxRadius: number;
    intensity: number;
  }> = new Map();

  private clock: THREE.Clock;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.clock = new THREE.Clock();
  }

  /**
   * 为卡牌添加波纹材质
   */
  addRippleToCard(cardIndex: number, mesh: THREE.Mesh): void {
    const rippleMaterial = new RippleEffectMaterial({
      baseColor: new THREE.Color(0x2a1b3d),
      rippleColor: new THREE.Color(0x9d8bff),
      rippleSpeed: 1.5,
      rippleWidth: 0.15,
      rippleAttenuation: 1.5,
    });

    mesh.material = rippleMaterial;
    this.rippleMaterials.set(cardIndex, rippleMaterial);
  }

  /**
   * 触发波纹效果
   */
  triggerRipple(cardIndex: number, center: THREE.Vector3, options?: {
    duration?: number;
    maxRadius?: number;
    intensity?: number;
  }): void {
    const {
      duration = 2.0,
      maxRadius = 3.0,
      intensity = 1.0,
    } = options || {};

    const rippleMaterial = this.rippleMaterials.get(cardIndex);
    if (!rippleMaterial) {
      console.warn(`卡牌 ${cardIndex} 没有波纹材质`);
      return;
    }

    this.activeRipples.set(cardIndex, {
      startTime: this.clock.getElapsedTime(),
      duration,
      center: center.clone(),
      maxRadius,
      intensity,
    });

    console.log(`触发卡牌 ${cardIndex} 的波纹效果`);
  }

  /**
   * 更新所有活跃的波纹效果
   */
  update(): void {
    const currentTime = this.clock.getElapsedTime();

    // 更新所有活跃波纹
    for (const [cardIndex, ripple] of this.activeRipples.entries()) {
      const rippleMaterial = this.rippleMaterials.get(cardIndex);
      if (!rippleMaterial) {
        this.activeRipples.delete(cardIndex);
        continue;
      }

      const elapsed = currentTime - ripple.startTime;
      const progress = Math.min(elapsed / ripple.duration, 1.0);

      if (progress >= 1.0) {
        // 波纹结束
        rippleMaterial.resetRipple();
        this.activeRipples.delete(cardIndex);
        continue;
      }

      // 计算当前波纹半径
      const radius = ripple.maxRadius * progress;

      // 计算当前波纹强度（带衰减）
      const intensity = ripple.intensity * (1.0 - progress);

      // 更新材质
      rippleMaterial.updateRipple(ripple.center, radius, intensity, elapsed);
    }

    // 更新所有材质的时间
    for (const material of this.rippleMaterials.values()) {
      material.updateTime(currentTime);
    }
  }

  /**
   * 移除卡牌的波纹效果
   */
  removeRippleFromCard(cardIndex: number): void {
    this.rippleMaterials.delete(cardIndex);
    this.activeRipples.delete(cardIndex);
  }

  /**
   * 清理所有波纹效果
   */
  dispose(): void {
    for (const material of this.rippleMaterials.values()) {
      material.dispose();
    }
    this.rippleMaterials.clear();
    this.activeRipples.clear();
  }
}