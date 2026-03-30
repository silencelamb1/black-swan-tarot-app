# 黑天鹅塔罗占卜应用

> 《崩坏：星穹铁道》主题沉浸式3D塔罗牌占卜体验

<div align="center">

![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)
![License](https://img.shields.io/badge/license-MIT-green.svg)
![Three.js](https://img.shields.io/badge/Three.js-0.169.0-lightgrey.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-5.5+-blue.svg)

</div>

## 项目简介

这是一个为《崩坏：星穹铁道》玩家和神秘学爱好者打造的Web应用，通过黑天鹅（Memokeeper）的角色扮演，结合3D交互、AI对话和语音合成，创造独特的命运解读体验。

### 核心特性

- **沉浸式3D占卜**：高质量卡牌渲染、流畅翻牌动画、逼真选择特效
- **角色一致AI互动**：符合崩铁原作设定的黑天鹅对话风格
- **无缝语音引导**：预录音频与实时TTS自然衔接
- **命途世界观融合**：将命途、星神概念有机融入占卜解读
- **个性化记录系统**：占卜历史本地存储、记忆碎片收集
- **跨平台兼容**：桌面和移动端一致体验

## 技术栈

| 类别 | 技术选型 |
|------|---------|
| 3D渲染 | Three.js 0.169.0 |
| 开发语言 | TypeScript 5.5+ |
| 构建工具 | Vite 6.0 |
| 状态管理 | 自定义分层状态机 |
| 本地存储 | IndexedDB |
| AI服务 | 硅基流动API (DeepSeek V3) |
| 音频系统 | Web Audio API + TTS |

## 快速开始

### 环境要求

- Node.js 18+
- npm 9+

### 安装依赖

```bash
npm install
```

### 开发模式

```bash
npm run dev
```

访问 http://localhost:5173 查看应用

### 构建生产版本

```bash
npm run build
```

### 预览构建结果

```bash
npm run preview
```

### 代码检查

```bash
# 类型检查
npm run type-check

# ESLint检查
npm run lint

# 代码格式化
npm run format
```

## 项目结构

```
black-swan-tarot/
├── src/
│   ├── core/                  # 核心模块
│   │   ├── app.ts            # 应用入口
│   │   ├── scene-manager.ts  # 3D场景管理
│   │   ├── state-manager.ts  # 状态管理
│   │   ├── ui-manager.ts     # UI管理
│   │   └── config-manager.ts # 配置管理
│   ├── models/                # 数据模型
│   │   ├── tarot-cards.ts    # 塔罗牌定义
│   │   ├── deck-manager.ts   # 牌组管理
│   │   ├── fate-paths.ts     # 命途定义
│   │   └── aeons.ts          # 星神定义
│   ├── services/              # 服务层
│   │   ├── chat-service.ts           # AI对话服务
│   │   ├── divination-interpretation-service.ts # 占卜解读服务
│   │   ├── tts-service.ts            # 语音合成服务
│   │   ├── storage-service.ts        # 本地存储服务
│   │   └── silicon-flow-api.ts       # 硅基流动API封装
│   ├── effects/               # 特效系统
│   │   ├── effect-manager.ts
│   │   ├── particle-system.ts
│   │   ├── ripple-effect.ts
│   │   └── post-processing.ts
│   ├── types/                 # TypeScript类型定义
│   │   └── index.ts
│   ├── styles/                # 样式文件
│   │   └── main.css
│   └── main.ts               # 入口文件
├── static/                    # 静态资源
│   ├── doc/                  # 文档
│   └── (音频/视频资源已忽略)
├── openspec/                  # 项目规格文档
├── scripts/                   # 工具脚本
├── index.html
├── vite.config.ts
├── tsconfig.json
├── package.json
└── readme.md
```

## 应用状态流程

```
IDLE (初始) → GREETING (欢迎) → SELECTING (选牌)
    → DIVINING (解读中) → CONVERSING (自由对话)
```

## 配置说明

### 环境变量

复制 `.env.example` 为 `.env` 并配置：

```env
# 硅基流动API配置
SILICONFLOW_API_KEY=your_api_key_here
SILICONFLOW_API_URL=https://api.siliconflow.cn

# TTS配置
TTS_VOICE_ID=black_swan_voice
```

### 构建配置

- `vite.config.ts` - Vite构建配置
- `tsconfig.json` - TypeScript配置
- `.eslintrc.json` - ESLint规则
- `.prettierrc.json` - Prettier格式化规则

## 功能模块

### 1. 3D塔罗牌系统
- 22张大阿卡那牌3D模型
- 流畅的选牌、翻牌动画
- 波纹、发光等视觉特效

### 2. AI占卜解读
- 基于DeepSeek V3的智能解读
- 黑天鹅人设一致性保证
- 流式响应提升体验

### 3. 语音系统
- 预录引导音频
- 实时TTS合成
- 自定义黑天鹅音色

### 4. 记忆碎片系统
- 占卜记录本地存储
- 记忆碎片收集与展示
- 命途分析与推荐

### 5. 命途系统
- 七大命途映射
- 个性化命途推荐
- 星神概念融合

## 开发指南

### 添加新的塔罗牌

1. 在 `src/models/tarot-cards.ts` 中添加牌定义
2. 准备3D模型文件 (glTF格式)
3. 更新牌组配置

### 自定义AI提示词

编辑 `src/services/prompt-service.ts` 中的提示词模板。

### 添加新特效

在 `src/effects/` 目录下创建新的特效类并继承基础特效接口。

## 性能优化

- **资源按需加载** - 卡牌模型分批次加载
- **LOD系统** - 多级细节层次适配
- **帧率自适应** - 动态调整渲染质量
- **API缓存** - 减少重复请求

## 浏览器兼容性

- Chrome 90+ (推荐)
- Edge 90+
- Firefox 88+
- Safari 14+

## 许可证

MIT License

## 免责声明

本项目为粉丝创作，与《崩坏：星穹铁道》官方无关。所有角色、世界观等知识产权归米哈游所有。

## 贡献

欢迎提交 Issue 和 Pull Request！

## 致谢

- 米哈游 - 《崩坏：星穹铁道》
- Three.js 社区
- 硅基流动 API

---

<div align="center">

**以记忆为舟，渡命运之河**

</div>
