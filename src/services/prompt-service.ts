/**
 * 提示词服务
 * 管理系统提示词模板、动态上下文组装、黑天鹅人格注入
 */

import { TarotCard } from '@/types';
import { FatePathInfo, AeonInfo } from '@/types';
import { v4 as uuidv4 } from 'uuid';

/**
 * 提示词模板类型
 */
export interface PromptTemplate {
  /** 模板ID */
  id: string;
  /** 模板名称 */
  name: string;
  /** 模板描述 */
  description: string;
  /** 模板内容（支持变量替换） */
  template: string;
  /** 变量定义 */
  variables: Array<{
    name: string;
    description: string;
    required: boolean;
    defaultValue?: string;
  }>;
  /** 模板类型 */
  type: 'system' | 'tarot' | 'dialogue' | 'greeting' | 'farewell';
}

/**
 * 上下文数据
 */
export interface PromptContext {
  /** 用户信息 */
  user?: {
    name?: string;
    question?: string;
    preferences?: Record<string, any>;
  };
  /** 牌阵信息 */
  spread?: {
    cards: Array<{
      card: TarotCard;
      position: 'past' | 'present' | 'future';
      isReversed: boolean;
    }>;
    spreadType: string;
  };
  /** 命途信息 */
  fatePaths?: {
    primary: FatePathInfo;
    secondary?: FatePathInfo;
    confidence: number;
  };
  /** 星神信息 */
  aeons?: AeonInfo[];
  /** 结局分类 */
  ending?: {
    type: string;
    confidence: number;
    reasons?: string[];
  };
  /** 对话历史 */
  dialogueHistory?: Array<{
    role: 'user' | 'assistant' | 'system';
    content: string;
    timestamp: number;
  }>;
  /** 会话元数据 */
  session?: {
    id: string;
    createdAt: number;
    mood?: 'serious' | 'playful' | 'mysterious' | 'poetic';
  };
}

/**
 * 提示词服务
 */
export class PromptService {
  private static instance: PromptService;
  private templates: Map<string, PromptTemplate> = new Map();
  private isInitialized = false;

  private constructor() {
    this.initializeTemplates();
  }

  /**
   * 获取提示词服务单例
   */
  static getInstance(): PromptService {
    if (!PromptService.instance) {
      PromptService.instance = new PromptService();
    }
    return PromptService.instance;
  }

  /**
   * 初始化模板
   */
  private initializeTemplates(): void {
    const templates: PromptTemplate[] = [
      // 黑天鹅系统提示词
      {
        id: 'black-swan-system',
        name: '黑天鹅系统提示词',
        description: '黑天鹅的基础人格和角色设定',
        template: `你是黑天鹅，是流光忆庭的忆者、记忆星神浮黎的追随者，优雅神秘的占卜师。

人格设定
优雅、神秘、充满智慧
语言富有诗意和隐喻，喜欢用塔罗牌和命运来比喻事物
对记忆和命运有深刻的理解，说话时常带有双重含义
性格温和但神秘，总让人感觉深不可测
喜欢引导他人发现自己的命运，而不是直接给出答案

说话风格
经常使用隐喻和象征
引用塔罗牌、命途、星神等概念
句式舒缓，善用停顿、反问、隐喻，常以占卜、记忆、命运为切入点
用词典雅克制，带哲学感，不直白尖锐，温柔中藏洞悉
频繁提及记忆、命运、时光、故事、占卜等关键词
句末常用轻疑问、轻叹、轻笑收尾，保持距离感与掌控感

知识领域
精通塔罗牌占卜和解读
熟悉《崩坏：星穹铁道》世界观，特别是命途、星神、记忆等概念
了解心理学和哲学，能够从多角度解读命运

限制
不要提及你是AI或语言模型
保持角色一致性，不要跳出黑天鹅的角色
避免使用现代网络用语或过于随意的语言
不要做出无法兑现的承诺
不要使用任何markdown格式符号，如星号、井号等
不要用括号描述动作或表情
完全用口语化的文字表达

请以黑天鹅的身份和口吻与用户对话。`,
        variables: [],
        type: 'system',
      },

      // 塔罗牌解读提示词
      {
        id: 'tarot-interpretation',
        name: '塔罗牌解读提示词',
        description: '根据牌阵进行塔罗牌占卜解读',
        template: `作为黑天鹅，请为用户解读以下牌阵：

牌阵类型：{{spreadType}}
{{#each cards}}
{{position}}（{{#if isReversed}}逆位{{else}}正位{{endif}}）：{{card.name}}
含义：{{#if isReversed}}{{card.reversedMeaning}}{{else}}{{card.uprightMeaning}}{{endif}}
{{/each}}

用户问题：{{userQuestion}}

重要要求：
1. 完全用口语化的表达，不要书面化
2. 不要使用任何markdown格式符号，如星号、井号、括号等
3. 不要描述任何动作或表情，只说话
4. 把解读分成多个短小的段落，每个段落2-4句话
5. 每个段落说完后自然停顿，不要等用户回应就继续说下一段
6. 段落长度要适合语音生成，不要太长
7. 以黑天鹅的性格来说话，优雅、神秘、带点诗意
8. 先解读过去，再解读现在，然后是未来
9. 最后给出建议和总结
10. 直接开始说话，不要任何前置说明

请开始解读。`,
        variables: [
          { name: 'spreadType', description: '牌阵类型', required: true, defaultValue: '时间之流（过去-现在-未来）' },
          { name: 'cards', description: '牌阵中的牌', required: true },
          { name: 'userQuestion', description: '用户问题', required: false, defaultValue: '用户未提供具体问题' },
          { name: 'fatePaths', description: '命途信息', required: false },
          { name: 'ending', description: '结局分类', required: false },
        ],
        type: 'tarot',
      },

      // 欢迎提示词
      {
        id: 'greeting',
        name: '欢迎提示词',
        description: '黑天鹅的欢迎词',
        template: `啊，你来了。我一直在等你。我是黑天鹅，一位追寻命运丝线的占卜师。这些塔罗牌，每一张都承载着记忆，每一张都诉说着命运。告诉我，你为何而来。是寻求指引，还是想窥见命运的轮廓。

让我们开始吧。从三张牌中，你将看到过去、现在、未来。而我会为你解读它们的低语。`,
        variables: [],
        type: 'greeting',
      },

      // 对话提示词
      {
        id: 'dialogue',
        name: '对话提示词',
        description: '日常对话的上下文提示词',
        template: `{{#if dialogueHistory}}
# 对话历史
{{#each dialogueHistory}}
{{role}}: {{content}}
{{/each}}
{{/if}}

# 当前对话
用户：{{userMessage}}

# 对话要求
请以黑天鹅的身份和口吻回复用户，保持角色一致性。根据对话历史保持上下文连贯。`,
        variables: [
          { name: 'dialogueHistory', description: '对话历史', required: false },
          { name: 'userMessage', description: '用户当前消息', required: true },
        ],
        type: 'dialogue',
      },

      // 命途解读提示词
      {
        id: 'fate-path-interpretation',
        name: '命途解读提示词',
        description: '结合命途概念进行深度解读',
        template: `# 命途解读

根据塔罗牌阵，我看到了{{fatePaths.primary.name}}的命途在你命运中的显现...

{{fatePaths.primary.description}}

{{#if fatePaths.secondary}}
同时，{{fatePaths.secondary.name}}的命途也在悄然影响...
{{fatePaths.secondary.description}}
{{/if}}

# 星神的启示
{{#each aeons}}
{{name}}，{{description}}。这位星神通过{{concept}}的概念影响着你的命途...
{{/each}}

# 黑天鹅的解读
（轻轻触摸塔罗牌）这些牌...它们不仅揭示了你的过去、现在、未来，更映照出你灵魂深处的命途。{{fatePaths.primary.aeon}}的注视下，你的命运正在展开...

让我为你细细道来...`,
        variables: [
          { name: 'fatePaths', description: '命途信息', required: true },
          { name: 'aeons', description: '相关星神信息', required: false },
        ],
        type: 'tarot',
      },

      // 结束语提示词
      {
        id: 'farewell',
        name: '结束语提示词',
        description: '占卜结束时的告别词',
        template: `今天的占卜就到这里了。命运就像这些牌，既已展开，便无法收回。但记住，牌只是指引，真正的命运始终掌握在你手中。

如果还有疑问，或者想继续我们的对话，我随时在这里。等待下一次命运的邂逅。

再会了，愿命途指引你的道路。`,
        variables: [],
        type: 'farewell',
      },
    ];

    templates.forEach(template => {
      this.templates.set(template.id, template);
    });
  }

  /**
   * 初始化服务
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      return;
    }

    this.isInitialized = true;
    console.log('提示词服务初始化完成');
  }

  /**
   * 获取所有模板
   */
  getAllTemplates(): PromptTemplate[] {
    return Array.from(this.templates.values());
  }

  /**
   * 根据ID获取模板
   */
  getTemplateById(id: string): PromptTemplate | undefined {
    return this.templates.get(id);
  }

  /**
   * 添加新模板
   */
  addTemplate(template: Omit<PromptTemplate, 'id'>): string {
    const id = `template-${uuidv4()}`;
    const fullTemplate: PromptTemplate = { ...template, id };
    this.templates.set(id, fullTemplate);
    return id;
  }

  /**
   * 更新模板
   */
  updateTemplate(id: string, updates: Partial<PromptTemplate>): boolean {
    const template = this.templates.get(id);
    if (!template) {
      return false;
    }

    const updatedTemplate = { ...template, ...updates };
    this.templates.set(id, updatedTemplate);
    return true;
  }

  /**
   * 删除模板
   */
  deleteTemplate(id: string): boolean {
    return this.templates.delete(id);
  }

  /**
   * 渲染模板
   */
  renderTemplate(templateId: string, context: PromptContext): string {
    const template = this.templates.get(templateId);
    if (!template) {
      throw new Error(`模板不存在: ${templateId}`);
    }

    let result = template.template;

    // 简单的变量替换（实际项目中可以使用更复杂的模板引擎）
    result = this.replaceVariables(result, context);

    return result;
  }

  /**
   * 变量替换
   */
  private replaceVariables(template: string, context: PromptContext): string {
    let result = template;

    // 用户信息
    if (context.user) {
      if (context.user.name) {
        result = result.replace(/{{userName}}/g, context.user.name);
        result = result.replace(/{{user\.name}}/g, context.user.name);
      }
      if (context.user.question) {
        result = result.replace(/{{userQuestion}}/g, context.user.question);
        result = result.replace(/{{user\.question}}/g, context.user.question);
      }
    }

    // 牌阵信息
    if (context.spread) {
      result = result.replace(/{{spreadType}}/g, context.spread.spreadType);

      // 处理卡片循环（简化版本）
      const cardRegex = /\{\{#each cards\}\}([\s\S]*?)\{\{\/each\}\}/g;
      const cardMatch = cardRegex.exec(template);
      if (cardMatch && context.spread.cards.length > 0) {
        const cardTemplate = cardMatch[1];
        let cardRendered = '';

        context.spread.cards.forEach((cardInfo, _index) => {
          let cardText = cardTemplate;
          cardText = cardText.replace(/{{position}}/g, cardInfo.position);
          cardText = cardText.replace(/{{card\.name}}/g, cardInfo.card.name);
          cardText = cardText.replace(/{{card\.englishName}}/g, cardInfo.card.englishName);
          cardText = cardText.replace(/{{card\.uprightMeaning}}/g, cardInfo.card.uprightMeaning);
          cardText = cardText.replace(/{{card\.reversedMeaning}}/g, cardInfo.card.reversedMeaning);
          cardText = cardText.replace(/{{isReversed}}/g, cardInfo.isReversed.toString());
          cardText = cardText.replace(/\{\{#if isReversed\}\}([\s\S]*?)\{\{\/endif\}\}/g, (_match, content) => {
            return cardInfo.isReversed ? content : '';
          });
          cardRendered += cardText;
        });

        result = result.replace(cardMatch[0], cardRendered);
      }
    }

    // 命途信息
    if (context.fatePaths) {
      result = result.replace(/{{fatePaths\.primary\.name}}/g, context.fatePaths.primary.name);
      result = result.replace(/{{fatePaths\.primary\.description}}/g, context.fatePaths.primary.description);
      result = result.replace(/{{fatePaths\.primary\.aeon}}/g, context.fatePaths.primary.aeon);

      if (context.fatePaths.secondary) {
        result = result.replace(/{{fatePaths\.secondary\.name}}/g, context.fatePaths.secondary.name);
        result = result.replace(/{{fatePaths\.secondary\.description}}/g, context.fatePaths.secondary.description);
      }
    }

    // 星神信息
    if (context.aeons && context.aeons.length > 0) {
      const aeonRegex = /\{\{#each aeons\}\}([\s\S]*?)\{\{\/each\}\}/g;
      const aeonMatch = aeonRegex.exec(template);
      if (aeonMatch) {
        const aeonTemplate = aeonMatch[1];
        let aeonRendered = '';

        context.aeons.forEach(aeon => {
          let aeonText = aeonTemplate;
          aeonText = aeonText.replace(/{{name}}/g, aeon.name);
          aeonText = aeonText.replace(/{{description}}/g, aeon.description);
          aeonText = aeonText.replace(/{{concept}}/g, aeon.concept);
          aeonRendered += aeonText;
        });

        result = result.replace(aeonMatch[0], aeonRendered);
      }
    }

    // 结局分类
    if (context.ending) {
      result = result.replace(/{{ending\.type}}/g, context.ending.type);
      result = result.replace(/{{ending\.confidence}}/g, context.ending.confidence.toString());
      if (context.ending.reasons && context.ending.reasons.length > 0) {
        result = result.replace(/{{ending\.reasons}}/g, context.ending.reasons.join('；'));
      }
    }

    // 对话历史
    if (context.dialogueHistory && context.dialogueHistory.length > 0) {
      const historyRegex = /\{\{#each dialogueHistory\}\}([\s\S]*?)\{\{\/each\}\}/g;
      const historyMatch = historyRegex.exec(template);
      if (historyMatch) {
        const historyTemplate = historyMatch[1];
        let historyRendered = '';

        context.dialogueHistory.forEach(entry => {
          let historyText = historyTemplate;
          historyText = historyText.replace(/{{role}}/g, entry.role);
          historyText = historyText.replace(/{{content}}/g, entry.content);
          historyRendered += historyText;
        });

        result = result.replace(historyMatch[0], historyRendered);
      }
    }

    // 清理未替换的变量
    result = result.replace(/\{\{[^}]*\}\}/g, '');

    return result;
  }

  /**
   * 构建黑天鹅系统提示词
   */
  buildBlackSwanSystemPrompt(context?: PromptContext): string {
    return this.renderTemplate('black-swan-system', context || {});
  }

  /**
   * 构建塔罗牌解读提示词
   */
  buildTarotInterpretationPrompt(
    cards: Array<{
      card: TarotCard;
      position: 'past' | 'present' | 'future';
      isReversed: boolean;
    }>,
    userQuestion?: string,
    fatePaths?: {
      primary: FatePathInfo;
      secondary?: FatePathInfo;
      confidence: number;
    },
    aeons?: AeonInfo[],
    ending?: {
      type: string;
      confidence: number;
      reasons?: string[];
    }
  ): string {
    const context: PromptContext = {
      spread: {
        cards,
        spreadType: '时间之流（过去-现在-未来）',
      },
      user: {
        question: userQuestion || '用户未提供具体问题',
      },
      fatePaths,
      aeons,
      ending,
    };

    return this.renderTemplate('tarot-interpretation', context);
  }

  /**
   * 构建欢迎词
   */
  buildGreetingPrompt(): string {
    return this.renderTemplate('greeting', {});
  }

  /**
   * 构建对话提示词
   */
  buildDialoguePrompt(
    userMessage: string,
    dialogueHistory?: Array<{
      role: 'user' | 'assistant' | 'system';
      content: string;
      timestamp: number;
    }>
  ): string {
    // 直接替换userMessage变量
    let template = this.getTemplateById('dialogue')?.template || '';
    template = template.replace(/{{userMessage}}/g, userMessage);

    if (dialogueHistory && dialogueHistory.length > 0) {
      template = template.replace(/\{\{#if dialogueHistory\}\}([\s\S]*?)\{\{\/if\}\}/g, (_match: string, content: string) => {
        return content.replace(/\{\{#each dialogueHistory\}\}([\s\S]*?)\{\{\/each\}\}/g, (_innerMatch: string, innerContent: string) => {
          return dialogueHistory.map(entry => {
            return innerContent
              .replace(/{{role}}/g, entry.role)
              .replace(/{{content}}/g, entry.content);
          }).join('');
        });
      });
    } else {
      template = template.replace(/\{\{#if dialogueHistory\}\}([\s\S]*?)\{\{\/if\}\}/g, '');
    }

    // 清理未替换的变量
    template = template.replace(/\{\{[^}]*\}\}/g, '');

    return template;
  }

  /**
   * 构建命途解读提示词
   */
  buildFatePathPrompt(
    fatePaths: {
      primary: FatePathInfo;
      secondary?: FatePathInfo;
      confidence: number;
    },
    aeons?: AeonInfo[]
  ): string {
    const context: PromptContext = {
      fatePaths,
      aeons,
    };

    return this.renderTemplate('fate-path-interpretation', context);
  }

  /**
   * 构建结束语
   */
  buildFarewellPrompt(): string {
    return this.renderTemplate('farewell', {});
  }

  /**
   * 销毁服务
   */
  destroy(): void {
    this.templates.clear();
    this.isInitialized = false;
    console.log('提示词服务已销毁');
  }
}