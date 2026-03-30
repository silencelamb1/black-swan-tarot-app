import './styles/main.css';
import { App } from './core/app';

// 检查WebGL支持
function checkWebGLSupport(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    return !!gl;
  } catch (error) {
    return false;
  }
}

// 初始化应用
async function initApp() {
  // 检查WebGL支持
  if (!checkWebGLSupport()) {
    const errorElement = document.getElementById('webgl-error');
    const loadingScreen = document.querySelector('.loading-screen');

    if (errorElement) {
      errorElement.style.display = 'flex';
    }
    if (loadingScreen) {
      loadingScreen.classList.add('hidden');
    }
    console.error('WebGL is not supported in this browser');
    return;
  }

  // 模拟加载进度
  const progressBar = document.querySelector('.progress-bar') as HTMLElement;
  if (progressBar) {
    let progress = 0;
    const interval = setInterval(() => {
      progress += Math.random() * 10;
      if (progress > 100) {
        progress = 100;
        clearInterval(interval);

        // 加载完成，淡出加载屏幕
        setTimeout(() => {
          const loadingScreen = document.querySelector('.loading-screen');
          if (loadingScreen) {
            loadingScreen.classList.add('fade-out');

            // 完全隐藏加载屏幕并启动应用
            setTimeout(() => {
              loadingScreen.classList.add('hidden');
              startApp();
            }, 500);
          }
        }, 300);
      }
      progressBar.style.width = `${progress}%`;
    }, 100);
  } else {
    // 如果没有进度条，直接启动应用
    setTimeout(startApp, 1000);
  }
}

// 启动应用主逻辑
function startApp() {
  try {
    const app = new App();
    app.initialize();

    // 处理窗口大小变化
    window.addEventListener('resize', () => {
      app.onResize();
    });

    console.log('黑天鹅塔罗牌应用已启动');
  } catch (error) {
    console.error('启动应用时出错:', error);

    // 显示错误提示
    const loadingScreen = document.querySelector('.loading-screen');
    if (loadingScreen) {
      loadingScreen.innerHTML = `
        <div class="loading-content">
          <h1>启动失败</h1>
          <p>应用启动时遇到错误。请刷新页面重试。</p>
          <p>错误信息: ${error instanceof Error ? error.message : '未知错误'}</p>
          <button onclick="location.reload()" style="margin-top: 20px; padding: 10px 20px; background: var(--color-accent); color: white; border: none; border-radius: 4px; cursor: pointer;">
            刷新页面
          </button>
        </div>
      `;
    }
  }
}

// 文档加载完成后初始化
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}

// 导出类型，方便其他模块引用
export type { AppConfig } from './core/app';