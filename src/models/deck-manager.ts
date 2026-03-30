import { MAJOR_ARCANA_CARDS, getTarotCardById } from './tarot-cards';
import { TarotCard } from '@/types';

/**
 * 抽牌结果
 */
export interface DrawResult {
  /** 抽到的牌 */
  card: TarotCard;

  /** 是否逆位 */
  isReversed: boolean;

  /** 抽牌时间戳 */
  drawnAt: number;

  /** 抽牌时的牌组位置 */
  positionInDeck: number;
}

/**
 * 牌组管理器
 * 负责管理塔罗牌组的洗牌、抽牌和状态
 */
export class DeckManager {
  /** 当前牌组（洗牌后的牌序） */
  private deck: TarotCard[] = [];

  /** 已抽出的牌 */
  private drawnCards: DrawResult[] = [];

  /** 是否已洗牌 */
  private isShuffled = false;

  /** 随机数生成器种子（可选） */
  private seed: number | null = null;

  constructor() {
    // 初始时使用未洗牌的牌组
    this.deck = [...MAJOR_ARCANA_CARDS];
  }

  /**
   * 洗牌
   * @param seed 随机数种子（可选，用于可重复的结果）
   */
  shuffle(seed?: number): void {
    if (seed !== undefined) {
      this.seed = seed;
    }

    // 复制原始牌组
    this.deck = [...MAJOR_ARCANA_CARDS];

    // Fisher-Yates洗牌算法
    if (this.seed !== null) {
      // 使用种子生成确定性随机数
      const random = this.seededRandom(this.seed);
      for (let i = this.deck.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [this.deck[i], this.deck[j]] = [this.deck[j], this.deck[i]];
      }
    } else {
      // 使用真随机数
      for (let i = this.deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [this.deck[i], this.deck[j]] = [this.deck[j], this.deck[i]];
      }
    }

    // 重置已抽出的牌
    this.drawnCards = [];
    this.isShuffled = true;

    console.log('牌组已洗牌');
  }

  /**
   * 带种子的随机数生成器
   */
  private seededRandom(seed: number): () => number {
    let value = seed;
    return () => {
      value = (value * 9301 + 49297) % 233280;
      return value / 233280;
    };
  }

  /**
   * 抽一张牌
   * @param forceReversed 强制逆位（可选，否则随机决定）
   */
  drawCard(forceReversed?: boolean): DrawResult | null {
    if (this.deck.length === 0) {
      console.warn('牌组已空，无法抽牌');
      return null;
    }

    // 从牌组顶部抽牌
    const card = this.deck.shift()!;

    // 随机决定是否逆位（除非强制指定）
    const isReversed = forceReversed !== undefined
      ? forceReversed
      : Math.random() > 0.5;

    const drawResult: DrawResult = {
      card,
      isReversed,
      drawnAt: Date.now(),
      positionInDeck: this.drawnCards.length,
    };

    // 记录已抽出的牌
    this.drawnCards.push(drawResult);

    console.log(`抽到: ${card.name} ${isReversed ? '(逆位)' : '(正位)'}`);
    return drawResult;
  }

  /**
   * 抽多张牌
   */
  drawMultipleCards(count: number): DrawResult[] {
    if (count > this.deck.length) {
      console.warn(`无法抽取${count}张牌，牌组只有${this.deck.length}张牌`);
      count = this.deck.length;
    }

    const results: DrawResult[] = [];
    for (let i = 0; i < count; i++) {
      const result = this.drawCard();
      if (result) {
        results.push(result);
      }
    }

    return results;
  }

  /**
   * 为三牌占卜抽牌（过去、现在、未来）
   */
  drawThreeCardSpread(): {
    past: DrawResult;
    present: DrawResult;
    future: DrawResult;
  } | null {
    if (this.deck.length < 3) {
      console.warn('牌组不足3张牌，无法进行三牌占卜');
      return null;
    }

    const [past, present, future] = this.drawMultipleCards(3);

    return {
      past: past!,
      present: present!,
      future: future!,
    };
  }

  /**
   * 获取当前牌组状态
   */
  getDeckStatus(): {
    totalCards: number;
    remainingCards: number;
    drawnCards: number;
    isShuffled: boolean;
  } {
    return {
      totalCards: MAJOR_ARCANA_CARDS.length,
      remainingCards: this.deck.length,
      drawnCards: this.drawnCards.length,
      isShuffled: this.isShuffled,
    };
  }

  /**
   * 获取当前牌组（剩余牌）
   */
  getCurrentDeck(): TarotCard[] {
    return [...this.deck];
  }

  /**
   * 获取已抽出的牌
   */
  getDrawnCards(): DrawResult[] {
    return [...this.drawnCards];
  }

  /**
   * 重置牌组
   */
  reset(): void {
    this.deck = [...MAJOR_ARCANA_CARDS];
    this.drawnCards = [];
    this.isShuffled = false;
    this.seed = null;

    console.log('牌组已重置');
  }

  /**
   * 将特定牌放回牌组
   */
  returnCardToDeck(cardId: number, position?: 'top' | 'bottom' | 'random'): boolean {
    const card = getTarotCardById(cardId);
    if (!card) {
      console.warn(`找不到ID为${cardId}的牌`);
      return false;
    }

    // 从已抽出的牌中移除
    const cardIndex = this.drawnCards.findIndex(result => result.card.id === cardId);
    if (cardIndex === -1) {
      // 如果牌不在已抽出的牌中，检查是否在牌组中
      const alreadyInDeck = this.deck.some(c => c.id === cardId);
      if (alreadyInDeck) {
        console.warn(`牌${card.name}已在牌组中`);
        return false;
      }
    } else {
      // 从已抽出的牌中移除
      this.drawnCards.splice(cardIndex, 1);
    }

    // 将牌放回牌组
    switch (position) {
      case 'top':
        this.deck.unshift(card);
        break;
      case 'bottom':
        this.deck.push(card);
        break;
      case 'random':
        const randomIndex = Math.floor(Math.random() * (this.deck.length + 1));
        this.deck.splice(randomIndex, 0, card);
        break;
      default:
        // 默认放回顶部
        this.deck.unshift(card);
    }

    console.log(`已将${card.name}放回牌组`);
    return true;
  }

  /**
   * 查找特定牌的当前位置
   */
  findCardLocation(cardId: number): 'deck' | 'drawn' | 'not_found' {
    if (this.deck.some(card => card.id === cardId)) {
      return 'deck';
    }

    if (this.drawnCards.some(result => result.card.id === cardId)) {
      return 'drawn';
    }

    return 'not_found';
  }

  /**
   * 获取牌的逆位概率统计
   */
  getReversalStatistics(): {
    totalDraws: number;
    reversedCount: number;
    uprightCount: number;
    reversalRate: number;
  } {
    const totalDraws = this.drawnCards.length;
    const reversedCount = this.drawnCards.filter(card => card.isReversed).length;
    const uprightCount = totalDraws - reversedCount;
    const reversalRate = totalDraws > 0 ? reversedCount / totalDraws : 0;

    return {
      totalDraws,
      reversedCount,
      uprightCount,
      reversalRate,
    };
  }
}