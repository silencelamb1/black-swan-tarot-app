/**
 * 崩坏：星穹铁道 - 星神数据
 * 定义主要星神的详细信息
 */

import { FatePath, AeonInfo } from '../types';

/**
 * 主要星神数据
 * 注：这里只包含与8大命途直接对应的主要星神
 */
export const AEONS: AeonInfo[] = [
  {
    id: 'qlipoth',
    name: '克里珀',
    englishName: 'Qlipoth',
    description: '天慧星墙、亚空晶壁、巨引源基盘的砌造者，崇拜者称其「琥珀王」。执掌「存护」命途，最坚韧和古老的星神之一。为了对抗宇宙无情的法则，智慧生命需要抹煞孱弱的私欲与个体的差别，融入同一阙谐乐中。',
    fatePath: 'preservation',
    concept: '存护、筑墙、琥珀',
    imagePath: '/worldview/aeons/500px-建模-NPC-克里珀.png'
  },
  {
    id: 'fuli',
    name: '浮黎',
    englishName: 'Fuli',
    description: '思维即是存在，记忆即是存在的证据。执掌「记忆」命途的星神记录被遗忘的一切，为宇宙的重生做好准备。世间再无比纯粹的记忆更加包容的存在：它记录一切，不嫌恶，不偏爱。',
    fatePath: 'remembrance',
    concept: '记忆、记录、回溯',
    imagePath: '/worldview/aeons/500px-建模-NPC-浮黎.png'
  },
  {
    id: 'lan',
    name: '岚',
    englishName: 'Lan',
    description: '被仙舟称为「帝弓司命」的游弋星神，执掌「巡猎」命途。祂无止尽地游荡在诸界之间，铲除「丰饶」星神造就的孽物。岚的游猎从来不计代价，其拯救和破坏也几无差别。',
    fatePath: 'hunt',
    concept: '巡猎、复仇、追猎',
    imagePath: '/worldview/aeons/500px-建模-NPC-岚.png'
  },
  {
    id: 'nous',
    name: '博识尊',
    englishName: 'Nous',
    description: '原为用于求解万物的星体计算机，由机器升格而成的星神。博识尊试图体认宇宙，解开万物之谜。祂的演算锚定下诸多「时刻」，它们无一不成为银河命运的转折点。',
    fatePath: 'erudition',
    concept: '智识、计算、解答',
    imagePath: '/worldview/aeons/500px-建模-NPC-博识尊.png'
  },
  {
    id: 'xipe',
    name: '希佩',
    englishName: 'Xipe',
    description: '来自多个谐乐天体世界的集群星神。千面一体的希佩，宣唱着和谐一致的喜乐。为了对抗宇宙无情的法则，智慧生命需要抹煞孱弱的私欲与个体的差别，融入同一阙谐乐中。',
    fatePath: 'harmony',
    concept: '同谐、统一、和谐',
    imagePath: '/worldview/aeons/500px-建模-NPC-希佩.png'
  },
  {
    id: 'ix',
    name: 'Ⅸ',
    englishName: 'IX',
    description: '执掌「虚无」命途的星神，其存在是一个谜。Ⅸ不与其他星神往来，祂相信多宇宙的本质乃是虚无，因而存在毫无价值。祂的形象被层层叠叠的迷雾包裹着。',
    fatePath: 'nihility',
    concept: '虚无、空洞、无意义',
    imagePath: '/worldview/aeons/500px-建模-NPC-Ⅸ.png'
  },
  {
    id: 'nanook',
    name: '纳努克',
    englishName: 'Nanook',
    description: '执掌「毁灭」命途的星神，诞生自沦亡世界亚德丽芬。为了修正如是错误，抹去宇宙的污点，纳努克成为熵之化身，怀抱对列神的否定飞升成神。「毁灭」并非过程，而是结果。',
    fatePath: 'destruction',
    concept: '毁灭、熵增、终结',
    imagePath: '/worldview/aeons/500px-建模-NPC-纳努克.png'
  },
  {
    id: 'aha',
    name: '阿哈',
    englishName: 'Aha',
    description: '「欢愉」的星神。无人能预测祂会因何开怀大笑。阿哈鼓舞信徒享受生命的欢愉，自命运刀锋般的转折中寻求快乐。寻求棋逢对手的敌人，寻求消磨光阴的游戏，寻求不问胜负的结局。',
    fatePath: 'elation',
    concept: '欢愉、快乐、恶作剧',
    imagePath: '/worldview/aeons/500px-建模-NPC-阿哈.png'
  }
];

/**
 * 根据星神ID获取星神信息
 */
export function getAeonById(id: string): AeonInfo | undefined {
  return AEONS.find(aeon => aeon.id === id);
}

/**
 * 根据命途获取对应星神
 */
export function getAeonByFatePath(fatePath: FatePath): AeonInfo | undefined {
  return AEONS.find(aeon => aeon.fatePath === fatePath);
}

/**
 * 获取所有星神
 */
export function getAllAeons(): AeonInfo[] {
  return [...AEONS];
}

/**
 * 获取星神的中文名称
 */
export function getAeonName(id: string): string {
  const aeon = getAeonById(id);
  return aeon?.name || '未知星神';
}

/**
 * 获取星神的英文名称
 */
export function getAeonEnglishName(id: string): string {
  const aeon = getAeonById(id);
  return aeon?.englishName || 'Unknown';
}

/**
 * 获取星神掌管的命途
 */
export function getFatePathByAeon(id: string): FatePath | undefined {
  const aeon = getAeonById(id);
  return aeon?.fatePath;
}