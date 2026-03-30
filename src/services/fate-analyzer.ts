/**
 * 命途分析服务
 * 基于塔罗牌分析命途倾向，使用简化的关键词和元素匹配算法
 */

import { CardInSpread, FatePath } from '@/types';
import { FateAnalysisResult, FatePathScore } from '@/types/worldview-analysis';
import { getTarotCardById } from '@/models/tarot-cards';
import {
  getFatePathsForCard,
  getFatePathsForElement,
  getReversalWeight,
  matchKeywordToFate,
  ELEMENT_BONUS_WEIGHT
} from '@/models/tarot-fate-mappings';

/**
 * 命途分析服务
 */
export class FateAnalyzer {
  /**
   * 分析牌阵的命途倾向
   */
  analyzeCards(cards: CardInSpread[]): FateAnalysisResult {
    const fateScores = new Map<FatePath, number>();

    // 初始化所有命途得分为0
    const allFatePaths: FatePath[] = [
      'preservation', 'remembrance', 'hunt', 'erudition',
      'harmony', 'nihility', 'destruction', 'elation'
    ];

    allFatePaths.forEach(path => fateScores.set(path, 0));

    // 分析每张牌
    cards.forEach(cardInfo => {
      const card = getTarotCardById(cardInfo.cardId);
      if (!card) return;

      const reversalWeight = getReversalWeight(cardInfo.isReversed);

      // 1. 基于主要命途映射
      const primaryFatePaths = getFatePathsForCard(cardInfo.cardId);
      primaryFatePaths.forEach(fatePath => {
        fateScores.set(fatePath, fateScores.get(fatePath)! + reversalWeight);
      });

      // 2. 基于关键词匹配
      card.keywords.forEach(keyword => {
        const matchedFates = matchKeywordToFate(keyword);
        matchedFates.forEach(fatePath => {
          fateScores.set(fatePath, fateScores.get(fatePath)! + reversalWeight * 0.5);
        });
      });

      // 3. 基于元素加成
      const elementFates = getFatePathsForElement(card.element);
      elementFates.forEach(fatePath => {
        fateScores.set(fatePath, fateScores.get(fatePath)! + ELEMENT_BONUS_WEIGHT);
      });
    });

    // 转换为得分数组并排序
    const scores: FatePathScore[] = Array.from(fateScores.entries())
      .map(([path, score]) => ({
        path,
        score: this.normalizeScore(score, cards.length)
      }))
      .sort((a, b) => b.score - a.score);

    // 计算置信度
    const confidence = this.calculateConfidence(scores);

    // 返回分析结果
    return {
      primary: scores[0],
      secondary: scores[1]?.score > 0 ? scores[1] : undefined,
      tertiary: scores[2]?.score > 0 ? scores[2] : undefined,
      allScores: scores,
      confidence
    };
  }

  /**
   * 规范化得分到0-100范围
   */
  private normalizeScore(rawScore: number, cardCount: number): number {
    // 最大可能得分：每张牌的主要命途(1) + 关键词(0.5*2) + 元素加成(0.5) = 2.5
    const maxPossiblePerCard = 2.5;
    const maxPossible = maxPossiblePerCard * cardCount;

    const normalized = (rawScore / maxPossible) * 100;
    return Math.min(100, Math.max(0, Math.round(normalized * 10) / 10));
  }

  /**
   * 计算置信度
   * 基于主要命途得分与其他命途得分的差距
   */
  private calculateConfidence(scores: FatePathScore[]): number {
    if (scores.length < 2 || scores[0].score === 0) {
      return 0;
    }

    const primaryScore = scores[0].score;
    const secondaryScore = scores[1]?.score || 0;

    // 计算得分差距比率
    const gapRatio = (primaryScore - secondaryScore) / primaryScore;

    // 差距越大，置信度越高（0.3-0.9范围）
    const baseConfidence = 0.3 + gapRatio * 0.6;

    // 考虑得分绝对值
    const scoreFactor = Math.min(primaryScore / 100, 1);

    return Math.min(0.95, Math.max(0.1, baseConfidence * scoreFactor));
  }

  /**
   * 获取命途分析摘要
   */
  getAnalysisSummary(analysis: FateAnalysisResult): string {
    const primary = analysis.primary;
    const secondary = analysis.secondary;

    let summary = `主要命途：${this.getFatePathName(primary.path)}（${primary.score}分）`;

    if (secondary && secondary.score > 30) {
      summary += `，次要命途：${this.getFatePathName(secondary.path)}（${secondary.score}分）`;
    }

    summary += `。分析置信度：${Math.round(analysis.confidence * 100)}%`;

    return summary;
  }

  /**
   * 获取命途中文名称
   */
  private getFatePathName(fatePath: FatePath): string {
    const nameMap: Record<FatePath, string> = {
      preservation: '存护',
      remembrance: '记忆',
      hunt: '巡猎',
      erudition: '智识',
      harmony: '同谐',
      nihility: '虚无',
      destruction: '毁灭',
      elation: '欢愉'
    };

    return nameMap[fatePath] || fatePath;
  }

  /**
   * 简化的分析（仅返回主要命途）
   */
  analyzeSimple(cards: CardInSpread[]): FatePath | null {
    const analysis = this.analyzeCards(cards);
    return analysis.primary.score > 0 ? analysis.primary.path : null;
  }
}