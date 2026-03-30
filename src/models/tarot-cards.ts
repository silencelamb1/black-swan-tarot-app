import { TarotCard } from '@/types';

/**
 * 22张大阿卡那塔罗牌数据
 * 基于经典韦特塔罗牌系统，适配《崩坏：星穹铁道》世界观
 */
export const MAJOR_ARCANA_CARDS: TarotCard[] = [
  {
    id: 0,
    name: '愚者',
    englishName: 'The Fool',
    uprightMeaning: '新的开始、冒险、无限可能、自由精神',
    reversedMeaning: '鲁莽、风险、不成熟、缺乏规划',
    keywords: ['开始', '冒险', '天真', '自由'],
    element: 'air',
    astrology: '天王星',
    number: '0',
  },
  {
    id: 1,
    name: '魔术师',
    englishName: 'The Magician',
    uprightMeaning: '创造力、技能、意志力、资源运用',
    reversedMeaning: '操纵、欺骗、未发挥的潜力、缺乏方向',
    keywords: ['力量', '技巧', '创造', '沟通'],
    element: 'air',
    astrology: '水星',
    number: 'I',
  },
  {
    id: 2,
    name: '女祭司',
    englishName: 'The High Priestess',
    uprightMeaning: '直觉、神秘、潜意识、内在智慧',
    reversedMeaning: '秘密、压抑、忽视直觉、表面化',
    keywords: ['直觉', '神秘', '潜意识', '智慧'],
    element: 'water',
    astrology: '月亮',
    number: 'II',
  },
  {
    id: 3,
    name: '女皇',
    englishName: 'The Empress',
    uprightMeaning: '丰饶、母性、创造力、自然之美',
    reversedMeaning: '依赖、停滞、过度保护、创造力受阻',
    keywords: ['丰饶', '母性', '自然', '创造'],
    element: 'earth',
    astrology: '金星',
    number: 'III',
  },
  {
    id: 4,
    name: '皇帝',
    englishName: 'The Emperor',
    uprightMeaning: '权威、结构、稳定、领导力',
    reversedMeaning: '专制、僵化、控制欲、缺乏灵活性',
    keywords: ['权威', '秩序', '领导', '稳定'],
    element: 'fire',
    astrology: '白羊座',
    number: 'IV',
  },
  {
    id: 5,
    name: '教皇',
    englishName: 'The Hierophant',
    uprightMeaning: '传统、信仰、教育、道德准则',
    reversedMeaning: '教条、反叛、打破传统、个人信仰',
    keywords: ['传统', '信仰', '教育', '道德'],
    element: 'earth',
    astrology: '金牛座',
    number: 'V',
  },
  {
    id: 6,
    name: '恋人',
    englishName: 'The Lovers',
    uprightMeaning: '爱情、选择、和谐、人际关系',
    reversedMeaning: '冲突、错误选择、不平衡、分离',
    keywords: ['爱情', '选择', '和谐', '关系'],
    element: 'air',
    astrology: '双子座',
    number: 'VI',
  },
  {
    id: 7,
    name: '战车',
    englishName: 'The Chariot',
    uprightMeaning: '意志力、胜利、前进、自我控制',
    reversedMeaning: '缺乏方向、失败、失控、停滞',
    keywords: ['胜利', '意志', '前进', '控制'],
    element: 'water',
    astrology: '巨蟹座',
    number: 'VII',
  },
  {
    id: 8,
    name: '力量',
    englishName: 'Strength',
    uprightMeaning: '勇气、耐心、内在力量、以柔克刚',
    reversedMeaning: '软弱、怀疑、滥用权力、缺乏自信',
    keywords: ['勇气', '力量', '耐心', '柔韧'],
    element: 'fire',
    astrology: '狮子座',
    number: 'VIII',
  },
  {
    id: 9,
    name: '隐士',
    englishName: 'The Hermit',
    uprightMeaning: '内省、智慧、孤独、寻求真理',
    reversedMeaning: '孤立、逃避、过度谨慎、迷失方向',
    keywords: ['内省', '智慧', '孤独', '真理'],
    element: 'earth',
    astrology: '处女座',
    number: 'IX',
  },
  {
    id: 10,
    name: '命运之轮',
    englishName: 'Wheel of Fortune',
    uprightMeaning: '转变、契机、命运、循环',
    reversedMeaning: '厄运、抗拒改变、不稳定、延迟',
    keywords: ['命运', '转变', '契机', '循环'],
    element: 'fire',
    astrology: '木星',
    number: 'X',
  },
  {
    id: 11,
    name: '正义',
    englishName: 'Justice',
    uprightMeaning: '公平、因果、真理、法律',
    reversedMeaning: '不公、偏见、逃避责任、法律问题',
    keywords: ['公平', '正义', '因果', '法律'],
    element: 'air',
    astrology: '天秤座',
    number: 'XI',
  },
  {
    id: 12,
    name: '倒吊人',
    englishName: 'The Hanged Man',
    uprightMeaning: '牺牲、等待、新视角、精神成长',
    reversedMeaning: '停滞、无谓牺牲、抗拒改变、自私',
    keywords: ['牺牲', '等待', '视角', '成长'],
    element: 'water',
    astrology: '海王星',
    number: 'XII',
  },
  {
    id: 13,
    name: '死神',
    englishName: 'Death',
    uprightMeaning: '结束、转变、新生、放下过去',
    reversedMeaning: '抗拒改变、停滞、恐惧、缓慢变化',
    keywords: ['结束', '转变', '新生', '放下'],
    element: 'water',
    astrology: '天蝎座',
    number: 'XIII',
  },
  {
    id: 14,
    name: '节制',
    englishName: 'Temperance',
    uprightMeaning: '平衡、调和、耐心、适应',
    reversedMeaning: '不平衡、极端、缺乏耐心、冲突',
    keywords: ['平衡', '调和', '耐心', '适应'],
    element: 'fire',
    astrology: '射手座',
    number: 'XIV',
  },
  {
    id: 15,
    name: '恶魔',
    englishName: 'The Devil',
    uprightMeaning: '束缚、欲望、物质主义、无知',
    reversedMeaning: '解脱、超越、自由意志、精神觉醒',
    keywords: ['束缚', '欲望', '物质', '无知'],
    element: 'earth',
    astrology: '摩羯座',
    number: 'XV',
  },
  {
    id: 16,
    name: '高塔',
    englishName: 'The Tower',
    uprightMeaning: '突变、觉醒、解放、打破旧有结构',
    reversedMeaning: '抗拒改变、灾难延迟、恐惧解放、压抑',
    keywords: ['突变', '觉醒', '解放', '打破'],
    element: 'fire',
    astrology: '火星',
    number: 'XVI',
  },
  {
    id: 17,
    name: '星星',
    englishName: 'The Star',
    uprightMeaning: '希望、灵感、宁静、精神指引',
    reversedMeaning: '绝望、失望、缺乏信心、灵感枯竭',
    keywords: ['希望', '灵感', '宁静', '指引'],
    element: 'air',
    astrology: '水瓶座',
    number: 'XVII',
  },
  {
    id: 18,
    name: '月亮',
    englishName: 'The Moon',
    uprightMeaning: '潜意识、幻觉、恐惧、未知领域',
    reversedMeaning: '清晰、面对恐惧、揭示真相、摆脱幻觉',
    keywords: ['潜意识', '幻觉', '恐惧', '未知'],
    element: 'water',
    astrology: '双鱼座',
    number: 'XVIII',
  },
  {
    id: 19,
    name: '太阳',
    englishName: 'The Sun',
    uprightMeaning: '成功、快乐、真理、活力',
    reversedMeaning: '暂时挫折、过度骄傲、虚假成功、活力不足',
    keywords: ['成功', '快乐', '真理', '活力'],
    element: 'fire',
    astrology: '太阳',
    number: 'XIX',
  },
  {
    id: 20,
    name: '审判',
    englishName: 'Judgement',
    uprightMeaning: '觉醒、重生、内在召唤、宽恕',
    reversedMeaning: '自我怀疑、恐惧改变、拒绝召唤、不愿宽恕',
    keywords: ['觉醒', '重生', '召唤', '宽恕'],
    element: 'fire',
    astrology: '冥王星',
    number: 'XX',
  },
  {
    id: 21,
    name: '世界',
    englishName: 'The World',
    uprightMeaning: '完成、成就、旅行、整合',
    reversedMeaning: '未完成、延迟、缺乏成就感、无法整合',
    keywords: ['完成', '成就', '旅行', '整合'],
    element: 'earth',
    astrology: '土星',
    number: 'XXI',
  },
];

/**
 * 根据ID获取塔罗牌
 */
export function getTarotCardById(id: number): TarotCard | undefined {
  return MAJOR_ARCANA_CARDS.find(card => card.id === id);
}

/**
 * 获取所有塔罗牌
 */
export function getAllTarotCards(): TarotCard[] {
  return [...MAJOR_ARCANA_CARDS];
}

/**
 * 根据名称获取塔罗牌
 */
export function getTarotCardByName(name: string): TarotCard | undefined {
  return MAJOR_ARCANA_CARDS.find(
    card => card.name === name || card.englishName.toLowerCase() === name.toLowerCase()
  );
}

/**
 * 获取随机塔罗牌
 */
export function getRandomTarotCard(): TarotCard {
  const randomIndex = Math.floor(Math.random() * MAJOR_ARCANA_CARDS.length);
  return MAJOR_ARCANA_CARDS[randomIndex];
}

/**
 * 获取牌组（洗牌后的牌组）
 */
export function getShuffledDeck(): TarotCard[] {
  const deck = [...MAJOR_ARCANA_CARDS];

  // Fisher-Yates洗牌算法
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }

  return deck;
}

/**
 * 从牌组中抽取指定数量的牌
 */
export function drawCardsFromDeck(deck: TarotCard[], count: number): { drawn: TarotCard[]; remaining: TarotCard[] } {
  if (count > deck.length) {
    throw new Error(`无法抽取${count}张牌，牌组只有${deck.length}张牌`);
  }

  const drawn = deck.slice(0, count);
  const remaining = deck.slice(count);

  return { drawn, remaining };
}