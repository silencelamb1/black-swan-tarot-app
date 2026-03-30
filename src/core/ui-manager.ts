import { StateManager, AppState } from './state-manager';
import { ChatService } from '@/services/chat-service';
import { AIMessage, DivinationRecord, MemoryFragment } from '@/types';
import { getTarotCardById } from '@/models/tarot-cards';
import { DivinationInterpretationService } from '@/services/divination-interpretation-service';
import { TTSService } from '@/services/tts-service';
import { StorageService } from '@/services/storage-service';

/**
 * UI管理器
 * 负责管理用户界面元素和交互
 */
export class UIManager {
  private _stateManager: StateManager;
  private uiElements: Map<string, HTMLElement> = new Map();
  private chatService: ChatService;
  private divinationService: DivinationInterpretationService;
  private ttsService: TTSService;
  private storageService: StorageService;
  private dialogueHistory: AIMessage[] = [];
  private currentStreamingContent: HTMLElement | null = null;
  private isFirstSegment = false;
  private previousSegmentContent: string | null = null;
  private sentenceAudioMap: Map<string, string> = new Map(); // 句子ID -> 音频URL
  private currentlyPlayingId: string | null = null;
  private audioElement: HTMLAudioElement | null = null;

  constructor(stateManager: StateManager) {
    this._stateManager = stateManager;
    this.chatService = ChatService.getInstance();
    this.divinationService = DivinationInterpretationService.getInstance();
    this.ttsService = TTSService.getInstance();
    this.storageService = StorageService.getInstance();
  }

  /**
   * 初始化UI
   */
  async initialize(): Promise<void> {
    console.log('正在初始化UI系统...');

    try {
      // 创建主要UI容器
      this.createMainUIContainer();

      // 添加TTS相关CSS样式
      this.addTTSCSSStyles();

      // 创建状态指示器
      this.createStatusIndicator();

      // 创建控制面板
      this.createControlPanel();

      // 创建对话界面
      this.createDialogueInterface();

      // 创建记忆碎片收集册
      this.createMemoriesPanel();

      // 创建设置面板
      this.createSettingsPanel();

      // 初始化聊天服务
      await this.chatService.initialize();

      // 初始化TTS服务
      await this.ttsService.initialize();

      // 初始化存储服务
      await this.storageService.initialize();

      // 加载已保存的记忆碎片
      await this.updateMemoriesPanel();

      // 绑定事件监听器
      this.bindEventListeners();

      console.log('✓ UI系统初始化完成');
    } catch (error) {
      console.error('UI初始化失败:', error);
      throw error;
    }
  }

  /**
   * 创建主UI容器和布局
   */
  private createMainUIContainer(): void {
    const container = document.createElement('div');
    container.id = 'ui-container';
    container.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
      z-index: 10;
    `;

    // 创建布局区域
    this.createLayoutRegions(container);

    document.getElementById('app')?.appendChild(container);
    this.uiElements.set('container', container);

    console.log('✓ 主UI容器和布局已创建');
  }

  /**
   * 添加TTS相关CSS样式
   */
  private addTTSCSSStyles(): void {
    const style = document.createElement('style');
    style.textContent = `
      /* TTS句子样式 */
      .tts-sentence {
        display: inline;
        position: relative;
        padding: 2px 4px;
        border-radius: 4px;
        transition: background-color 0.3s ease, color 0.3s ease;
        cursor: pointer;
        line-height: 1.6;
      }

      .tts-sentence:hover {
        background-color: rgba(157, 139, 255, 0.15);
        color: #e0d6ff;
      }

      .tts-sentence.playing {
        background-color: rgba(157, 139, 255, 0.25);
        color: #fff;
        box-shadow: 0 0 0 1px rgba(157, 139, 255, 0.3);
      }

      /* 播放图标样式 */
      .tts-play-icon {
        display: inline-block;
        margin-left: 4px;
        font-size: 12px;
        opacity: 0.6;
        cursor: pointer;
        transition: all 0.2s ease;
        vertical-align: middle;
        user-select: none;
      }

      .tts-play-icon:hover {
        opacity: 1;
        transform: scale(1.2);
      }

      .tts-play-icon.playing {
        opacity: 1;
        color: #9d8bff;
      }

      /* 播放状态动画 */
      @keyframes pulse-playing {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.7; }
      }

      .tts-sentence.playing .tts-play-icon {
        animation: pulse-playing 1s infinite;
      }

      /* 分段标题样式（已存在，但增强） */
      [style*="color: #ffd700;"] {
        margin-top: 20px !important;
        margin-bottom: 8px !important;
        padding-bottom: 4px;
        border-bottom: 1px solid rgba(255, 215, 0, 0.3);
      }

      /* 对话内容中的TTS元素 */
      #dialogue-content .tts-sentence {
        margin-right: 2px;
      }

      /* 移动端优化 */
      @media (max-width: 768px) {
        .tts-play-icon {
          font-size: 14px;
          margin-left: 6px;
        }

        .tts-sentence {
          padding: 3px 6px;
        }
      }
    `;
    document.head.appendChild(style);
    console.log('✓ TTS CSS样式已添加');
  }

  /**
   * 创建布局区域
   */
  private createLayoutRegions(container: HTMLElement): Record<string, HTMLElement> {
    const regions: Record<string, HTMLElement> = {};

    // 顶部状态栏区域
    const topBar = document.createElement('div');
    topBar.id = 'top-bar';
    topBar.style.cssText = `
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 60px;
      pointer-events: none;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 20px;
      z-index: 20;
    `;
    container.appendChild(topBar);
    regions.topBar = topBar;
    this.uiElements.set('topBar', topBar);

    // 左侧边栏区域（记忆碎片收集册）
    const leftSidebar = document.createElement('div');
    leftSidebar.id = 'left-sidebar';
    leftSidebar.style.cssText = `
      position: absolute;
      top: 60px;
      left: 0;
      bottom: 0;
      width: 280px;
      pointer-events: none;
      z-index: 15;
      transform: translateX(-100%);
      transition: transform 0.3s ease;
    `;
    container.appendChild(leftSidebar);
    regions.leftSidebar = leftSidebar;
    this.uiElements.set('leftSidebar', leftSidebar);

    // 右侧面板区域（控制面板）
    const rightPanel = document.createElement('div');
    rightPanel.id = 'right-panel';
    rightPanel.style.cssText = `
      position: absolute;
      top: 60px;
      right: 0;
      bottom: 0;
      width: 320px;
      pointer-events: none;
      z-index: 15;
      transform: translateX(100%);
      transition: transform 0.3s ease;
    `;
    container.appendChild(rightPanel);
    regions.rightPanel = rightPanel;
    this.uiElements.set('rightPanel', rightPanel);

    // 底部面板区域（对话界面）
    const bottomPanel = document.createElement('div');
    bottomPanel.id = 'bottom-panel';
    bottomPanel.style.cssText = `
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      height: 220px;
      pointer-events: none;
      z-index: 15;
      transform: none;
      transition: transform 0.3s ease;
    `;
    container.appendChild(bottomPanel);
    regions.bottomPanel = bottomPanel;
    this.uiElements.set('bottomPanel', bottomPanel);

    // 中心叠加层（欢迎界面、选牌引导等）
    const centerOverlay = document.createElement('div');
    centerOverlay.id = 'center-overlay';
    centerOverlay.style.cssText = `
      position: absolute;
      top: 60px;
      left: 0;
      right: 0;
      bottom: 220px;
      pointer-events: none;
      z-index: 25;
      display: flex;
      align-items: center;
      justify-content: center;
    `;
    container.appendChild(centerOverlay);
    regions.centerOverlay = centerOverlay;
    this.uiElements.set('centerOverlay', centerOverlay);

    console.log('✓ 布局区域已创建');
    return regions;
  }

  /**
   * 创建状态指示器
   */
  private createStatusIndicator(): void {
    const topBar = this.uiElements.get('topBar');
    if (!topBar) return;

    const statusIndicator = document.createElement('div');
    statusIndicator.id = 'status-indicator';
    statusIndicator.style.cssText = `
      pointer-events: auto;
      background: rgba(42, 27, 61, 0.8);
      border: 1px solid rgba(157, 139, 255, 0.3);
      border-radius: 8px;
      padding: 12px 16px;
      color: #e0d6ff;
      font-family: 'Inter', sans-serif;
      font-size: 14px;
      backdrop-filter: blur(10px);
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.3);
      display: flex;
      align-items: center;
      gap: 8px;
    `;

    // 状态图标
    const statusIcon = document.createElement('div');
    statusIcon.style.cssText = `
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #4caf50;
      animation: pulse 2s infinite;
    `;

    // 状态文本
    const statusText = document.createElement('span');
    statusText.id = 'status-text';
    statusText.textContent = '准备中...';
    statusText.style.fontWeight = '500';

    statusIndicator.appendChild(statusIcon);
    statusIndicator.appendChild(statusText);
    topBar.appendChild(statusIndicator);
    this.uiElements.set('statusIndicator', statusIndicator);

    // 添加脉冲动画样式
    const style = document.createElement('style');
    style.textContent = `
      @keyframes pulse {
        0%, 100% { opacity: 1; }
        50% { opacity: 0.5; }
      }
    `;
    document.head.appendChild(style);

    console.log('✓ 状态指示器已创建');
  }

  /**
   * 创建控制面板
   */
  private createControlPanel(): void {
    const topBar = this.uiElements.get('topBar');
    const container = this.uiElements.get('container');
    if (!topBar || !container) return;

    // 桌面端：状态栏左侧按钮组
    const desktopControlButtons = document.createElement('div');
    desktopControlButtons.id = 'desktop-control-buttons';
    desktopControlButtons.style.cssText = `
      pointer-events: auto;
      display: flex;
      flex-direction: row;
      gap: 8px;
      align-items: center;
    `;

    // 设置按钮
    const settingsButton = this.createButton('设置', 'settings');
    settingsButton.style.padding = '8px 12px';
    settingsButton.style.fontSize = '13px';
    settingsButton.addEventListener('click', () => this.onSettingsClick());

    // 帮助按钮
    const helpButton = this.createButton('帮助', 'help');
    helpButton.style.padding = '8px 12px';
    helpButton.style.fontSize = '13px';
    helpButton.addEventListener('click', () => this.onHelpClick());

    // 重新开始按钮
    const restartButton = this.createButton('重新开始', 'restart');
    restartButton.style.padding = '8px 12px';
    restartButton.style.fontSize = '13px';
    restartButton.addEventListener('click', () => this.onRestartClick());

    desktopControlButtons.appendChild(settingsButton);
    desktopControlButtons.appendChild(helpButton);
    desktopControlButtons.appendChild(restartButton);

    // 将桌面按钮组插入到topBar开头（状态指示器之前）
    topBar.insertBefore(desktopControlButtons, topBar.firstChild);
    this.uiElements.set('desktopControlButtons', desktopControlButtons);

    // 保留原有的控制面板（隐藏状态，用于兼容性）
    const legacyControlPanel = document.createElement('div');
    legacyControlPanel.id = 'control-panel';
    legacyControlPanel.style.cssText = `
      pointer-events: auto;
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 16px;
      position: absolute;
      top: 80px;
      right: 20px;
      background: rgba(42, 27, 61, 0.85);
      border: 1px solid rgba(157, 139, 255, 0.4);
      border-radius: 12px;
      backdrop-filter: blur(10px);
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4);
      z-index: 30;
      transition: transform 0.3s ease;
      display: none; /* 隐藏，因为现在使用状态栏按钮 */
    `;

    // 克隆按钮到旧面板（用于兼容性）
    const settingsButtonLegacy = settingsButton.cloneNode(true) as HTMLButtonElement;
    const helpButtonLegacy = helpButton.cloneNode(true) as HTMLButtonElement;
    const restartButtonLegacy = restartButton.cloneNode(true) as HTMLButtonElement;

    legacyControlPanel.appendChild(settingsButtonLegacy);
    legacyControlPanel.appendChild(helpButtonLegacy);
    legacyControlPanel.appendChild(restartButtonLegacy);
    container.appendChild(legacyControlPanel);
    this.uiElements.set('controlPanel', legacyControlPanel);

    // 移动端：创建汉堡菜单按钮
    this.createMobileMenuButton();

    console.log('✓ 控制面板已创建');
  }

  /**
   * 创建移动端菜单按钮
   */
  private createMobileMenuButton(): void {
    const topBar = this.uiElements.get('topBar');
    if (!topBar) return;

    // 汉堡菜单按钮
    const menuButton = document.createElement('button');
    menuButton.id = 'mobile-menu-button';
    menuButton.style.cssText = `
      width: 48px;
      height: 48px;
      border: none;
      border-radius: 50%;
      background: rgba(42, 27, 61, 0.9);
      border: 1px solid rgba(157, 139, 255, 0.4);
      color: #e0d6ff;
      font-size: 24px;
      cursor: pointer;
      pointer-events: auto;
      z-index: 100;
      backdrop-filter: blur(10px);
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.3);
      display: none;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      transition: all 0.3s ease;
      flex-shrink: 0;
    `;
    menuButton.innerHTML = '☰';

    menuButton.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleMobileMenu();
    });

    // 将按钮插入到topBar的开头（状态指示器之前）
    topBar.insertBefore(menuButton, topBar.firstChild);
    this.uiElements.set('mobileMenuButton', menuButton);

    // 创建移动端菜单面板
    this.createMobileMenuPanel();

    console.log('✓ 移动端菜单按钮已创建');
  }

  /**
   * 创建移动端菜单面板
   */
  private createMobileMenuPanel(): void {
    const container = this.uiElements.get('container');
    if (!container) return;

    // 遮罩层
    const overlay = document.createElement('div');
    overlay.id = 'mobile-overlay';
    overlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0, 0, 0, 0.7);
      backdrop-filter: blur(4px);
      z-index: 90;
      display: none;
      opacity: 0;
      transition: opacity 0.3s ease;
    `;
    overlay.addEventListener('click', () => {
      this.toggleMobileMenu(false);
    });

    // 菜单面板
    const menuPanel = document.createElement('div');
    menuPanel.id = 'mobile-menu-panel';
    menuPanel.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      bottom: 0;
      width: 280px;
      background: rgba(42, 27, 61, 0.98);
      border-right: 1px solid rgba(157, 139, 255, 0.4);
      z-index: 95;
      transform: translateX(-100%);
      transition: transform 0.3s ease;
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 16px;
      overflow-y: auto;
      backdrop-filter: blur(20px);
    `;

    // 关闭按钮
    const closeButton = document.createElement('button');
    closeButton.style.cssText = `
      align-self: flex-end;
      width: 32px;
      height: 32px;
      border: none;
      border-radius: 50%;
      background: rgba(157, 139, 255, 0.2);
      color: #9d8bff;
      font-size: 20px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 16px;
    `;
    closeButton.innerHTML = '✕';
    closeButton.addEventListener('click', () => {
      this.toggleMobileMenu(false);
    });

    // 菜单标题
    const title = document.createElement('h3');
    title.style.cssText = `
      font-family: 'Noto Serif SC', serif;
      font-size: 18px;
      font-weight: 600;
      color: #9d8bff;
      margin: 0 0 20px 0;
      text-align: center;
    `;
    title.textContent = '控制面板';

    // 菜单按钮（与桌面端相同）
    const settingsButton = this.createButton('设置', 'mobile-settings');
    settingsButton.addEventListener('click', () => {
      this.onSettingsClick();
      this.toggleMobileMenu(false);
    });

    const helpButton = this.createButton('帮助', 'mobile-help');
    helpButton.addEventListener('click', () => {
      this.onHelpClick();
      this.toggleMobileMenu(false);
    });

    const restartButton = this.createButton('重新开始', 'mobile-restart');
    restartButton.addEventListener('click', () => {
      this.onRestartClick();
      this.toggleMobileMenu(false);
    });

    menuPanel.appendChild(closeButton);
    menuPanel.appendChild(title);
    menuPanel.appendChild(settingsButton);
    menuPanel.appendChild(helpButton);
    menuPanel.appendChild(restartButton);
    container.appendChild(overlay);
    container.appendChild(menuPanel);

    this.uiElements.set('mobileOverlay', overlay);
    this.uiElements.set('mobileMenuPanel', menuPanel);

    console.log('✓ 移动端菜单面板已创建');
  }

  /**
   * 切换移动端菜单
   */
  private toggleMobileMenu(show?: boolean): void {
    const menuButton = this.uiElements.get('mobileMenuButton');
    const overlay = this.uiElements.get('mobileOverlay');
    const menuPanel = this.uiElements.get('mobileMenuPanel');
    const controlPanel = this.uiElements.get('controlPanel');

    if (!menuButton || !overlay || !menuPanel) return;

    const isMobile = window.innerWidth < 768;
    if (!isMobile) return; // 只在移动端生效

    const shouldShow = show !== undefined ? show : overlay.style.display === 'none';

    if (shouldShow) {
      // 显示菜单
      overlay.style.display = 'block';
      setTimeout(() => {
        overlay.style.opacity = '1';
      }, 10);
      menuPanel.style.transform = 'translateX(0)';

      // 隐藏桌面端控制面板（如果可见）
      if (controlPanel) {
        controlPanel.style.display = 'none';
      }
    } else {
      // 隐藏菜单
      overlay.style.opacity = '0';
      menuPanel.style.transform = 'translateX(-100%)';

      setTimeout(() => {
        overlay.style.display = 'none';
        // 恢复桌面端控制面板（如果应该显示）
        if (controlPanel && !isMobile) {
          controlPanel.style.display = 'flex';
        }
      }, 300);
    }
  }

  /**
   * 创建按钮
   */
  private createButton(text: string, id: string): HTMLButtonElement {
    const button = document.createElement('button');
    button.id = `${id}-button`;
    button.textContent = text;
    button.style.cssText = `
      padding: 10px 16px;
      background: rgba(65, 59, 107, 0.8);
      color: #e0d6ff;
      border: 1px solid rgba(157, 139, 255, 0.3);
      border-radius: 6px;
      font-family: 'Inter', sans-serif;
      font-size: 14px;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.2s ease;
      backdrop-filter: blur(10px);
    `;

    button.addEventListener('mouseenter', () => {
      button.style.background = 'rgba(157, 139, 255, 0.8)';
      button.style.borderColor = '#9d8bff';
    });

    button.addEventListener('mouseleave', () => {
      button.style.background = 'rgba(65, 59, 107, 0.8)';
      button.style.borderColor = 'rgba(157, 139, 255, 0.3)';
    });

    return button;
  }

  /**
   * 创建记忆碎片收集册
   */
  private createMemoriesPanel(): void {
    const leftSidebar = this.uiElements.get('leftSidebar');
    if (!leftSidebar) return;

    const memoriesContainer = document.createElement('div');
    memoriesContainer.id = 'memories-panel';
    memoriesContainer.style.cssText = `
      pointer-events: auto;
      height: 100%;
      overflow-y: auto;
      padding: 20px;
      display: none;
    `;

    // 标题栏
    const titleBar = document.createElement('div');
    titleBar.style.cssText = `
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 20px;
      padding-bottom: 12px;
      border-bottom: 1px solid rgba(157, 139, 255, 0.2);
    `;

    const title = document.createElement('h3');
    title.style.cssText = `
      font-family: 'Noto Serif SC', serif;
      font-size: 18px;
      font-weight: 600;
      color: #9d8bff;
      margin: 0;
    `;
    title.textContent = '记忆碎片';

    const closeBtn = document.createElement('button');
    closeBtn.style.cssText = `
      width: 24px;
      height: 24px;
      border: none;
      background: transparent;
      color: #b8a9ff;
      cursor: pointer;
      border-radius: 4px;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s ease;
    `;
    closeBtn.innerHTML = '✕';
    closeBtn.addEventListener('click', () => {
      this.toggleLeftSidebar(false);
    });

    titleBar.appendChild(title);
    titleBar.appendChild(closeBtn);

    // 筛选栏
    const filterBar = document.createElement('div');
    filterBar.style.cssText = `
      display: flex;
      gap: 8px;
      margin-bottom: 20px;
    `;

    const searchInput = document.createElement('input');
    searchInput.type = 'text';
    searchInput.placeholder = '搜索记忆...';
    searchInput.style.cssText = `
      flex: 1;
      padding: 8px 12px;
      background: rgba(26, 16, 41, 0.8);
      border: 1px solid rgba(157, 139, 255, 0.3);
      border-radius: 6px;
      color: #e0d6ff;
      font-size: 14px;
      outline: none;
      transition: border-color 0.2s ease;
    `;
    searchInput.addEventListener('focus', () => {
      searchInput.style.borderColor = '#9d8bff';
    });
    searchInput.addEventListener('blur', () => {
      searchInput.style.borderColor = 'rgba(157, 139, 255, 0.3)';
    });

    const filterSelect = document.createElement('select');
    filterSelect.style.cssText = `
      padding: 8px 12px;
      background: rgba(26, 16, 41, 0.8);
      border: 1px solid rgba(157, 139, 255, 0.3);
      border-radius: 6px;
      color: #e0d6ff;
      font-size: 14px;
      outline: none;
      cursor: pointer;
    `;
    filterSelect.innerHTML = `
      <option value="all">全部</option>
      <option value="balanced">平衡结局</option>
      <option value="challenging">挑战结局</option>
      <option value="transformative">转变结局</option>
      <option value="harmonious">和谐结局</option>
    `;

    filterBar.appendChild(searchInput);
    filterBar.appendChild(filterSelect);

    // 记忆网格
    const memoriesGrid = document.createElement('div');
    memoriesGrid.id = 'memories-grid';
    memoriesGrid.style.cssText = `
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
      gap: 16px;
      margin-bottom: 20px;
    `;

    // 统计信息
    const statsBar = document.createElement('div');
    statsBar.style.cssText = `
      padding: 16px;
      background: rgba(26, 16, 41, 0.6);
      border-radius: 8px;
      margin-top: 20px;
    `;

    statsBar.innerHTML = `
      <div style="font-size: 12px; color: #b8a9ff; margin-bottom: 8px;">总计</div>
      <div style="display: flex; gap: 16px;">
        <div>
          <div style="font-size: 20px; font-weight: 600; color: #9d8bff;">0</div>
          <div style="font-size: 11px; color: #b8a9ff;">记忆总数</div>
        </div>
        <div>
          <div style="font-size: 20px; font-weight: 600; color: #ffd700;">0</div>
          <div style="font-size: 11px; color: #b8a9ff;">碎片收集</div>
        </div>
      </div>
    `;

    memoriesContainer.appendChild(titleBar);
    memoriesContainer.appendChild(filterBar);
    memoriesContainer.appendChild(memoriesGrid);
    memoriesContainer.appendChild(statsBar);

    leftSidebar.appendChild(memoriesContainer);
    this.uiElements.set('memoriesPanel', memoriesContainer);
  }

  /**
   * 创建设置面板
   */
  private createSettingsPanel(): void {
    const rightPanel = this.uiElements.get('rightPanel');
    if (!rightPanel) return;

    const settingsContainer = document.createElement('div');
    settingsContainer.id = 'settings-panel';
    settingsContainer.style.cssText = `
      pointer-events: auto;
      height: 100%;
      overflow-y: auto;
      padding: 20px;
      display: none;
    `;

    // 标题栏
    const titleBar = document.createElement('div');
    titleBar.style.cssText = `
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 24px;
      padding-bottom: 12px;
      border-bottom: 1px solid rgba(157, 139, 255, 0.2);
    `;

    const title = document.createElement('h3');
    title.style.cssText = `
      font-family: 'Noto Serif SC', serif;
      font-size: 18px;
      font-weight: 600;
      color: #9d8bff;
      margin: 0;
    `;
    title.textContent = '设置';

    const closeBtn = document.createElement('button');
    closeBtn.style.cssText = `
      width: 24px;
      height: 24px;
      border: none;
      background: transparent;
      color: #b8a9ff;
      cursor: pointer;
      border-radius: 4px;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s ease;
    `;
    closeBtn.innerHTML = '✕';
    closeBtn.addEventListener('click', () => {
      this.toggleSettingsPanel(false);
    });

    titleBar.appendChild(title);
    titleBar.appendChild(closeBtn);

    // 设置组
    const audioGroup = this.createSettingGroup('音频设置');
    audioGroup.appendChild(this.createSettingToggle('音效开关', true));
    audioGroup.appendChild(this.createSettingSlider('音量', 80));
    audioGroup.appendChild(this.createSettingToggle('语音合成', true));

    const visualGroup = this.createSettingGroup('视觉设置');
    visualGroup.appendChild(this.createSettingSelect('渲染质量', ['高', '中', '低'], '中'));
    visualGroup.appendChild(this.createSettingToggle('粒子效果', true));
    visualGroup.appendChild(this.createSettingToggle('后处理效果', true));

    const privacyGroup = this.createSettingGroup('隐私设置');
    privacyGroup.appendChild(this.createSettingToggle('保存占卜记录', true));

    settingsContainer.appendChild(titleBar);
    settingsContainer.appendChild(audioGroup);
    settingsContainer.appendChild(visualGroup);
    settingsContainer.appendChild(privacyGroup);

    // 保存按钮
    const saveButton = this.createButton('保存设置', 'save-settings');
    saveButton.style.marginTop = '20px';
    saveButton.style.width = '100%';
    saveButton.addEventListener('click', () => {
      this.onSaveSettings();
    });
    settingsContainer.appendChild(saveButton);

    rightPanel.appendChild(settingsContainer);
    this.uiElements.set('settingsPanel', settingsContainer);
  }

  /**
   * 切换设置面板
   */
  private toggleSettingsPanel(show?: boolean): void {
    const rightPanel = this.uiElements.get('rightPanel');
    const settingsPanel = this.uiElements.get('settingsPanel');
    const controlPanel = document.getElementById('control-panel');

    if (!rightPanel || !settingsPanel) return;

    const isMobile = window.innerWidth < 768;
    const shouldShow = show !== undefined ? show : settingsPanel.style.display !== 'block';

    if (shouldShow) {
      // 显示设置面板
      settingsPanel.style.display = 'block';
      rightPanel.style.transform = 'translateX(0)';

      // 如果是移动端，隐藏控制面板
      if (isMobile && controlPanel) {
        controlPanel.style.display = 'none';
      }
    } else {
      // 隐藏设置面板
      settingsPanel.style.display = 'none';
      rightPanel.style.transform = 'translateX(100%)';

      // 如果是移动端，恢复控制面板
      if (isMobile && controlPanel) {
        controlPanel.style.display = 'flex';
      }
    }

    console.log(`设置面板 ${shouldShow ? '显示' : '隐藏'}`);
  }

  /**
   * 创建设置组
   */
  private createSettingGroup(title: string): HTMLDivElement {
    const group = document.createElement('div');
    group.style.cssText = `
      margin-bottom: 24px;
    `;

    const groupTitle = document.createElement('h4');
    groupTitle.style.cssText = `
      font-family: 'Noto Serif SC', serif;
      font-size: 14px;
      font-weight: 500;
      color: #b8a9ff;
      margin: 0 0 16px 0;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    `;
    groupTitle.textContent = title;

    group.appendChild(groupTitle);
    return group;
  }

  /**
   * 创建设置开关
   */
  private createSettingToggle(label: string, checked: boolean): HTMLDivElement {
    const setting = document.createElement('div');
    setting.style.cssText = `
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
    `;

    const labelEl = document.createElement('span');
    labelEl.style.cssText = `
      color: #e0d6ff;
      font-size: 14px;
    `;
    labelEl.textContent = label;

    const toggle = document.createElement('button');
    toggle.className = 'setting-toggle';
    toggle.style.cssText = `
      width: 44px;
      height: 24px;
      border-radius: 12px;
      background: ${checked ? '#9d8bff' : 'rgba(65, 59, 107, 0.8)'};
      border: none;
      position: relative;
      cursor: pointer;
      transition: background 0.3s ease;
    `;

    const knob = document.createElement('div');
    knob.style.cssText = `
      position: absolute;
      width: 20px;
      height: 20px;
      border-radius: 50%;
      background: white;
      top: 2px;
      left: ${checked ? '22px' : '2px'};
      transition: left 0.3s ease;
    `;
    toggle.appendChild(knob);

    toggle.addEventListener('click', () => {
      const newChecked = !checked;
      toggle.style.background = newChecked ? '#9d8bff' : 'rgba(65, 59, 107, 0.8)';
      knob.style.left = newChecked ? '22px' : '2px';
    });

    setting.appendChild(labelEl);
    setting.appendChild(toggle);
    return setting;
  }

  /**
   * 创建设置滑块
   */
  private createSettingSlider(label: string, value: number): HTMLDivElement {
    const setting = document.createElement('div');
    setting.style.cssText = `
      margin-bottom: 12px;
    `;

    const labelEl = document.createElement('div');
    labelEl.style.cssText = `
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 8px;
    `;
    labelEl.innerHTML = `
      <span style="color: #e0d6ff; font-size: 14px;">${label}</span>
      <span style="color: #9d8bff; font-size: 14px; font-weight: 500;">${value}%</span>
    `;

    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = '0';
    slider.max = '100';
    slider.value = value.toString();
    slider.style.cssText = `
      width: 100%;
      height: 4px;
      background: rgba(157, 139, 255, 0.2);
      border-radius: 2px;
      outline: none;
      -webkit-appearance: none;
    `;
    slider.addEventListener('input', (e) => {
      const target = e.target as HTMLInputElement;
      if (target) {
        (labelEl.lastChild as HTMLElement).textContent = `${target.value}%`;
      }
    });

    setting.appendChild(labelEl);
    setting.appendChild(slider);
    return setting;
  }

  /**
   * 创建设置下拉框
   */
  private createSettingSelect(label: string, options: string[], value: string): HTMLDivElement {
    const setting = document.createElement('div');
    setting.style.cssText = `
      margin-bottom: 12px;
    `;

    const labelEl = document.createElement('span');
    labelEl.style.cssText = `
      display: block;
      color: #e0d6ff;
      font-size: 14px;
      margin-bottom: 8px;
    `;
    labelEl.textContent = label;

    const select = document.createElement('select');
    select.style.cssText = `
      width: 100%;
      padding: 8px 12px;
      background: rgba(26, 16, 41, 0.8);
      border: 1px solid rgba(157, 139, 255, 0.3);
      border-radius: 6px;
      color: #e0d6ff;
      font-size: 14px;
      outline: none;
      cursor: pointer;
    `;
    select.innerHTML = options.map(opt =>
      `<option value="${opt}" ${opt === value ? 'selected' : ''}>${opt}</option>`
    ).join('');

    setting.appendChild(labelEl);
    setting.appendChild(select);
    return setting;
  }

  /**
   * 添加记忆碎片到收集册
   */
  addMemoryFragment(memory: {
    id: string;
    date: Date;
    cards: string[];
    interpretation: string;
    outcomeType: string;
    isSaved: boolean;
  }): void {
    const memoriesGrid = document.getElementById('memories-grid');
    if (!memoriesGrid) return;

    const memoryCard = document.createElement('div');
    memoryCard.className = 'memory-card';
    memoryCard.style.cssText = `
      background: rgba(26, 16, 41, 0.8);
      border: 1px solid rgba(157, 139, 255, 0.3);
      border-radius: 12px;
      padding: 16px;
      cursor: pointer;
      transition: all 0.3s ease;
      position: relative;
      overflow: hidden;
    `;

    // 成就标记
    if (memory.isSaved) {
      const badge = document.createElement('div');
      badge.style.cssText = `
        position: absolute;
        top: 8px;
        right: 8px;
        width: 32px;
        height: 32px;
        background: rgba(255, 215, 0, 0.2);
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 16px;
      `;
      badge.textContent = '✨';
      memoryCard.appendChild(badge);
    }

    // 日期
    const date = document.createElement('div');
    date.style.cssText = `
      font-size: 12px;
      color: #b8a9ff;
      margin-bottom: 8px;
    `;
    date.textContent = new Date(typeof memory.date === 'number' ? memory.date : new Date()).toLocaleDateString('zh-CN');

    // 卡牌概览
    const cardsPreview = document.createElement('div');
    cardsPreview.style.cssText = `
      display: flex;
      gap: 4px;
      margin-bottom: 12px;
    `;
    memory.cards.forEach(card => {
      const cardMini = document.createElement('div');
      cardMini.style.cssText = `
        width: 24px;
        height: 36px;
        background: linear-gradient(135deg, #9d8bff, #413b6b);
        border-radius: 2px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 10px;
        color: white;
        transform: rotate(-5deg);
      `;
      cardMini.textContent = card.substring(0, 2);
      cardsPreview.appendChild(cardMini);
    });

    // 结局类型
    const outcomeLabel = document.createElement('div');
    outcomeLabel.style.cssText = `
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-bottom: 4px;
    `;

    const outcomeColors = {
      balanced: '#4caf50',
      challenging: '#ff9800',
      transformative: '#9c27b0',
      harmonious: '#2196f3'
    };
    outcomeLabel.style.color = outcomeColors[memory.outcomeType as keyof typeof outcomeColors] || '#b8a9ff';
    outcomeLabel.textContent = this.getOutcomeTypeLabel(memory.outcomeType);

    // 摘要
    const summary = document.createElement('div');
    summary.style.cssText = `
      font-size: 12px;
      color: #e0d6ff;
      line-height: 1.4;
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
      overflow: hidden;
    `;
    summary.textContent = memory.interpretation.substring(0, 50) + '...';

    memoryCard.appendChild(date);
    memoryCard.appendChild(cardsPreview);
    memoryCard.appendChild(outcomeLabel);
    memoryCard.appendChild(summary);

    memoryCard.addEventListener('click', () => {
      this.onMemoryClick(memory);
    });

    memoryCard.addEventListener('mouseenter', () => {
      memoryCard.style.borderColor = '#9d8bff';
      memoryCard.style.transform = 'translateY(-2px)';
      memoryCard.style.boxShadow = '0 8px 24px rgba(157, 139, 255, 0.3)';
    });

    memoryCard.addEventListener('mouseleave', () => {
      memoryCard.style.borderColor = 'rgba(157, 139, 255, 0.3)';
      memoryCard.style.transform = 'translateY(0)';
      memoryCard.style.boxShadow = 'none';
    });

    memoriesGrid.appendChild(memoryCard);
  }

  /**
   * 获取结局类型标签
   */
  private getOutcomeTypeLabel(type: string): string {
    const labels = {
      balanced: '平衡',
      challenging: '挑战',
      transformative: '转变',
      harmonious: '和谐'
    };
    return labels[type as keyof typeof labels] || type;
  }

  /**
   * 保存设置按钮点击
   */
  private onSaveSettings(): void {
    console.log('保存设置');
    this.showMessage('设置已保存');
  }

  /**
   * 点击记忆碎片
   */
  private onMemoryClick(memory: any): void {
    console.log('查看记忆:', memory);
    // TODO: 实现记忆详情查看
  }

  /**
   * 创建对话界面
   */
  private createDialogueInterface(): void {
    const bottomPanel = this.uiElements.get('bottomPanel');
    if (!bottomPanel) return;

    const dialogueContainer = document.createElement('div');
    dialogueContainer.id = 'dialogue-container';
    dialogueContainer.style.cssText = `
      pointer-events: auto;
      background: rgba(42, 27, 61, 0.9);
      border: 1px solid rgba(157, 139, 255, 0.3);
      border-radius: 12px;
      padding: 20px;
      padding-bottom: 70px; /* 留出输入框的空间 */
      backdrop-filter: blur(10px);
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4);
      width: 100%;
      height: 100%;
      box-sizing: border-box;
      overflow: hidden;
    `;

    // 对话标题 - 已移除，专注于干净对话框

    // 对话内容
    const dialogueContent = document.createElement('div');
    dialogueContent.id = 'dialogue-content';
    dialogueContent.style.cssText = `
      font-family: 'Noto Serif SC', serif;
      font-size: 16px;
      line-height: 1.6;
      color: #e0d6ff;
      min-height: 0;
      overflow-y: auto;
      padding-bottom: 60px;
      height:190px;
    `;
    dialogueContent.innerHTML = `<p style="opacity: 0.8; font-style: italic;">点击牌桌开始占卜...</p>`;

    // 输入区域
    const inputArea = document.createElement('div');
    inputArea.style.cssText = `
      display: flex;
      gap: 10px;
      position: fixed;
      bottom: 0;
      left: 0;
      right: 0;
      padding: 10px;
      box-shadow: 0 -2px 5px rgba(0,0,0,0.1);
      z-index: 1000;
      background: rgba(42, 27, 61, 0.9);
      pointer-events: auto;
    `;

    const inputField = document.createElement('input');
    inputField.id = 'dialogue-input';
    inputField.type = 'text';
    inputField.placeholder = '发送消息...';
    inputField.style.cssText = `
      flex: 1;
      padding: 12px 16px;
      background: rgba(26, 16, 41, 0.8);
      border: 1px solid rgba(157, 139, 255, 0.3);
      border-radius: 6px;
      color: #e0d6ff;
      font-family: 'Inter', sans-serif;
      font-size: 14px;
      outline: none;
      transition: border-color 0.2s ease;
    `;

    inputField.addEventListener('focus', () => {
      inputField.style.borderColor = '#9d8bff';
    });

    inputField.addEventListener('blur', () => {
      inputField.style.borderColor = 'rgba(157, 139, 255, 0.3)';
    });

    // 添加回车键发送支持
    inputField.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        sendButton.click(); // 触发发送按钮点击事件
      }
    });

    const sendButton = this.createButton('发送', 'send-dialogue');
    sendButton.style.padding = '12px 20px';

    // 添加发送按钮点击事件监听器
    sendButton.addEventListener('click', async () => {
      const inputValue = inputField.value.trim();
      if (!inputValue) return;

      const dialogueContent = document.getElementById('dialogue-content');
      if (!dialogueContent) return;

      // 显示用户消息
      const userMessage = document.createElement('p');
      userMessage.textContent = `你: ${inputValue}`;
      userMessage.style.marginBottom = '8px';
      userMessage.style.color = '#b8a9ff';
      dialogueContent.appendChild(userMessage);

      // 将用户消息添加到历史记录
      const userAIMessage: AIMessage = {
        id: Date.now().toString(),
        role: 'user',
        content: inputValue,
        timestamp: Date.now(),
      };
      this.dialogueHistory.push(userAIMessage);

      // 显示AI回复占位符（流式输出容器）
      const aiMessageContainer = document.createElement('div');
      aiMessageContainer.style.marginBottom = '8px';
      aiMessageContainer.style.display = 'flex';
      aiMessageContainer.style.alignItems = 'flex-start';
      aiMessageContainer.style.gap = '8px';

      // 头像占位符（圆形，后面用实际头像资源替换）
      const avatarPlaceholder = document.createElement('div');
      avatarPlaceholder.style.width = '32px';
      avatarPlaceholder.style.height = '32px';
      avatarPlaceholder.style.borderRadius = '50%';
      avatarPlaceholder.style.backgroundColor = '#9d8bff';
      avatarPlaceholder.style.flexShrink = '0';
      avatarPlaceholder.style.display = 'flex';
      avatarPlaceholder.style.alignItems = 'center';
      avatarPlaceholder.style.justifyContent = 'center';
      avatarPlaceholder.style.color = '#ffffff';
      avatarPlaceholder.style.fontSize = '12px';
      avatarPlaceholder.textContent = '黑';
      avatarPlaceholder.title = '黑天鹅';

      // 消息内容容器
      const messageContentContainer = document.createElement('div');
      messageContentContainer.style.flex = '1';
      messageContentContainer.style.color = '#9d8bff';

      const aiMessagePrefix = document.createElement('span');
      aiMessagePrefix.textContent = '黑天鹅: ';
      aiMessagePrefix.style.fontWeight = '500';

      const aiMessageContent = document.createElement('span');
      aiMessageContent.textContent = '正在思考...';
      aiMessageContent.style.fontStyle = 'italic';
      aiMessageContent.id = 'ai-response-content';

      messageContentContainer.appendChild(aiMessagePrefix);
      messageContentContainer.appendChild(aiMessageContent);

      aiMessageContainer.appendChild(avatarPlaceholder);
      aiMessageContainer.appendChild(messageContentContainer);
      dialogueContent.appendChild(aiMessageContainer);

      // 滚动到底部
      dialogueContent.scrollTop = dialogueContent.scrollHeight;

      // 清空输入框
      inputField.value = '';

      try {
        // 使用流式聊天服务生成回复
        const response = await this.chatService.generateStreamingChatResponse(
          this.dialogueHistory,
          (_chunk, fullMessage) => {
            // 实时更新AI回复内容
            aiMessageContent.textContent = fullMessage;
            aiMessageContent.style.fontStyle = 'normal';

            // 每次有新内容时滚动到底部
            dialogueContent.scrollTop = dialogueContent.scrollHeight;
          },
          {
            temperature: 0.8,
            maxTokens: 500,
            stream: true,
          }
        );

        // 将AI回复添加到历史记录
        this.dialogueHistory.push(response);

        console.log('AI回复生成完成:', response.content.substring(0, 100) + '...');
      } catch (error) {
        console.error('AI回复生成失败:', error);
        aiMessageContent.textContent = '抱歉，我暂时无法回复。请稍后再试。';
        aiMessageContent.style.fontStyle = 'normal';
        aiMessageContent.style.color = '#ff6b6b';
      }
    });

    inputArea.appendChild(inputField);
    inputArea.appendChild(sendButton);

    dialogueContainer.appendChild(dialogueContent);

    bottomPanel.appendChild(dialogueContainer);
    bottomPanel.appendChild(inputArea);
    this.uiElements.set('dialogueContainer', dialogueContainer);

    console.log('✓ 对话界面已创建');
  }

  /**
   * 处理TTS播放图标点击
   */
  private handleTTSPlayClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    const playIcon = target.closest('.tts-play-icon') as HTMLElement;

    if (!playIcon) {
      return;
    }

    event.stopPropagation();
    const sentenceId = playIcon.dataset.sentenceId;
    const sentenceElement = document.querySelector(`.tts-sentence[data-sentence-id="${sentenceId}"]`) as HTMLElement;

    if (!sentenceId || !sentenceElement) {
      console.error('找不到句子元素:', sentenceId);
      return;
    }

    const sentenceText = sentenceElement.dataset.sentenceText || sentenceElement.textContent?.replace('▶️', '').trim() || '';
    if (!sentenceText) {
      console.error('句子文本为空');
      return;
    }

    console.log('播放句子:', sentenceText.substring(0, 50) + '...');
    this.playSentenceAudio(sentenceId, sentenceText, sentenceElement);
  }

  /**
   * 播放句子音频
   */
  private async playSentenceAudio(sentenceId: string, sentenceText: string, sentenceElement: HTMLElement): Promise<void> {
    // 停止当前播放
    this.stopCurrentPlayback();

    // 更新播放状态
    this.updatePlaybackUI(sentenceElement, true);

    try {
      // 检查是否有缓存的音频URL
      let audioUrl = this.sentenceAudioMap.get(sentenceId);

      if (!audioUrl) {
        // 生成音频
        const ttsResponse = await this.ttsService.generateSpeech(
          {
            text: sentenceText,
            temperature: 0.8,
            topP: 0.8,
          },
          (progress) => {
            console.log('TTS进度:', progress.message);
          }
        );

        if (!ttsResponse.success || !ttsResponse.audioUrl) {
          throw new Error(ttsResponse.error || '音频生成失败');
        }

        audioUrl = ttsResponse.audioUrl;
        this.sentenceAudioMap.set(sentenceId, audioUrl);
      }

      // 创建音频元素并播放
      this.audioElement = new Audio(audioUrl);
      this.currentlyPlayingId = sentenceId;

      this.audioElement.addEventListener('ended', () => {
        this.updatePlaybackUI(sentenceElement, false);
        this.currentlyPlayingId = null;
      });

      this.audioElement.addEventListener('error', (error) => {
        console.error('音频播放错误:', error);
        this.updatePlaybackUI(sentenceElement, false);
        this.currentlyPlayingId = null;
      });

      const playPromise = this.audioElement.play();
      if (playPromise !== undefined) {
        playPromise.catch(error => {
          console.error('音频播放失败:', error);
          this.updatePlaybackUI(sentenceElement, false);
          this.currentlyPlayingId = null;
        });
      }

    } catch (error) {
      console.error('播放句子音频失败:', error);
      this.updatePlaybackUI(sentenceElement, false);
      // 显示错误提示
      this.showTemporaryMessage(sentenceElement, '语音生成失败', 2000);
    }
  }

  /**
   * 停止当前播放
   */
  private stopCurrentPlayback(): void {
    if (this.audioElement) {
      this.audioElement.pause();
      this.audioElement.currentTime = 0;

      // 移除所有事件监听器
      this.audioElement.src = '';
      this.audioElement = null;
    }

    // 更新之前播放的句子UI
    if (this.currentlyPlayingId) {
      const previousElement = document.querySelector(`.tts-sentence[data-sentence-id="${this.currentlyPlayingId}"]`) as HTMLElement;
      if (previousElement) {
        this.updatePlaybackUI(previousElement, false);
      }
      this.currentlyPlayingId = null;
    }
  }

  /**
   * 更新播放UI状态
   */
  private updatePlaybackUI(sentenceElement: HTMLElement, isPlaying: boolean): void {
    const playIcon = sentenceElement.querySelector('.tts-play-icon') as HTMLElement;
    if (!playIcon) return;

    if (isPlaying) {
      playIcon.textContent = '⏸️';
      playIcon.title = '暂停';
      sentenceElement.classList.add('playing');
      playIcon.classList.add('playing');
    } else {
      playIcon.textContent = '▶️';
      playIcon.title = '播放语音';
      sentenceElement.classList.remove('playing');
      playIcon.classList.remove('playing');
    }
  }

  /**
   * 显示临时消息
   */
  private showTemporaryMessage(element: HTMLElement, message: string, duration: number): void {
    const originalTitle = element.title;
    element.title = message;

    setTimeout(() => {
      if (element.title === message) {
        element.title = originalTitle;
      }
    }, duration);
  }

  /**
   * 绑定事件监听器
   */
  private bindEventListeners(): void {
    // 监听状态变化
    if (this._stateManager) {
      this._stateManager.addStateChangeListener((newState, oldState) => {
        this.onStateChange(newState, oldState);
      });
    }

    // 监听键盘事件
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        this.onEscapePress();
      }
    });

    // 监听TTS播放图标点击（使用事件委托）
    document.addEventListener('click', (event) => {
      this.handleTTSPlayClick(event);
    });

    // 触摸优化 - 防止双击缩放
    this.preventDoubleTapZoom();

    // 检测触摸设备并应用优化
    if (this.isTouchDevice()) {
      this.applyTouchOptimizations();
    }

    // 监听窗口大小变化
    window.addEventListener('resize', () => {
      this.onResize();
      this.updateResponsiveLayout();
    });

    // 初始响应式布局
    this.updateResponsiveLayout();

    console.log('✓ 事件监听器已绑定');
  }

  /**
   * 更新响应式布局
   */
  private updateResponsiveLayout(): void {
    const isMobile = window.innerWidth < 768;
    const menuButton = this.uiElements.get('mobileMenuButton');
    const controlPanel = this.uiElements.get('controlPanel');
    const desktopControlButtons = this.uiElements.get('desktopControlButtons');
    const overlay = this.uiElements.get('mobileOverlay');
    const menuPanel = this.uiElements.get('mobileMenuPanel');

    if (menuButton) {
      menuButton.style.display = isMobile ? 'flex' : 'none';
    }

    if (desktopControlButtons) {
      desktopControlButtons.style.display = isMobile ? 'none' : 'flex';
    }

    // 控制面板始终保持隐藏（现在使用状态栏按钮）
    if (controlPanel) {
      controlPanel.style.display = 'none';
    }

    // 在桌面端强制关闭移动端菜单
    if (!isMobile && overlay && overlay.style.display !== 'none' && menuPanel) {
      this.toggleMobileMenu(false);
    }

    console.log(`✓ 响应式布局已更新: ${isMobile ? '移动端' : '桌面端'}`);
  }

  /**
   * 检测是否为触摸设备
   */
  private isTouchDevice(): boolean {
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  }

  /**
   * 应用触摸设备优化
   */
  private applyTouchOptimizations(): void {
    // 添加触摸优化类到body
    document.body.classList.add('touch-device');

    // 禁用用户选择以改善滑动体验
    document.body.style.userSelect = 'none';

    // 使用字符串索引设置webkit前缀属性
    (document.body.style as any)['-webkit-user-select'] = 'none';
    (document.body.style as any)['-webkit-touch-callout'] = 'none';

    console.log('✓ 触摸优化已应用');
  }

  /**
   * 防止双击缩放
   */
  private preventDoubleTapZoom(): void {
    let lastTouchEnd = 0;
    document.addEventListener('touchend', (event) => {
      const now = Date.now();
      if (now - lastTouchEnd <= 300) {
        event.preventDefault();
      }
      lastTouchEnd = now;
    }, false);
  }

  /**
   * 处理状态变化
   */
  private onStateChange(newState: AppState, _oldState: AppState | null): void {
    console.log(`UI收到状态变化: ${newState}`);

    // 根据状态更新UI
    switch (newState) {
      case AppState.IDLE:
        this.hideAllScreens();
        break;
      case AppState.GREETING:
        this.showGreetingScreen();
        break;
      case AppState.CARD_SELECTION:
        this.showCardSelectionScreen();
        break;
      case AppState.DIVINATION:
        this.showDivinationScreen();
        break;
      case AppState.DIALOGUE:
        this.showDialogue();
        break;
      case AppState.COMPLETED:
        this.showCompletionScreen();
        break;
      case AppState.ERROR:
        this.showErrorScreen();
        break;
    }
  }

  /**
   * 更新UI
   */
  update(_deltaTime: number): void {
    // 更新UI动画和状态
    // TODO: 实现UI动画更新
  }

  /**
   * 处理窗口大小变化
   */
  onResize(): void {
    const isMobile = window.innerWidth < 768;
    const isTablet = window.innerWidth >= 768 && window.innerWidth < 1024;

    // 调整UI布局以适应新窗口大小
    const bottomPanel = this.uiElements.get('bottomPanel');
    if (bottomPanel) {
      if (isMobile) {
        // 移动端：调整底部面板高度
        bottomPanel.style.height = '160px';
      } else if (isTablet) {
        // 平板端
        bottomPanel.style.height = '200px';
      } else {
        // 桌面端：恢复默认高度
        bottomPanel.style.height = '220px';
      }
    }

    // 调整侧边栏宽度
    const leftSidebar = this.uiElements.get('leftSidebar');
    const rightPanel = this.uiElements.get('rightPanel');

    if (isMobile) {
      if (leftSidebar) leftSidebar.style.width = '100%';
      if (rightPanel) rightPanel.style.width = '100%';
    } else if (isTablet) {
      if (leftSidebar) leftSidebar.style.width = '240px';
      if (rightPanel) rightPanel.style.width = '280px';
    } else {
      if (leftSidebar) leftSidebar.style.width = '280px';
      if (rightPanel) rightPanel.style.width = '320px';
    }
  }

  /**
   * 设置按钮点击事件
   */
  private onSettingsClick(): void {
    console.log('设置按钮被点击');
    this.toggleSettingsPanel();
  }

  /**
   * 帮助按钮点击事件
   */
  private onHelpClick(): void {
    console.log('帮助按钮被点击');
    this.showMessage('点击牌桌上的卡牌进行占卜。选择三张牌后，黑天鹅会为你解读命运。');
  }

  /**
   * 重新开始按钮点击事件
   */
  private onRestartClick(): void {
    console.log('重新开始按钮被点击');
    if (confirm('确定要重新开始占卜吗？当前进度将会丢失。')) {
      window.location.reload();
    }
  }

  /**
   * ESC键按下事件
   */
  private onEscapePress(): void {
    console.log('ESC键被按下');
    // TODO: 实现退出或暂停功能
  }

  /**
   * 显示消息
   */
  private showMessage(message: string): void {
    const statusText = document.getElementById('status-text');
    if (statusText) {
      const originalText = statusText.textContent;
      statusText.textContent = message;

      // 3秒后恢复原文本
      setTimeout(() => {
        statusText.textContent = originalText;
      }, 3000);
    }
  }

  /**
   * 显示对话界面
   */
  showDialogue(): void {
    console.log('UI: showDialogue 被调用');
    const dialogueContainer = this.uiElements.get('dialogueContainer');
    if (dialogueContainer) {
      dialogueContainer.style.display = 'block';

      // 如果有占卜解读结果，显示它
      const session = this._stateManager.getCurrentSession();
      console.log('UI: 当前会话:', session);
      if (session && session.interpretation) {
        console.log('UI: 找到解读内容，长度:', session.interpretation.length);
        this.setDialogueContent(session.interpretation);
      } else {
        console.log('UI: 没有解读内容或会话');
      }
    }
  }

  /**
   * 隐藏对话界面
   */
  hideDialogue(): void {
    const dialogueContainer = this.uiElements.get('dialogueContainer');
    if (dialogueContainer) {
      dialogueContainer.style.display = 'none';
    }
  }

  /**
   * 设置对话内容
   */
  setDialogueContent(content: string): void {
    const dialogueContent = document.getElementById('dialogue-content');
    if (dialogueContent) {
      // 创建黑天鹅格式的消息
      const messageContainer = document.createElement('div');
      messageContainer.style.marginBottom = '8px';
      messageContainer.style.display = 'flex';
      messageContainer.style.alignItems = 'flex-start';
      messageContainer.style.gap = '8px';

      // 头像占位符
      const avatarPlaceholder = document.createElement('div');
      avatarPlaceholder.style.width = '32px';
      avatarPlaceholder.style.height = '32px';
      avatarPlaceholder.style.borderRadius = '50%';
      avatarPlaceholder.style.backgroundColor = '#9d8bff';
      avatarPlaceholder.style.flexShrink = '0';
      avatarPlaceholder.style.display = 'flex';
      avatarPlaceholder.style.alignItems = 'center';
      avatarPlaceholder.style.justifyContent = 'center';
      avatarPlaceholder.style.color = '#ffffff';
      avatarPlaceholder.style.fontSize = '12px';
      avatarPlaceholder.textContent = '黑';
      avatarPlaceholder.title = '黑天鹅';

      // 消息内容容器
      const messageContentContainer = document.createElement('div');
      messageContentContainer.style.flex = '1';
      messageContentContainer.style.color = '#9d8bff';

      const prefixSpan = document.createElement('span');
      prefixSpan.textContent = '黑天鹅: ';
      prefixSpan.style.fontWeight = '500';

      const contentSpan = document.createElement('span');
      contentSpan.innerHTML = this.formatInterpretationContent(content);

      messageContentContainer.appendChild(prefixSpan);
      messageContentContainer.appendChild(contentSpan);

      messageContainer.appendChild(avatarPlaceholder);
      messageContainer.appendChild(messageContentContainer);

      // 清空原有内容并添加新消息
      dialogueContent.innerHTML = '';
      dialogueContent.appendChild(messageContainer);
    }
  }

  /**
   * 隐藏所有屏幕
   */
  private hideAllScreens(): void {
    // 隐藏所有叠加层内容
    const centerOverlay = this.uiElements.get('centerOverlay');
    if (centerOverlay) {
      centerOverlay.innerHTML = '';
    }

    // 隐藏对话界面
    this.hideDialogue();

    // 隐藏左右面板
    this.toggleLeftSidebar(false);
    this.toggleRightPanel(false);
  }

  /**
   * 显示欢迎界面
   */
  private showGreetingScreen(): void {
    this.hideAllScreens();
    this.updateStatus('欢迎来到记忆殿堂');

    const centerOverlay = this.uiElements.get('centerOverlay');
    if (!centerOverlay) return;

    const greetingScreen = document.createElement('div');
    greetingScreen.id = 'greeting-screen';
    greetingScreen.style.cssText = `
      pointer-events: auto;
      background: rgba(42, 27, 61, 0.95);
      border: 1px solid rgba(157, 139, 255, 0.4);
      border-radius: 16px;
      padding: 40px;
      max-width: 600px;
      text-align: center;
      backdrop-filter: blur(20px);
      box-shadow: 0 12px 48px rgba(0, 0, 0, 0.5);
      animation: fadeIn 0.5s ease-out;
    `;

    greetingScreen.innerHTML = `
      <div style="
        width: 80px;
        height: 80px;
        border-radius: 50%;
        background: linear-gradient(135deg, #9d8bff, #413b6b);
        display: flex;
        align-items: center;
        justify-content: center;
        color: white;
        font-size: 40px;
        margin: 0 auto 24px;
        box-shadow: 0 0 30px rgba(157, 139, 255, 0.5);
      ">🦢</div>
      <h2 style="
        font-family: 'Noto Serif SC', serif;
        font-size: 28px;
        font-weight: 600;
        color: #9d8bff;
        margin-bottom: 16px;
      ">欢迎来到记忆殿堂</h2>
      <p style="
        font-family: 'Noto Serif SC', serif;
        font-size: 16px;
        line-height: 1.8;
        color: #e0d6ff;
        margin-bottom: 32px;
      ">
        我是黑天鹅，一位忆庭的忆者。<br><br>
        在这片被遗忘的记忆海洋中，塔罗是命运的灯塔。<br>
        随意抽出三张牌，让我为你解读那些被尘封的命运...
      </p>
      <div class="greeting-actions" style="
        display: flex;
        gap: 16px;
        justify-content: center;
        flex-wrap: wrap;
      "></div>
    `;

    // 开始按钮
    const startButton = this.createButton('开始占卜', 'start-divination');
    startButton.style.padding = '14px 32px';
    startButton.style.fontSize = '16px';
    startButton.addEventListener('click', () => {
      this.onStartDivination();
    });

    const actionsDiv = greetingScreen.querySelector('.greeting-actions') as HTMLElement;
    actionsDiv.appendChild(startButton);

    // 查看记忆碎片按钮
    const memoryButton = this.createButton('记忆碎片', 'view-memories');
    memoryButton.style.padding = '14px 32px';
    memoryButton.style.fontSize = '16px';
    memoryButton.addEventListener('click', () => {
      this.onShowMemories();
    });
    actionsDiv.appendChild(memoryButton);

    centerOverlay.appendChild(greetingScreen);
    this.uiElements.set('greetingScreen', greetingScreen);
  }

  /**
   * 显示选牌引导界面
   */
  private showCardSelectionScreen(): void {
    this.hideAllScreens();
    this.updateStatus('请选择三张塔罗牌');

    const centerOverlay = this.uiElements.get('centerOverlay');
    if (!centerOverlay) return;

    const selectionGuide = document.createElement('div');
    selectionGuide.id = 'selection-guide';
    selectionGuide.style.cssText = `
      pointer-events: none;
      text-align: center;
      animation: fadeIn 0.3s ease-out;
    `;

    selectionGuide.innerHTML = `
      <div style="
        background: rgba(42, 27, 61, 0.9);
        border: 1px solid rgba(157, 139, 255, 0.3);
        border-radius: 12px;
        padding: 20px 32px;
        backdrop-filter: blur(10px);
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4);
      ">
        <h3 style="
          font-family: 'Noto Serif SC', serif;
          font-size: 20px;
          color: #9d8bff;
          margin-bottom: 12px;
        ">请选择三张牌</h3>
        <p style="
          font-size: 14px;
          color: #b8a9ff;
          margin: 0;
        ">
          从牌堆中随意选择三张牌，<br>它们将代表你的过去、现在和未来
        </p>
        <div style="
          margin-top: 16px;
          display: flex;
          justify-content: center;
          gap: 12px;
        " class="selection-indicators"></div>
      </div>
    `;

    // 添加选择指示器
    const indicatorsDiv = selectionGuide.querySelector('.selection-indicators') as HTMLElement;
    for (let i = 0; i < 3; i++) {
      const indicator = document.createElement('div');
      indicator.className = 'selection-indicator';
      indicator.style.cssText = `
        width: 24px;
        height: 24px;
        border-radius: 50%;
        border: 2px solid rgba(157, 139, 255, 0.3);
        background: transparent;
        transition: all 0.3s ease;
      `;
      indicatorsDiv.appendChild(indicator);
    }

    centerOverlay.appendChild(selectionGuide);
    this.uiElements.set('selectionGuide', selectionGuide);
  }

  /**
   * 更新选牌指示器
   */
  updateSelectionIndicator(count: number): void {
    const indicators = document.querySelectorAll('.selection-indicator');
    indicators.forEach((indicator, index) => {
      if (index < count) {
        (indicator as HTMLElement).style.background = 'linear-gradient(135deg, #9d8bff, #413b6b)';
        (indicator as HTMLElement).style.borderColor = '#9d8bff';
        (indicator as HTMLElement).style.boxShadow = '0 0 10px rgba(157, 139, 255, 0.5)';
      } else {
        (indicator as HTMLElement).style.background = 'transparent';
        (indicator as HTMLElement).style.borderColor = 'rgba(157, 139, 255, 0.3)';
        (indicator as HTMLElement).style.boxShadow = 'none';
      }
    });
  }

  /**
   * 显示占卜解读界面
   */
  private showDivinationScreen(): void {
    this.hideAllScreens();
    this.updateStatus('正在解读命运...');
    this.showDialogue();
    // 开始流式显示解读
    this.startStreamingInterpretation();
  }

  /**
   * 开始流式显示解读
   */
  private async startStreamingInterpretation(): Promise<void> {
    const session = this._stateManager.getCurrentSession();
    if (!session) {
      console.error('没有活跃的会话，无法显示解读');
      return;
    }

    console.log('UI: 开始流式显示解读');

    // 初始化流式显示容器
    this.initializeStreamingMessage();

    try {
      await this.divinationService.initialize();
      await this.divinationService.generateStreamingInterpretation(
        session.cardSpread as any,
        {
          onChunk: (_chunk, fullContent) => {
            this.updateStreamingContent(fullContent);
          },
          onWorldviewReady: (analysis) => {
            console.log('UI: 世界观分析已就绪', analysis);
            // 显示命途推荐可视化
            this.showFateRecommendation(analysis);
          },
          onComplete: (result) => {
            console.log('UI: 流式解读完成');
            this.finishStreamingMessage();

            // 更新会话中的数据
            const session = this._stateManager.getCurrentSession();
            if (session) {
              // 保存完整解读到会话
              (session as any).interpretation = this.getFullInterpretationFromDialogue();
            }

            // 更新世界观分析
            this._stateManager.setWorldviewAnalysis(result.worldviewAnalysis);

            // 保存占卜记录和生成记忆碎片
            this.saveDivinationRecordAndGenerateFragments();
          },
          onError: (error) => {
            console.warn('UI: 流式解读遇到错误（已降级）:', error);
          }
        }
      );
    } catch (error) {
      console.error('UI: 流式解读启动失败:', error);
      this.setDialogueContent('抱歉，命运的丝线有些混乱...请稍后再试。');
    }
  }

  /**
   * 初始化流式消息显示
   */
  private initializeStreamingMessage(): void {
    const dialogueContent = document.getElementById('dialogue-content');
    if (!dialogueContent) return;

    // 清空原有内容
    dialogueContent.innerHTML = '';

    // 创建消息容器
    const messageContainer = document.createElement('div');
    messageContainer.style.marginBottom = '8px';
    messageContainer.style.display = 'flex';
    messageContainer.style.alignItems = 'flex-start';
    messageContainer.style.gap = '8px';

    // 头像占位符
    const avatarPlaceholder = document.createElement('div');
    avatarPlaceholder.style.width = '32px';
    avatarPlaceholder.style.height = '32px';
    avatarPlaceholder.style.borderRadius = '50%';
    avatarPlaceholder.style.backgroundColor = '#9d8bff';
    avatarPlaceholder.style.flexShrink = '0';
    avatarPlaceholder.style.display = 'flex';
    avatarPlaceholder.style.alignItems = 'center';
    avatarPlaceholder.style.justifyContent = 'center';
    avatarPlaceholder.style.color = '#ffffff';
    avatarPlaceholder.style.fontSize = '12px';
    avatarPlaceholder.textContent = '鹅';
    avatarPlaceholder.title = '黑天鹅';

    // 消息内容容器
    const messageContentContainer = document.createElement('div');
    messageContentContainer.style.flex = '1';
    messageContentContainer.style.color = '#9d8bff';

    const prefixSpan = document.createElement('span');
    prefixSpan.textContent = '黑天鹅: ';
    prefixSpan.style.fontWeight = '500';

    const contentSpan = document.createElement('span');
    contentSpan.textContent = '忆庭之镜正在凝视你的命运...';
    contentSpan.style.fontStyle = 'italic';

    messageContentContainer.appendChild(prefixSpan);
    messageContentContainer.appendChild(contentSpan);

    messageContainer.appendChild(avatarPlaceholder);
    messageContainer.appendChild(messageContentContainer);
    dialogueContent.appendChild(messageContainer);

    this.currentStreamingContent = contentSpan;
    this.isFirstSegment = true;
  }

  /**
   * 格式化解读内容，为分段标题添加样式，并为句子添加播放图标
   */
  private formatInterpretationContent(content: string): string {
    // 使用正则表达式匹配分段标题，例如：【过去】、【现在】等
    // 将标题包装在带有样式的span标签中
    const formattedContent = content.replace(
      /【([^】]+)】/g,
      '<span style="color: #ffd700; font-weight: 600; margin-top: 16px; display: block;">【$1】</span>'
    );

    // 将内容拆分为句子（中文标点分隔）
    const sentences = this.splitIntoSentences(formattedContent);

    // 为每个句子添加播放图标
    const sentencesWithIcons = sentences.map(sentence => {
      if (sentence.trim() === '') return '';

      // 检查是否是分段标题（已经格式化过）
      if (sentence.includes('【') && sentence.includes('】')) {
        return sentence;
      }

      // 为普通句子添加播放图标
      const sentenceId = this.generateSentenceId(sentence);
      return `
        <span class="tts-sentence" data-sentence-id="${sentenceId}" data-sentence-text="${this.escapeHtml(sentence)}">
          ${sentence}
          <span class="tts-play-icon" data-sentence-id="${sentenceId}" title="播放语音">
            ▶️
          </span>
        </span>
      `;
    });

    // 合并句子，用空格分隔
    return sentencesWithIcons.join(' ');
  }

  /**
   * 将文本拆分为句子
   */
  private splitIntoSentences(text: string): string[] {
    // 中文句子分隔符：句号、感叹号、问号、分号、冒号、省略号
    const sentenceDelimiters = /([。！？；：]|\.{3,})/g;

    // 在分隔符处分割，但保留分隔符
    const parts = text.split(sentenceDelimiters);
    const sentences: string[] = [];

    for (let i = 0; i < parts.length; i += 2) {
      const sentence = parts[i];
      const delimiter = i + 1 < parts.length ? parts[i + 1] : '';

      if (sentence && sentence.trim()) {
        sentences.push(sentence + delimiter);
      } else if (delimiter && delimiter.trim()) {
        // 处理连续分隔符的情况
        sentences.push(delimiter);
      }
    }

    return sentences;
  }

  /**
   * 生成句子ID
   */
  private generateSentenceId(sentence: string): string {
    // 使用句子内容的哈希作为ID
    let hash = 0;
    for (let i = 0; i < sentence.length; i++) {
      const char = sentence.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // 转换为32位整数
    }
    return `sentence_${Math.abs(hash).toString(36)}_${Date.now().toString(36)}`;
  }

  /**
   * 转义HTML特殊字符
   */
  private escapeHtml(text: string): string {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  /**
   * 检查内容是否包含分段标题
   */
  private containsSegmentTitle(content: string): boolean {
    return /【([^】]+)】/.test(content);
  }

  /**
   * 提取内容中的分段标题（第一个）
   */
  private extractSegmentTitle(content: string): string | null {
    const match = content.match(/【([^】]+)】/);
    return match ? match[1] : null;
  }

  /**
   * 添加消息到历史记录
   */
  private addMessageToHistory(content: string, role: 'user' | 'assistant' | 'system'): void {
    const message: AIMessage = {
      id: Date.now().toString(36) + Math.random().toString(36).substr(2),
      role,
      content,
      timestamp: Date.now(),
    };
    this.dialogueHistory.push(message);
    // 可选：更新状态管理器中的会话消息
    const session = this._stateManager.getCurrentSession();
    if (session) {
      // 假设状态管理器有更新消息的方法，这里暂不实现
    }
  }

  /**
   * 创建新的流式消息容器
   */
  private createNewStreamingMessage(): void {
    const dialogueContent = document.getElementById('dialogue-content');
    if (!dialogueContent) return;

    // 创建消息容器
    const messageContainer = document.createElement('div');
    messageContainer.style.marginBottom = '8px';
    messageContainer.style.display = 'flex';
    messageContainer.style.alignItems = 'flex-start';
    messageContainer.style.gap = '8px';

    // 头像占位符
    const avatarPlaceholder = document.createElement('div');
    avatarPlaceholder.style.width = '32px';
    avatarPlaceholder.style.height = '32px';
    avatarPlaceholder.style.borderRadius = '50%';
    avatarPlaceholder.style.backgroundColor = '#9d8bff';
    avatarPlaceholder.style.flexShrink = '0';
    avatarPlaceholder.style.display = 'flex';
    avatarPlaceholder.style.alignItems = 'center';
    avatarPlaceholder.style.justifyContent = 'center';
    avatarPlaceholder.style.color = '#ffffff';
    avatarPlaceholder.style.fontSize = '12px';
    avatarPlaceholder.textContent = '黑';
    avatarPlaceholder.title = '黑天鹅';

    // 消息内容容器
    const messageContentContainer = document.createElement('div');
    messageContentContainer.style.flex = '1';
    messageContentContainer.style.color = '#9d8bff';

    const prefixSpan = document.createElement('span');
    prefixSpan.textContent = '黑天鹅: ';
    prefixSpan.style.fontWeight = '500';

    const contentSpan = document.createElement('span');
    contentSpan.textContent = ''; // 初始为空

    messageContentContainer.appendChild(prefixSpan);
    messageContentContainer.appendChild(contentSpan);

    messageContainer.appendChild(avatarPlaceholder);
    messageContainer.appendChild(messageContentContainer);
    dialogueContent.appendChild(messageContainer);

    this.currentStreamingContent = contentSpan;
  }

  /**
   * 更新流式内容
   */
  private updateStreamingContent(content: string): void {
    // 忽略空内容（例如清空操作）
    if (!content.trim()) {
      return;
    }

    const hasSegmentTitle = this.containsSegmentTitle(content);

    // 确保当前流式消息内容存在
    if (!this.currentStreamingContent) {
      this.createNewStreamingMessage();
    }

    // 处理分段标题逻辑
    if (hasSegmentTitle) {
      if (this.isFirstSegment) {
        // 第一个分段，更新现有消息
        const contentElement = this.currentStreamingContent!;
        contentElement.innerHTML = this.formatInterpretationContent(content);
        contentElement.style.fontStyle = 'normal';
        this.isFirstSegment = false;
      } else {
        // 后续分段，创建新消息
        this.createNewStreamingMessage();
        const newContentElement = this.currentStreamingContent!;
        newContentElement.innerHTML = this.formatInterpretationContent(content);
        newContentElement.style.fontStyle = 'normal';
      }
    } else {
      // 没有分段标题的内容（同一分段内的后续流式更新）
      const contentElement = this.currentStreamingContent!;
      contentElement.innerHTML = this.formatInterpretationContent(content);
      contentElement.style.fontStyle = 'normal';
    }

    // 滚动到底部
    const dialogueContent = document.getElementById('dialogue-content');
    if (dialogueContent) {
      dialogueContent.scrollTop = dialogueContent.scrollHeight;
    }
  }

  /**
   * 完成流式消息
   */
  private finishStreamingMessage(): void {
    if (this.currentStreamingContent) {
      this.currentStreamingContent.style.fontStyle = 'normal';
    }
    this.currentStreamingContent = null;
  }

  /**
   * 保存占卜记录和生成记忆碎片
   */
  private async saveDivinationRecordAndGenerateFragments(): Promise<void> {
    const session = this._stateManager.getCurrentSession();
    if (!session) {
      console.warn('没有活跃的会话，无法保存占卜记录');
      return;
    }

    try {
      console.log('开始保存占卜记录...');

      // 收集完整的解读内容
      const fullInterpretation = this.getFullInterpretationFromDialogue();

      // 1. 创建占卜记录
      const divinationRecord: DivinationRecord = {
        id: `record_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        sessionId: session.id,
        createdAt: session.createdAt,
        cardSpread: session.cardSpread.map((card, index) => ({
          cardId: card.cardId,
          isReversed: card.isReversed,
          position: card.position,
          selectedAt: (card as any).selectedAt || Date.now() - (session.cardSpread.length - index) * 1000
        })),
        interpretation: fullInterpretation,
        isFavorite: false,
        tags: [],
      };

      // 2. 保存占卜记录
      await this.storageService.saveDivinationRecord(divinationRecord);
      console.log('占卜记录已保存:', divinationRecord.id);

      // 3. 生成记忆碎片
      const fragments = this.generateMemoryFragments(divinationRecord);

      // 4. 保存记忆碎片
      for (const fragment of fragments) {
        await this.storageService.saveMemoryFragment(fragment);
        console.log('记忆碎片已保存:', fragment.id);
      }

      // 5. 更新UI显示新的记忆碎片
      this.updateMemoriesPanel();

      // 6. 显示保存成功提示
      this.showTemporarySaveNotification();

    } catch (error) {
      console.error('保存占卜记录失败:', error);
    }
  }

  /**
   * 从对话内容中获取完整的解读
   */
  private getFullInterpretationFromDialogue(): string {
    const dialogueContent = document.getElementById('dialogue-content');
    if (!dialogueContent) return '';

    // 提取所有黑天鹅的消息内容
    const messages = dialogueContent.querySelectorAll('.tts-sentence');
    let fullText = '';

    messages.forEach((element) => {
      const sentenceText = (element as HTMLElement).dataset.sentenceText;
      if (sentenceText) {
        fullText += sentenceText + ' ';
      }
    });

    return fullText.trim();
  }

  /**
   * 从占卜记录生成记忆碎片
   */
  private generateMemoryFragments(record: DivinationRecord): MemoryFragment[] {
    const fragments: MemoryFragment[] = [];
    const baseTime = Date.now();

    // 获取卡牌名称
    const cardNames = record.cardSpread.map(card => {
      const tarotCard = getTarotCardById(card.cardId);
      return tarotCard ? (card.isReversed ? `逆位${tarotCard.name}` : `正位${tarotCard.name}`) : `卡牌${card.cardId}`;
    });

    // 1. 洞见碎片 - 基于牌阵的核心洞见
    fragments.push({
      id: `fragment_insight_${record.id}`,
      recordId: record.id,
      type: 'insight',
      content: `本次占卜的牌阵：${cardNames.join('、')}。命运的丝线交织出独特的图景...`,
      discoveredAt: baseTime,
      isRead: false,
    });

    // 2. 指引碎片 - 基于解读的指引
    if (record.interpretation.length > 0) {
      // 提取解读的前50个字作为指引
      const guidanceText = record.interpretation.substring(0, 50) + '...';
      fragments.push({
        id: `fragment_guidance_${record.id}`,
        recordId: record.id,
        type: 'guidance',
        content: guidanceText,
        discoveredAt: baseTime + 100,
        isRead: false,
      });
    }

    // 3. 反思碎片 - 鼓励用户反思
    fragments.push({
      id: `fragment_reflection_${record.id}`,
      recordId: record.id,
      type: 'reflection',
      content: '这次占卜让你想到了什么？命运的答案往往就在你心中。',
      discoveredAt: baseTime + 200,
      isRead: false,
    });

    return fragments;
  }

  /**
   * 更新记忆碎片面板 - 从存储加载并显示所有记录
   */
  private async updateMemoriesPanel(): Promise<void> {
    console.log('更新记忆碎片面板');

    const memoriesGrid = document.getElementById('memories-grid');
    if (!memoriesGrid) return;

    // 清空当前显示
    memoriesGrid.innerHTML = '';

    try {
      // 从存储加载所有占卜记录
      const records = await this.storageService.getRecordsByDate(20, true);

      for (const record of records) {
        // 为每条记录创建一个记忆卡片
        this.addDivinationRecordToMemories(record);
      }

      // 更新统计信息
      this.updateMemoriesStats(records.length);

    } catch (error) {
      console.error('加载记忆碎片失败:', error);
    }
  }

  /**
   * 添加占卜记录到记忆面板
   */
  private addDivinationRecordToMemories(record: DivinationRecord): void {
    const memoriesGrid = document.getElementById('memories-grid');
    if (!memoriesGrid) return;

    // 获取卡牌名称
    const cardNames = record.cardSpread.map(card => {
      const tarotCard = getTarotCardById(card.cardId);
      return tarotCard ? (card.isReversed ? `逆位${tarotCard.name}` : `正位${tarotCard.name}`) : `卡牌${card.cardId}`;
    });

    const memoryCard = document.createElement('div');
    memoryCard.style.cssText = `
      background: rgba(42, 27, 61, 0.9);
      border: 1px solid rgba(157, 139, 255, 0.3);
      border-radius: 12px;
      padding: 16px;
      cursor: pointer;
      transition: all 0.3s ease;
      pointer-events: auto;
    `;

    memoryCard.addEventListener('mouseenter', () => {
      memoryCard.style.borderColor = 'rgba(157, 139, 255, 0.6)';
      memoryCard.style.transform = 'translateY(-2px)';
      memoryCard.style.boxShadow = '0 4px 12px rgba(157, 139, 255, 0.2)';
    });

    memoryCard.addEventListener('mouseleave', () => {
      memoryCard.style.borderColor = 'rgba(157, 139, 255, 0.3)';
      memoryCard.style.transform = 'translateY(0)';
      memoryCard.style.boxShadow = 'none';
    });

    // 日期
    const date = document.createElement('div');
    date.style.cssText = `
      font-size: 12px;
      color: #b8a9ff;
      margin-bottom: 8px;
    `;
    date.textContent = new Date(record.createdAt).toLocaleDateString('zh-CN');

    // 卡牌预览
    const cardsPreview = document.createElement('div');
    cardsPreview.style.cssText = `
      font-size: 13px;
      color: #e0d6ff;
      margin-bottom: 8px;
      font-weight: 500;
    `;
    cardsPreview.textContent = cardNames.join(' · ');

    // 解读摘要
    const summary = document.createElement('div');
    summary.style.cssText = `
      font-size: 12px;
      color: #b8a9ff;
      line-height: 1.5;
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
      overflow: hidden;
    `;
    summary.textContent = record.interpretation.substring(0, 80) + '...';

    memoryCard.appendChild(date);
    memoryCard.appendChild(cardsPreview);
    memoryCard.appendChild(summary);

    memoriesGrid.appendChild(memoryCard);
  }

  /**
   * 更新记忆统计信息
   */
  private updateMemoriesStats(recordCount: number): void {
    const statsBar = document.querySelector('#memories-panel > div:last-child');
    if (!statsBar) return;

    statsBar.innerHTML = `
      <div style="font-size: 12px; color: #b8a9ff; margin-bottom: 8px;">总计</div>
      <div style="display: flex; gap: 16px;">
        <div>
          <div style="font-size: 20px; font-weight: 600; color: #9d8bff;">${recordCount}</div>
          <div style="font-size: 11px; color: #b8a9ff;">占卜记录</div>
        </div>
        <div>
          <div style="font-size: 20px; font-weight: 600; color: #ffd700;">${recordCount * 3}</div>
          <div style="font-size: 11px; color: #b8a9ff;">记忆碎片</div>
        </div>
      </div>
    `;
  }

  /**
   * 显示临时保存成功通知
   */
  private showTemporarySaveNotification(): void {
    const notification = document.createElement('div');
    notification.style.cssText = `
      position: fixed;
      top: 80px;
      left: 50%;
      transform: translateX(-50%);
      background: rgba(157, 139, 255, 0.9);
      color: white;
      padding: 12px 24px;
      border-radius: 8px;
      font-size: 14px;
      z-index: 100;
      animation: fadeInOut 2s ease-in-out;
      pointer-events: none;
    `;
    notification.textContent = '占卜记录已保存，记忆碎片已收集！';

    // 添加动画
    const style = document.createElement('style');
    style.textContent = `
      @keyframes fadeInOut {
        0% { opacity: 0; transform: translateX(-50%) translateY(-10px); }
        20% { opacity: 1; transform: translateX(-50%) translateY(0); }
        80% { opacity: 1; transform: translateX(-50%) translateY(0); }
        100% { opacity: 0; transform: translateX(-50%) translateY(-10px); }
      }
    `;
    document.head.appendChild(style);

    document.body.appendChild(notification);

    setTimeout(() => {
      notification.remove();
      style.remove();
    }, 2000);
  }

  /**
   * 显示命途推荐可视化
   * @param worldviewAnalysis 世界观分析结果
   */
  private showFateRecommendation(worldviewAnalysis: any): void {
    console.log('显示命途推荐可视化:', worldviewAnalysis);

    // 如果已有弹窗，先移除
    this.closeFateRecommendation();

    // 创建遮罩层
    const overlay = document.createElement('div');
    overlay.id = 'fate-recommendation-overlay';
    overlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0, 0, 0, 0.7);
      backdrop-filter: blur(4px);
      z-index: 90;
      display: flex;
      align-items: flex-start;
      justify-content: center;
      padding-top: 60px;
      opacity: 0;
      transition: opacity 0.3s ease;
    `;
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        this.closeFateRecommendation();
      }
    });

    // 创建弹窗容器
    const popupContainer = document.createElement('div');
    popupContainer.id = 'fate-recommendation-popup';
    popupContainer.style.cssText = `
      position: relative;
      background: rgba(42, 27, 61, 0.98);
      border: 1px solid rgba(157, 139, 255, 0.4);
      border-radius: 16px;
      width: 90%;
      max-width: 600px;
      max-height: 70vh;
      overflow-y: auto;
      backdrop-filter: blur(20px);
      box-shadow: 0 12px 48px rgba(0, 0, 0, 0.5);
      animation: slideInDown 0.4s ease-out;
      pointer-events: auto;
    `;

    // 标题栏
    const titleBar = document.createElement('div');
    titleBar.style.cssText = `
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 20px;
      border-bottom: 1px solid rgba(157, 139, 255, 0.2);
    `;

    const title = document.createElement('h3');
    title.textContent = '命运的指引·命途推荐';
    title.style.cssText = `
      font-family: 'Noto Serif SC', serif;
      font-size: 20px;
      font-weight: 600;
      color: #9d8bff;
      margin: 0;
    `;

    const closeButton = document.createElement('button');
    closeButton.innerHTML = '✕';
    closeButton.style.cssText = `
      width: 32px;
      height: 32px;
      border: none;
      border-radius: 50%;
      background: rgba(157, 139, 255, 0.2);
      color: #9d8bff;
      font-size: 16px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s ease;
    `;
    closeButton.addEventListener('mouseenter', () => {
      closeButton.style.background = 'rgba(157, 139, 255, 0.4)';
    });
    closeButton.addEventListener('mouseleave', () => {
      closeButton.style.background = 'rgba(157, 139, 255, 0.2)';
    });
    closeButton.addEventListener('click', () => {
      this.closeFateRecommendation();
    });

    titleBar.appendChild(title);
    titleBar.appendChild(closeButton);

    // 内容区域
    const contentContainer = document.createElement('div');
    contentContainer.style.cssText = `
      padding: 20px;
    `;

    // 创建推荐容器
    const recommendationContainer = document.createElement('div');
    recommendationContainer.className = 'fate-recommendation-container';

    // 命途分析结果可视化
    const fateAnalysis = worldviewAnalysis.fateAnalysis;
    if (fateAnalysis) {
      // 主要命途展示
      const primaryFate = fateAnalysis.primary;
      if (primaryFate) {
        const primaryContainer = this.createFatePathCard(primaryFate, '主要命途', true);
        recommendationContainer.appendChild(primaryContainer);
      }

      // 次要命途展示
      if (fateAnalysis.secondary && fateAnalysis.secondary.score > 0) {
        const secondaryContainer = this.createFatePathCard(fateAnalysis.secondary, '次要命途', false);
        recommendationContainer.appendChild(secondaryContainer);
      }

      // 置信度指示器
      const confidenceContainer = this.createConfidenceIndicator(fateAnalysis.confidence);
      recommendationContainer.appendChild(confidenceContainer);
    }

    // 星神引用
    const aeons = worldviewAnalysis.aeons;
    if (aeons && aeons.length > 0) {
      const aeonsContainer = this.createAeonsSection(aeons);
      recommendationContainer.appendChild(aeonsContainer);
    }

    // 结局分类
    const ending = worldviewAnalysis.ending;
    if (ending) {
      const endingContainer = this.createEndingSection(ending);
      recommendationContainer.appendChild(endingContainer);
    }

    contentContainer.appendChild(recommendationContainer);
    popupContainer.appendChild(titleBar);
    popupContainer.appendChild(contentContainer);
    overlay.appendChild(popupContainer);
    document.body.appendChild(overlay);

    // 淡入显示
    requestAnimationFrame(() => {
      overlay.style.opacity = '1';
    });

    // 添加动画样式
    const style = document.createElement('style');
    style.textContent = `
      @keyframes slideInDown {
        from {
          opacity: 0;
          transform: translateY(-20px);
        }
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }
    `;
    document.head.appendChild(style);

    // 保存引用以便关闭
    this.uiElements.set('fateRecommendationOverlay', overlay);
    this.uiElements.set('fateRecommendationPopup', popupContainer);
  }

  /**
   * 关闭命途推荐弹窗
   */
  private closeFateRecommendation(): void {
    const overlay = this.uiElements.get('fateRecommendationOverlay');
    const popup = this.uiElements.get('fateRecommendationPopup');

    if (overlay) {
      overlay.style.opacity = '0';
      setTimeout(() => {
        if (overlay.parentNode) {
          overlay.parentNode.removeChild(overlay);
        }
      }, 300);
      this.uiElements.delete('fateRecommendationOverlay');
    }

    if (popup) {
      this.uiElements.delete('fateRecommendationPopup');
    }
  }

  /**
   * 创建命途卡片
   */
  private createFatePathCard(fatePathScore: any, label: string, isPrimary: boolean): HTMLElement {
    const container = document.createElement('div');
    container.style.cssText = `
      background: rgba(42, 27, 61, 0.6);
      border-radius: 8px;
      padding: 12px;
      margin-bottom: 12px;
      border-left: 4px solid ${isPrimary ? '#ffd700' : '#9d8bff'};
    `;

    // 标签
    const labelElement = document.createElement('div');
    labelElement.textContent = label;
    labelElement.style.cssText = `
      font-size: 12px;
      color: ${isPrimary ? '#ffd700' : '#9d8bff'};
      margin-bottom: 4px;
      font-weight: 500;
      letter-spacing: 0.5px;
    `;
    container.appendChild(labelElement);

    // 命途名称和得分
    const nameRow = document.createElement('div');
    nameRow.style.cssText = `
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 8px;
    `;

    const nameElement = document.createElement('div');
    // 这里需要从fatePathScore.path获取命途名称，暂时使用path
    const fatePathName = this.getFatePathChineseName(fatePathScore.path);
    nameElement.textContent = fatePathName;
    nameElement.style.cssText = `
      font-size: 16px;
      font-weight: 600;
      color: #e0d6ff;
    `;

    const scoreElement = document.createElement('div');
    scoreElement.textContent = `${fatePathScore.score}分`;
    scoreElement.style.cssText = `
      font-size: 14px;
      font-weight: 600;
      color: ${isPrimary ? '#ffd700' : '#9d8bff'};
      background: rgba(0, 0, 0, 0.3);
      padding: 2px 8px;
      border-radius: 10px;
    `;

    nameRow.appendChild(nameElement);
    nameRow.appendChild(scoreElement);
    container.appendChild(nameRow);

    // 进度条
    const progressContainer = document.createElement('div');
    progressContainer.style.cssText = `
      height: 6px;
      background: rgba(255, 255, 255, 0.1);
      border-radius: 3px;
      overflow: hidden;
      margin-bottom: 8px;
    `;

    const progressBar = document.createElement('div');
    progressBar.style.cssText = `
      height: 100%;
      width: ${fatePathScore.score}%;
      background: ${isPrimary ? 'linear-gradient(90deg, #ffd700, #ffa500)' : 'linear-gradient(90deg, #9d8bff, #6d5acf)'};
      border-radius: 3px;
      transition: width 0.5s ease;
    `;
    progressContainer.appendChild(progressBar);
    container.appendChild(progressContainer);

    return container;
  }

  /**
   * 创建置信度指示器
   */
  private createConfidenceIndicator(confidence: number): HTMLElement {
    const container = document.createElement('div');
    container.style.cssText = `
      background: rgba(42, 27, 61, 0.6);
      border-radius: 8px;
      padding: 12px;
      margin-bottom: 12px;
      border-left: 4px solid #32CD32;
    `;

    const labelElement = document.createElement('div');
    labelElement.textContent = '分析置信度';
    labelElement.style.cssText = `
      font-size: 12px;
      color: #32CD32;
      margin-bottom: 4px;
      font-weight: 500;
    `;
    container.appendChild(labelElement);

    const confidencePercent = Math.round(confidence * 100);
    const confidenceElement = document.createElement('div');
    confidenceElement.textContent = `${confidencePercent}%`;
    confidenceElement.style.cssText = `
      font-size: 20px;
      font-weight: 600;
      color: #e0d6ff;
      text-align: center;
      margin-bottom: 8px;
    `;
    container.appendChild(confidenceElement);

    // 进度条
    const progressContainer = document.createElement('div');
    progressContainer.style.cssText = `
      height: 6px;
      background: rgba(255, 255, 255, 0.1);
      border-radius: 3px;
      overflow: hidden;
    `;

    const progressBar = document.createElement('div');
    progressBar.style.cssText = `
      height: 100%;
      width: ${confidencePercent}%;
      background: linear-gradient(90deg, #32CD32, #228B22);
      border-radius: 3px;
      transition: width 0.5s ease;
    `;
    progressContainer.appendChild(progressBar);
    container.appendChild(progressContainer);

    return container;
  }

  /**
   * 创建星神引用部分
   */
  private createAeonsSection(aeons: any[]): HTMLElement {
    const container = document.createElement('div');
    container.style.cssText = `
      background: rgba(42, 27, 61, 0.6);
      border-radius: 8px;
      padding: 12px;
      margin-bottom: 12px;
      border-left: 4px solid #00BFFF;
    `;

    const labelElement = document.createElement('div');
    labelElement.textContent = '相关星神';
    labelElement.style.cssText = `
      font-size: 12px;
      color: #00BFFF;
      margin-bottom: 8px;
      font-weight: 500;
    `;
    container.appendChild(labelElement);

    // 星神列表
    aeons.forEach((aeon, index) => {
      const aeonElement = document.createElement('div');
      aeonElement.style.cssText = `
        background: rgba(0, 0, 0, 0.2);
        border-radius: 6px;
        padding: 8px;
        margin-bottom: ${index < aeons.length - 1 ? '8px' : '0'};
      `;

      const nameRow = document.createElement('div');
      nameRow.style.cssText = `
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 4px;
      `;

      const nameElement = document.createElement('div');
      nameElement.textContent = aeon.name || '未知星神';
      nameElement.style.cssText = `
        font-size: 14px;
        font-weight: 600;
        color: #e0d6ff;
      `;

      const conceptElement = document.createElement('div');
      conceptElement.textContent = aeon.concept || '';
      conceptElement.style.cssText = `
        font-size: 11px;
        color: #00BFFF;
        background: rgba(0, 191, 255, 0.1);
        padding: 2px 6px;
        border-radius: 8px;
      `;

      nameRow.appendChild(nameElement);
      nameRow.appendChild(conceptElement);
      aeonElement.appendChild(nameRow);

      if (aeon.description) {
        const descElement = document.createElement('div');
        descElement.textContent = aeon.description;
        descElement.style.cssText = `
          font-size: 11px;
          color: rgba(224, 214, 255, 0.7);
          line-height: 1.4;
          margin-top: 4px;
        `;
        aeonElement.appendChild(descElement);
      }

      container.appendChild(aeonElement);
    });

    return container;
  }

  /**
   * 创建结局分类部分
   */
  private createEndingSection(ending: any): HTMLElement {
    const container = document.createElement('div');
    container.style.cssText = `
      background: rgba(42, 27, 61, 0.6);
      border-radius: 8px;
      padding: 12px;
      margin-bottom: 12px;
      border-left: 4px solid #FF69B4;
    `;

    const labelElement = document.createElement('div');
    labelElement.textContent = '结局倾向';
    labelElement.style.cssText = `
      font-size: 12px;
      color: #FF69B4;
      margin-bottom: 8px;
      font-weight: 500;
    `;
    container.appendChild(labelElement);

    const nameRow = document.createElement('div');
    nameRow.style.cssText = `
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 8px;
    `;

    const nameElement = document.createElement('div');
    const endingName = this.getEndingChineseName(ending.type);
    nameElement.textContent = endingName;
    nameElement.style.cssText = `
      font-size: 16px;
      font-weight: 600;
      color: #e0d6ff;
    `;

    const confidencePercent = Math.round(ending.confidence * 100);
    const confidenceElement = document.createElement('div');
    confidenceElement.textContent = `${confidencePercent}%置信度`;
    confidenceElement.style.cssText = `
      font-size: 12px;
      color: #FF69B4;
      background: rgba(255, 105, 180, 0.1);
      padding: 2px 8px;
      border-radius: 10px;
    `;

    nameRow.appendChild(nameElement);
    nameRow.appendChild(confidenceElement);
    container.appendChild(nameRow);

    // 显示分类依据
    if (ending.reasons && ending.reasons.length > 0) {
      const reasonsTitle = document.createElement('div');
      reasonsTitle.textContent = '分类依据：';
      reasonsTitle.style.cssText = `
        font-size: 11px;
        color: rgba(224, 214, 255, 0.6);
        margin-top: 8px;
        margin-bottom: 4px;
      `;
      container.appendChild(reasonsTitle);

      ending.reasons.forEach((reason: string) => {
        const reasonElement = document.createElement('div');
        reasonElement.textContent = `• ${reason}`;
        reasonElement.style.cssText = `
          font-size: 11px;
          color: rgba(224, 214, 255, 0.7);
          margin-left: 8px;
          line-height: 1.4;
        `;
        container.appendChild(reasonElement);
      });
    }

    return container;
  }

  /**
   * 获取命途中文名称
   */
  private getFatePathChineseName(fatePath: string): string {
    const nameMap: Record<string, string> = {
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
   * 获取结局中文名称
   */
  private getEndingChineseName(endingType: string): string {
    const nameMap: Record<string, string> = {
      balance: '平衡',
      challenge: '挑战',
      transformation: '转变',
      harmony: '和谐'
    };
    return nameMap[endingType] || endingType;
  }

  /**
   * 显示完成界面
   */
  private showCompletionScreen(): void {
    this.hideAllScreens();
    this.updateStatus('占卜完成');

    const centerOverlay = this.uiElements.get('centerOverlay');
    if (!centerOverlay) return;

    const completionScreen = document.createElement('div');
    completionScreen.id = 'completion-screen';
    completionScreen.style.cssText = `
      pointer-events: auto;
      background: rgba(42, 27, 61, 0.95);
      border: 1px solid rgba(157, 139, 255, 0.4);
      border-radius: 16px;
      padding: 40px;
      max-width: 500px;
      text-align: center;
      backdrop-filter: blur(20px);
      box-shadow: 0 12px 48px rgba(0, 0, 0, 0.5);
      animation: fadeIn 0.5s ease-out;
    `;

    completionScreen.innerHTML = `
      <div style="
        font-size: 48px;
        margin-bottom: 16px;
      ">🦢</div>
      <h2 style="
        font-family: 'Noto Serif SC', serif;
        font-size: 24px;
        font-weight: 600;
        color: #9d8bff;
        margin-bottom: 16px;
      ">本次占卜已结束</h2>
      <p style="
        font-family: 'Noto Serif SC', serif;
        font-size: 15px;
        line-height: 1.6;
        color: #e0d6ff;
        margin-bottom: 24px;
      ">
        这段记忆已被收录进记忆殿堂。<br>
        你可以随时回来查看你的命运碎片。
      </p>
      <div class="completion-actions" style="
        display: flex;
        gap: 12px;
        justify-content: center;
        flex-wrap: wrap;
      "></div>
    `;

    // 新占卜按钮
    const newDivinationButton = this.createButton('开始新的占卜', 'new-divination');
    newDivinationButton.addEventListener('click', () => {
      this.onNewDivination();
    });

    const actionsDiv = completionScreen.querySelector('.completion-actions') as HTMLElement;
    actionsDiv.appendChild(newDivinationButton);

    // 查看记忆按钮
    const viewMemoriesButton = this.createButton('查看记忆碎片', 'view-memories-complete');
    viewMemoriesButton.addEventListener('click', () => {
      this.onShowMemories();
    });
    actionsDiv.appendChild(viewMemoriesButton);

    centerOverlay.appendChild(completionScreen);
    this.uiElements.set('completionScreen', completionScreen);
  }

  /**
   * 显示错误界面
   */
  private showErrorScreen(): void {
    this.hideAllScreens();
    this.updateStatus('发生错误');

    const centerOverlay = this.uiElements.get('centerOverlay');
    if (!centerOverlay) return;

    const errorScreen = document.createElement('div');
    errorScreen.id = 'error-screen';
    errorScreen.style.cssText = `
      pointer-events: auto;
      background: rgba(64, 27, 27, 0.95);
      border: 1px solid rgba(244, 67, 54, 0.4);
      border-radius: 16px;
      padding: 40px;
      max-width: 450px;
      text-align: center;
      backdrop-filter: blur(20px);
      box-shadow: 0 12px 48px rgba(0, 0, 0, 0.5);
    `;

    errorScreen.innerHTML = `
      <div style="
        font-size: 48px;
        margin-bottom: 16px;
      ">⚠️</div>
      <h2 style="
        font-family: 'Noto Serif SC', serif;
        font-size: 22px;
        font-weight: 600;
        color: #f44336;
        margin-bottom: 16px;
      ">发生了意外</h2>
      <p style="
        font-family: 'Noto Serif SC', serif;
        font-size: 15px;
        line-height: 1.6;
        color: #ffcdd2;
        margin-bottom: 24px;
      ">
        记忆的流动遇到了障碍。<br>
        请重新开始占卜，或稍后再试。
      </p>
      <div class="error-actions" style="
        display: flex;
        gap: 12px;
        justify-content: center;
        flex-wrap: wrap;
      "></div>
    `;

    const retryButton = this.createButton('重新开始', 'retry-divination');
    retryButton.style.background = 'rgba(244, 67, 54, 0.8)';
    retryButton.style.borderColor = '#f44336';
    retryButton.addEventListener('mouseenter', () => {
      retryButton.style.background = 'rgba(244, 67, 54, 1)';
    });
    retryButton.addEventListener('mouseleave', () => {
      retryButton.style.background = 'rgba(244, 67, 54, 0.8)';
    });
    retryButton.addEventListener('click', () => {
      window.location.reload();
    });

    const actionsDiv = errorScreen.querySelector('.error-actions') as HTMLElement;
    actionsDiv.appendChild(retryButton);

    centerOverlay.appendChild(errorScreen);
    this.uiElements.set('errorScreen', errorScreen);
  }

  /**
   * 更新状态文本
   */
  private updateStatus(text: string): void {
    const statusText = document.getElementById('status-text');
    if (statusText) {
      statusText.textContent = text;
    }
  }

  /**
   * 开始占卜按钮点击
   */
  private onStartDivination(): void {
    console.log('开始占卜');
    if (this._stateManager) {
      this._stateManager.transitionTo(AppState.CARD_SELECTION);
    }
  }

  /**
   * 显示记忆碎片
   */
  private onShowMemories(): void {
    console.log('显示记忆碎片');
    this.toggleLeftSidebar(true);
  }

  /**
   * 开始新的占卜
   */
  private onNewDivination(): void {
    console.log('开始新的占卜');
    if (this._stateManager) {
      this._stateManager.transitionTo(AppState.IDLE);
      setTimeout(() => {
        this._stateManager!.transitionTo(AppState.GREETING);
      }, 500);
    }
  }

  /**
   * 切换左侧边栏
   */
  private toggleLeftSidebar(show: boolean): void {
    const leftSidebar = this.uiElements.get('leftSidebar');
    if (leftSidebar) {
      leftSidebar.style.transform = show ? 'translateX(0)' : 'translateX(-100%)';
    }
  }

  /**
   * 切换右侧面板
   */
  private toggleRightPanel(show: boolean): void {
    const rightPanel = this.uiElements.get('rightPanel');
    if (rightPanel) {
      rightPanel.style.transform = show ? 'translateX(0)' : 'translateX(100%)';
    }
  }

  /**
   * 添加卡牌选择消息到对话
   * @param cardId 卡牌ID
   * @param isReversed 是否逆位
   */
  addCardSelectionMessage(cardId: number, isReversed: boolean): void {
    const card = getTarotCardById(cardId);
    if (!card) {
      console.error(`未找到ID为${cardId}的卡牌`);
      return;
    }

    const cardName = card.name;
    const direction = isReversed ? '逆位' : '正位';
    const message = `选中了${direction}的${cardName}`;

    // 确保对话界面已显示
    this.showDialogue();

    // 创建系统消息
    const systemMessage: AIMessage = {
      id: Date.now().toString(),
      role: 'system',
      content: message,
      timestamp: Date.now(),
    };

    // 添加到对话历史
    this.dialogueHistory.push(systemMessage);

    // 显示在对话框中
    const dialogueContent = document.getElementById('dialogue-content');
    if (dialogueContent) {
      const messageElement = document.createElement('p');
      messageElement.textContent = `系统: ${message}`;
      messageElement.style.marginBottom = '8px';
      messageElement.style.color = '#6d5acf'; // 紫色系统消息
      messageElement.style.fontStyle = 'italic';
      dialogueContent.appendChild(messageElement);

      // 滚动到底部
      dialogueContent.scrollTop = dialogueContent.scrollHeight;
    }

    console.log(`卡牌选择消息已添加: ${message}`);
  }

  /**
   * 销毁UI，清理资源
   */
  destroy(): void {
    // 移除所有UI元素
    this.uiElements.forEach((element) => {
      element.remove();
    });

    this.uiElements.clear();

    console.log('UI管理器已销毁');
  }
}