/**
 * 结局分类类型定义
 * 基于牌阵分析得出的四种结局类型
 */

/**
 * 结局类型
 */
export type EndingType =
  | 'balance'       // 平衡：正逆位平衡，多元素分布均匀
  | 'challenge'     // 挑战：逆位比例高，毁灭/虚无等命途显著
  | 'transformation' // 转变：特殊牌组合，涉及多个命途转变
  | 'harmony';       // 和谐：正位比例高，同谐/丰饶等命途显著

/**
 * 结局分类结果
 */
export interface EndingAnalysis {
  type: EndingType;
  confidence: number; // 置信度 0-1
  reasons: string[];  // 分类依据
}

/**
 * 结局类型描述
 */
export const ENDING_TYPE_DESCRIPTIONS: Record<EndingType, {
  name: string;
  description: string;
  color: string;
}> = {
  balance: {
    name: '平衡',
    description: '正逆位平衡，元素分布均匀。象征宇宙的微妙平衡与轮回。',
    color: '#6A5ACD' // 蓝紫色
  },
  challenge: {
    name: '挑战',
    description: '逆位比例高，困难与阻碍显现。象征需要克服的试炼与成长。',
    color: '#DC143C' // 猩红色
  },
  transformation: {
    name: '转变',
    description: '特殊牌组合，涉及重大转变。象征命运的转折与新生。',
    color: '#32CD32' // 巡猎绿
  },
  harmony: {
    name: '和谐',
    description: '正位比例高，和谐与顺利。象征美好的愿景与实现。',
    color: '#FF69B4' // 粉红色
  }
};

/**
 * 获取结局类型描述
 */
export function getEndingTypeDescription(type: EndingType) {
  return ENDING_TYPE_DESCRIPTIONS[type];
}