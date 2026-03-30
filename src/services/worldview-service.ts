/**
 * 世界观整合服务
 * 整合命途分析、星神引用和结局分类功能
 */

import { CardInSpread } from '@/types';
import { FateAnalyzer } from './fate-analyzer';
import { WorldviewAnalysis, AnalysisOptions, SimpleWorldviewAnalysis, FateAnalysisResult } from '@/types/worldview-analysis';
import { EndingType, EndingAnalysis, getEndingTypeDescription } from '@/types/ending-types';
import { getAeonByFatePath } from '@/models/aeons';
import { getTarotCardById } from '@/models/tarot-cards';

/**
 * 世界观整合服务
 */
export class WorldviewService {
  private fateAnalyzer: FateAnalyzer;
  private cache = new Map<string, WorldviewAnalysis>();

  constructor() {
    this.fateAnalyzer = new FateAnalyzer();
  }

  /**
   * 分析牌阵的世界观
   */
  async analyzeSpread(
    spread: CardInSpread[],
    options: AnalysisOptions = {
      includeSecondary: true,
      includeAeons: true,
      includeEnding: true,
      complexity: 'standard'
    }
  ): Promise<WorldviewAnalysis> {
    // 生成缓存键
    const cacheKey = this.generateCacheKey(spread, options);

    // 检查缓存
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey)!;
    }

    // 并行分析
    const [fateAnalysis, endingAnalysis] = await Promise.all([
      this.analyzeFatePaths(spread, options),
      this.analyzeEnding(spread, options)
    ]);

    // 获取相关星神
    const aeons = this.getRelatedAeons(fateAnalysis, options);

    // 生成摘要
    const summary = this.generateSummary(fateAnalysis, endingAnalysis, aeons, options);

    const analysis: WorldviewAnalysis = {
      fateAnalysis,
      aeons,
      ending: endingAnalysis,
      summary,
      timestamp: Date.now()
    };

    // 缓存结果
    this.cache.set(cacheKey, analysis);

    return analysis;
  }

  /**
   * 分析命途
   */
  private async analyzeFatePaths(
    spread: CardInSpread[],
    _options: AnalysisOptions
  ) {
    return this.fateAnalyzer.analyzeCards(spread);
  }

  /**
   * 分析结局分类
   */
  private async analyzeEnding(
    spread: CardInSpread[],
    options: AnalysisOptions
  ): Promise<EndingAnalysis> {
    if (!options.includeEnding) {
      return {
        type: 'balance',
        confidence: 0,
        reasons: ['结局分析已禁用']
      };
    }

    return this.classifyEnding(spread);
  }

  /**
   * 结局分类算法
   */
  private classifyEnding(spread: CardInSpread[]): EndingAnalysis {
    const reasons: string[] = [];

    // 1. 正逆位统计
    const uprightCount = spread.filter(c => !c.isReversed).length;
    const reversedCount = spread.length - uprightCount;
    const reversalRatio = reversedCount / spread.length;

    reasons.push(`正位牌: ${uprightCount}张，逆位牌: ${reversedCount}张`);

    // 2. 元素分布分析
    const elementCounts = this.analyzeElementDistribution(spread);
    const elementBalance = this.calculateElementBalance(elementCounts);

    reasons.push(`元素分布: ${JSON.stringify(elementCounts)}`);

    // 3. 特殊牌检测
    const specialCards = this.detectSpecialCards(spread);
    if (specialCards.length > 0) {
      reasons.push(`特殊牌: ${specialCards.join(', ')}`);
    }

    // 4. 命途分析
    const fateAnalysis = this.fateAnalyzer.analyzeCards(spread);

    // 分类逻辑
    let endingType: EndingType = 'balance';
    let confidence = 0.5;

    // 规则1: 逆位比例高 -> 挑战
    if (reversalRatio > 0.67) {
      endingType = 'challenge';
      confidence = 0.7;
      reasons.push('逆位牌比例超过2/3，预示挑战');
    }
    // 规则2: 正位比例高 -> 和谐
    else if (reversalRatio < 0.33) {
      endingType = 'harmony';
      confidence = 0.7;
      reasons.push('正位牌比例超过2/3，预示和谐');
    }
    // 规则3: 特殊牌组合 -> 转变
    else if (specialCards.length >= 2) {
      endingType = 'transformation';
      confidence = 0.8;
      reasons.push('检测到特殊牌组合，预示重大转变');
    }
    // 规则4: 元素平衡且正逆位平衡 -> 平衡
    else if (elementBalance > 0.7 && Math.abs(uprightCount - reversedCount) <= 1) {
      endingType = 'balance';
      confidence = 0.6;
      reasons.push('元素分布平衡且正逆位接近，预示平衡');
    }
    // 规则5: 命途集中度高 -> 转变
    else if (fateAnalysis.confidence > 0.7) {
      endingType = 'transformation';
      confidence = 0.65;
      reasons.push('命途分析置信度高，预示明确转变');
    }

    // 调整置信度
    confidence = Math.min(0.95, Math.max(0.3, confidence));

    return {
      type: endingType,
      confidence,
      reasons
    };
  }

  /**
   * 分析元素分布
   */
  private analyzeElementDistribution(spread: CardInSpread[]): Record<string, number> {
    const counts: Record<string, number> = {
      fire: 0,
      water: 0,
      air: 0,
      earth: 0
    };

    spread.forEach(cardInfo => {
      const card = getTarotCardById(cardInfo.cardId);
      if (card && card.element in counts) {
        counts[card.element]++;
      }
    });

    return counts;
  }

  /**
   * 计算元素平衡度
   */
  private calculateElementBalance(elementCounts: Record<string, number>): number {
    const values = Object.values(elementCounts);
    const total = values.reduce((sum, count) => sum + count, 0);
    if (total === 0) return 0;

    // 计算均匀度（1表示完全均匀）
    const mean = total / values.length;
    const variance = values.reduce((sum, count) => sum + Math.pow(count - mean, 2), 0) / values.length;
    const maxVariance = Math.pow(total, 2) / values.length; // 最大可能方差

    return 1 - (variance / maxVariance);
  }

  /**
   * 检测特殊牌
   */
  private detectSpecialCards(spread: CardInSpread[]): string[] {
    const specialCardIds = [13, 16, 20]; // 死神、高塔、审判
    const specialCards: string[] = [];

    spread.forEach(cardInfo => {
      if (specialCardIds.includes(cardInfo.cardId)) {
        const card = getTarotCardById(cardInfo.cardId);
        if (card) {
          specialCards.push(card.name);
        }
      }
    });

    return specialCards;
  }

  /**
   * 获取相关星神
   */
  private getRelatedAeons(
    fateAnalysis: FateAnalysisResult,
    options: AnalysisOptions
  ) {
    if (!options.includeAeons) {
      return [];
    }

    const aeons = [];

    // 主要命途对应的星神
    const primaryAeon = getAeonByFatePath(fateAnalysis.primary.path);
    if (primaryAeon) {
      aeons.push(primaryAeon);
    }

    // 次要命途对应的星神
    if (options.includeSecondary && fateAnalysis.secondary) {
      const secondaryAeon = getAeonByFatePath(fateAnalysis.secondary.path);
      if (secondaryAeon && !aeons.find(a => a.id === secondaryAeon.id)) {
        aeons.push(secondaryAeon);
      }
    }

    return aeons;
  }

  /**
   * 生成分析摘要
   */
  private generateSummary(
    fateAnalysis: FateAnalysisResult,
    endingAnalysis: EndingAnalysis,
    aeons: any[],
    options: AnalysisOptions
  ): string {
    const parts = [];

    if (options.complexity !== 'simple') {
      parts.push(this.fateAnalyzer.getAnalysisSummary(fateAnalysis));
    }

    if (options.includeEnding) {
      const endingDesc = getEndingTypeDescription(endingAnalysis.type);
      parts.push(`结局倾向：${endingDesc.name}（${endingAnalysis.confidence.toFixed(2)}置信度）`);
    }

    if (options.includeAeons && aeons.length > 0) {
      const aeonNames = aeons.map(a => a.name).join('、');
      parts.push(`相关星神：${aeonNames}`);
    }

    return parts.join('。');
  }

  /**
   * 生成缓存键
   */
  private generateCacheKey(spread: CardInSpread[], options: AnalysisOptions): string {
    const spreadKey = spread
      .map(c => `${c.cardId}:${c.isReversed ? 'R' : 'U'}`)
      .join(',');

    const optionsKey = JSON.stringify(options);

    return `${spreadKey}|${optionsKey}`;
  }

  /**
   * 简化分析（用于状态管理）
   */
  async analyzeSimple(spread: CardInSpread[]): Promise<SimpleWorldviewAnalysis> {
    const analysis = await this.analyzeSpread(spread, {
      includeSecondary: false,
      includeAeons: true,
      includeEnding: true,
      complexity: 'simple'
    });

    return {
      primaryFatePath: analysis.fateAnalysis.primary.path,
      primaryAeon: analysis.aeons[0]?.name || '未知星神',
      endingType: analysis.ending.type,
      confidence: analysis.fateAnalysis.confidence
    };
  }

  /**
   * 清理缓存
   */
  clearCache(): void {
    this.cache.clear();
  }
}