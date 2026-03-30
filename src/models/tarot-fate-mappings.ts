/**
 * 塔罗牌与命途映射配置
 * 简化的映射关系，基于塔罗牌哲学含义和元素属性
 */

import { FatePath } from '@/types';

/**
 * 塔罗牌主要命途映射
 * 每张塔罗牌(0-21)关联1-3个主要命途
 * 基于塔罗牌的关键词、元素和哲学含义
 */
export const TAROT_FATE_MAPPINGS: Record<number, FatePath[]> = {
  // 0 - 愚者 (The Fool)
  0: ['preservation', 'elation'],

  // 1 - 魔术师 (The Magician)
  1: ['erudition', 'harmony'],

  // 2 - 女祭司 (The High Priestess)
  2: ['remembrance', 'nihility'],

  // 3 - 女皇 (The Empress)
  3: ['harmony', 'preservation'],

  // 4 - 皇帝 (The Emperor)
  4: ['preservation', 'destruction'],

  // 5 - 教皇 (The Hierophant)
  5: ['harmony', 'erudition'],

  // 6 - 恋人 (The Lovers)
  6: ['harmony', 'elation'],

  // 7 - 战车 (The Chariot)
  7: ['hunt', 'destruction'],

  // 8 - 力量 (Strength)
  8: ['preservation', 'hunt'],

  // 9 - 隐士 (The Hermit)
  9: ['remembrance', 'nihility'],

  // 10 - 命运之轮 (Wheel of Fortune)
  10: ['elation', 'harmony'],

  // 11 - 正义 (Justice)
  11: ['harmony', 'preservation'],

  // 12 - 倒吊人 (The Hanged Man)
  12: ['nihility', 'remembrance'],

  // 13 - 死神 (Death)
  13: ['destruction', 'nihility'],

  // 14 - 节制 (Temperance)
  14: ['harmony', 'preservation'],

  // 15 - 恶魔 (The Devil)
  15: ['destruction', 'nihility'],

  // 16 - 高塔 (The Tower)
  16: ['destruction', 'hunt'],

  // 17 - 星星 (The Star)
  17: ['harmony', 'elation'],

  // 18 - 月亮 (The Moon)
  18: ['nihility', 'remembrance'],

  // 19 - 太阳 (The Sun)
  19: ['elation', 'harmony'],

  // 20 - 审判 (Judgement)
  20: ['hunt', 'destruction'],

  // 21 - 世界 (The World)
  21: ['harmony', 'preservation']
};

/**
 * 元素-命途映射
 * 基于元素属性增强命途得分
 */
export const ELEMENT_FATE_MAPPINGS: Record<string, FatePath[]> = {
  fire: ['destruction', 'hunt', 'elation'],
  water: ['remembrance', 'nihility', 'harmony'],
  air: ['erudition', 'harmony', 'elation'],
  earth: ['preservation', 'remembrance', 'harmony']
};

/**
 * 正逆位权重系数
 * 正位: 1.0，逆位: 0.7
 */
export const REVERSAL_WEIGHTS = {
  upright: 1.0,
  reversed: 0.7
};

/**
 * 元素加成权重
 */
export const ELEMENT_BONUS_WEIGHT = 0.5;

/**
 * 获取塔罗牌的主要命途映射
 */
export function getFatePathsForCard(cardId: number): FatePath[] {
  return TAROT_FATE_MAPPINGS[cardId] || [];
}

/**
 * 获取元素对应的命途加成
 */
export function getFatePathsForElement(element: string): FatePath[] {
  return ELEMENT_FATE_MAPPINGS[element] || [];
}

/**
 * 检查塔罗牌是否关联特定命途
 */
export function isCardRelatedToFatePath(cardId: number, fatePath: FatePath): boolean {
  const paths = getFatePathsForCard(cardId);
  return paths.includes(fatePath);
}

/**
 * 获取命途权重
 * @param isReversed 是否逆位
 * @returns 权重值
 */
export function getReversalWeight(isReversed: boolean): number {
  return isReversed ? REVERSAL_WEIGHTS.reversed : REVERSAL_WEIGHTS.upright;
}

/**
 * 根据关键词匹配命途
 * 简化的关键词-命途匹配逻辑
 */
export function matchKeywordToFate(keyword: string): FatePath[] {
  const keywordMap: Record<string, FatePath[]> = {
    // 存护相关关键词
    '保护': ['preservation'],
    '守护': ['preservation'],
    '稳定': ['preservation'],
    '安全': ['preservation'],
    '筑墙': ['preservation'],

    // 记忆相关关键词
    '记忆': ['remembrance'],
    '记录': ['remembrance'],
    '回溯': ['remembrance'],
    '历史': ['remembrance'],
    '保存': ['remembrance'],

    // 巡猎相关关键词
    '狩猎': ['hunt'],
    '追猎': ['hunt'],
    '复仇': ['hunt'],
    '追击': ['hunt'],
    '消灭': ['hunt'],

    // 智识相关关键词
    '知识': ['erudition'],
    '智慧': ['erudition'],
    '学习': ['erudition'],
    '解答': ['erudition'],
    '计算': ['erudition'],

    // 同谐相关关键词
    '和谐': ['harmony'],
    '统一': ['harmony'],
    '协调': ['harmony'],
    '合作': ['harmony'],
    '同步': ['harmony'],

    // 虚无相关关键词
    '虚无': ['nihility'],
    '空洞': ['nihility'],
    '无意义': ['nihility'],
    '放弃': ['nihility'],
    '迷雾': ['nihility'],

    // 毁灭相关关键词
    '毁灭': ['destruction'],
    '破坏': ['destruction'],
    '终结': ['destruction'],
    '熵增': ['destruction'],
    '湮灭': ['destruction'],

    // 欢愉相关关键词
    '欢乐': ['elation'],
    '快乐': ['elation'],
    '游戏': ['elation'],
    '玩笑': ['elation'],
    '娱乐': ['elation']
  };

  // 精确匹配或包含匹配
  for (const [key, paths] of Object.entries(keywordMap)) {
    if (keyword.includes(key) || key.includes(keyword)) {
      return paths;
    }
  }

  return [];
}