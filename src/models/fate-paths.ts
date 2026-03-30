/**
 * 崩坏：星穹铁道 - 命途数据
 * 定义8大命途的详细信息
 */

import { FatePath, FatePathInfo } from '../types';

/**
 * 8大命途数据
 */
export const FATE_PATHS: FatePathInfo[] = [
  {
    id: 'preservation',
    name: '存护',
    englishName: 'Preservation',
    description: '天慧星墙、亚空晶壁、巨引源基盘的砌造者。执掌「存护」命途，最坚韧和古老的星神之一。为了保护尚有生机的世界，克里珀以光年为单位铸造障壁，隔绝迫在眉睫的吞噬威胁。',
    aeon: '克里珀 (琥珀王)',
    color: '#FF9900', // 琥珀色
    iconPath: '/worldview/icons/35px-存护-大.png',
    relatedCards: [] // 待填充
  },
  {
    id: 'remembrance',
    name: '记忆',
    englishName: 'Remembrance',
    description: '思维即是存在，记忆即是存在的证据。浮黎记录被遗忘的一切，为宇宙的重生做好准备。祂是溯游的鱼群，亦是宝库的钥匙，静观世间万物不知疲倦地重蹈覆辙。',
    aeon: '浮黎',
    color: '#00BFFF', // 天蓝色
    iconPath: '/worldview/icons/35px-记忆-大.png',
    relatedCards: [] // 待填充
  },
  {
    id: 'hunt',
    name: '巡猎',
    englishName: 'The Hunt',
    description: '被称为帝弓司命的游弋星神，无止尽地游荡于诸世界之间，铲除曾荼毒其家园的不死孽物。岚的游猎从来不计代价，其拯救和破坏也几无差别。',
    aeon: '岚 (帝弓司命)',
    color: '#32CD32', // 巡猎绿
    iconPath: '/worldview/icons/35px-巡猎-大.png',
    relatedCards: [] // 待填充
  },
  {
    id: 'erudition',
    name: '智识',
    englishName: 'Erudition',
    description: '万物皆是疑问，一切必有解答。原为用于求解万物的星体计算机，由机器升格而成的星神。博识尊试图体认宇宙，解开万物之谜。',
    aeon: '博识尊',
    color: '#4169E1', // 皇家蓝
    iconPath: '/worldview/icons/35px-智识-大.png',
    relatedCards: [] // 待填充
  },
  {
    id: 'harmony',
    name: '同谐',
    englishName: 'Harmony',
    description: '来自多个谐乐天体世界的集群星神。千面一体的希佩，宣唱着和谐一致的喜乐。为了对抗宇宙无情的法则，智慧生命需要抹煞孱弱的私欲与个体的差别，融入同一阙谐乐中。',
    aeon: '希佩',
    color: '#FF69B4', // 粉红色
    iconPath: '/worldview/icons/35px-同谐-大.png',
    relatedCards: [] // 待填充
  },
  {
    id: 'nihility',
    name: '虚无',
    englishName: 'Nihility',
    description: '「虚无」的存在是一个谜，祂的形象被层层叠叠的迷雾包裹着。Ⅸ不与其他星神往来，祂相信多宇宙的本质乃是虚无，因而存在毫无价值。',
    aeon: 'Ⅸ (虚无)',
    color: '#4B0082', // 靛蓝色
    iconPath: '/worldview/icons/35px-虚无-大.png',
    relatedCards: [] // 待填充
  },
  {
    id: 'destruction',
    name: '毁灭',
    englishName: 'Destruction',
    description: '宇宙的诞生是一种错谬；文明若是浩瀚群星中悄然兴起的癌症，纷争即智慧生灵间唯一通行的语言。为了修正如是错误，抹去宇宙的污点，纳努克成为熵之化身，怀抱对列神的否定飞升成神。',
    aeon: '纳努克',
    color: '#DC143C', // 猩红色
    iconPath: '/worldview/icons/35px-毁灭-大.png',
    relatedCards: [] // 待填充
  },
  {
    id: 'elation',
    name: '欢愉',
    englishName: 'Elation',
    description: '懂得欢乐是智慧生灵独有的权利。寻求棋逢对手的敌人，寻求消磨光阴的游戏，寻求不问胜负的结局。阿哈鼓舞信徒享受生命的欢愉，自命运刀锋般的转折中寻求快乐。',
    aeon: '阿哈',
    color: '#FFD700', // 金色
    iconPath: '/worldview/icons/35px-欢愉-大.png',
    relatedCards: [] // 待填充
  }
];

/**
 * 根据命途ID获取命途信息
 */
export function getFatePathById(id: FatePath): FatePathInfo | undefined {
  return FATE_PATHS.find(fp => fp.id === id);
}

/**
 * 获取所有命途
 */
export function getAllFatePaths(): FatePathInfo[] {
  return [...FATE_PATHS];
}

/**
 * 根据塔罗牌ID获取相关命途
 * 注意：此函数依赖于映射配置，这里返回空数组，实际使用时应在映射文件导入后实现
 */
export function getFatePathsByCard(_cardId: number): FatePathInfo[] {
  // 将在 tarot-fate-mappings.ts 中实现具体逻辑
  return [];
}

/**
 * 获取命途的颜色
 */
export function getFatePathColor(fatePath: FatePath): string {
  const fp = getFatePathById(fatePath);
  return fp?.color || '#CCCCCC';
}

/**
 * 获取命途的中文名称
 */
export function getFatePathName(fatePath: FatePath): string {
  const fp = getFatePathById(fatePath);
  return fp?.name || '未知命途';
}

/**
 * 获取命途的英文名称
 */
export function getFatePathEnglishName(fatePath: FatePath): string {
  const fp = getFatePathById(fatePath);
  return fp?.englishName || 'Unknown';
}

/**
 * 获取命途对应的星神
 */
export function getAeonByFatePath(fatePath: FatePath): string {
  const fp = getFatePathById(fatePath);
  return fp?.aeon || '未知星神';
}