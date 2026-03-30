# TTS语音生成功能测试指南

## 功能概述
在AI占卜解读的每一句话后面添加了播放图标，点击后通过本地Gradio TTS服务生成语音并播放。

## 技术实现

### 1. TTS服务 (TTSService)
- 位置：`src/services/tts-service.ts`
- 功能：封装Gradio TTS API调用
- 支持的API端点：
  - 简单端点：`/tts` (multipart/form-data)
  - Gradio队列API：`/gradio_api/queue/join` (SSE轮询)

### 2. UI集成 (UIManager)
- 位置：`src/core/ui-manager.ts`
- 主要修改：
  - `formatInterpretationContent()`: 将内容拆分为句子并添加播放图标
  - `handleTTSPlayClick()`: 处理播放图标点击事件
  - `playSentenceAudio()`: 生成并播放音频
  - `updatePlaybackUI()`: 更新播放状态UI

### 3. CSS样式
- 位置：`UIManager.addTTSCSSStyles()`
- 特性：
  - 悬停效果和动画
  - 播放状态指示
  - 响应式设计

### 4. 代理配置
- 位置：`vite.config.ts`
- 配置了代理将 `/tts` 和 `/gradio_api` 转发到 `localhost:7860`

## 测试步骤

### 前提条件
1. **启动Gradio TTS服务**
   ```bash
   # 确保Gradio TTS服务在localhost:7860运行
   # 可以使用现有的Python测试脚本验证
   python scripts/test_tts_api.py
   ```

2. **启动前端开发服务器**
   ```bash
   npm run dev
   # 应用将在 http://localhost:3000 启动
   ```

### 测试流程

1. **访问应用**
   - 打开浏览器访问 http://localhost:3000

2. **进行占卜**
   - 点击"开始占卜"
   - 选择三张塔罗牌
   - 等待AI生成占卜解读

3. **测试TTS功能**
   - 在占卜解读显示后，观察每个句子后面的播放图标（▶️）
   - 点击任意一个播放图标
   - 预期结果：
     - 图标变为暂停状态（⏸️）
     - 句子背景高亮显示
     - 开始播放生成的语音
     - 播放完成后图标恢复为播放状态

4. **测试播放控制**
   - 点击正在播放的句子：应暂停播放
   - 点击其他句子：应停止当前播放并开始新的播放
   - 音频应缓存，第二次点击同一句子应快速播放

### 故障排查

#### 1. TTS服务连接失败
**症状**：点击播放图标无反应，控制台显示连接错误
**可能原因**：
- Gradio TTS服务未运行
 vis CORS问题
**解决方案**：
```bash
# 检查Gradio服务状态
curl -I http://localhost:7860/tts

# 如果Gradio服务未运行，启动它
# 具体启动方法参考 static/ttsDoc.md
```

#### 2. 音频生成失败
**症状**：点击播放图标后，图标短暂变化但无音频播放
**可能原因**：
- 参考音频文件未找到
- TTS API参数错误
**解决方案**：
- 检查控制台错误信息
- 确认 `static/humanVoice/blackv.wav` 文件存在
- 检查网络面板查看API请求响应

#### 3. CORS错误
**症状**：控制台显示跨域错误
**解决方案**：
- 确认vite.config.ts中的代理配置正确
- 检查Gradio服务是否允许跨域

### 调试信息

#### 控制台日志
TTS服务会输出以下调试信息：
- `TTS服务初始化完成`
- `正在准备TTS请求...`
- `TTS进度: [消息]`
- `音频生成完成`

#### 网络请求
观察以下API调用：
- `POST /tts` - 简单TTS请求
- `POST /gradio_api/queue/join` - 队列API请求
- `GET /gradio_api/queue/data?session_hash=...` - SSE轮询

## 性能优化

### 1. 音频缓存
- 每个句子的音频会缓存在 `sentenceAudioMap` 中
- 避免重复生成相同句子的音频

### 2. 连接池管理
- 使用会话哈希管理Gradio连接
- 自动清理对象URL防止内存泄漏

### 3. 错误降级
- 提供多种TTS API调用方式
- 自动降级到备用方案

## 已知限制

1. **网络依赖**：需要本地Gradio TTS服务运行
2. **音频质量**：依赖参考音频 `blackv.wav` 的质量
3. **响应时间**：首次生成音频可能需要几秒时间
4. **并发限制**：Gradio队列可能有并发限制

## 扩展建议

1. **离线支持**：添加Web Speech API作为后备方案
2. **批量生成**：预生成整个解读的音频
3. **语音设置**：允许用户选择不同的声音和语速
4. **下载功能**：允许下载生成的音频文件

## 相关文件
- `src/services/tts-service.ts` - TTS服务实现
- `src/core/ui-manager.ts` - UI集成和事件处理
- `vite.config.ts` - 代理配置
- `static/ttsDoc.md` - Gradio TTS API文档
- `scripts/test_tts_api.py` - Python测试脚本