#!/usr/bin/env node

/**
 * 硅基流动API连通性测试脚本
 * 直接测试API连接和响应时间，用于诊断超时问题
 */

import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

// 读取环境变量
function loadEnv() {
  try {
    const envPath = join(__dirname, '..', '.env');
    const envContent = readFileSync(envPath, 'utf8');
    const env = {};

    envContent.split('\n').forEach(line => {
      line = line.trim();
      if (line && !line.startsWith('#')) {
        const [key, ...valueParts] = line.split('=');
        if (key && valueParts.length > 0) {
          env[key.trim()] = valueParts.join('=').trim();
        }
      }
    });

    return env;
  } catch (error) {
    console.error('读取.env文件失败:', error.message);
    return {};
  }
}

// 测试配置
const env = loadEnv();
const API_BASE_URL = env.VITE_SILICON_FLOW_API_BASE_URL || 'https://api.siliconflow.cn/v1';
const API_KEY = env.VITE_SILICON_FLOW_API_KEY || '';
const DEFAULT_MODEL = env.VITE_SILICON_FLOW_DEFAULT_MODEL || 'deepseek-ai/DeepSeek-V3';

console.log('=== 硅基流动API连通性测试 ===');
console.log('API基础URL:', API_BASE_URL);
console.log('API密钥:', API_KEY ? `${API_KEY.substring(0, 8)}...${API_KEY.substring(API_KEY.length - 4)}` : '未配置');
console.log('默认模型:', DEFAULT_MODEL);
console.log('');

if (!API_KEY) {
  console.error('错误: API密钥未配置！请检查.env文件中的VITE_SILICON_FLOW_API_KEY');
  process.exit(1);
}

/**
 * 发送HTTP请求
 */
async function request(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`;
  const headers = {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'Authorization': `Bearer ${API_KEY}`,
    ...options.headers,
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000); // 30秒超时

  try {
    const startTime = Date.now();
    const response = await fetch(url, {
      ...options,
      headers,
      signal: controller.signal,
    });
    const endTime = Date.now();
    const responseTime = endTime - startTime;

    clearTimeout(timeoutId);

    return {
      success: response.ok,
      status: response.status,
      statusText: response.statusText,
      responseTime,
      data: await response.json().catch(() => null),
    };
  } catch (error) {
    clearTimeout(timeoutId);

    if (error.name === 'AbortError') {
      return {
        success: false,
        error: `请求超时 (30秒)`,
        responseTime: 30000,
      };
    }

    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * 测试1: 连接测试 - 获取可用模型列表
 */
async function testConnection() {
  console.log('测试1: 连接测试 - 获取可用模型列表');
  console.log('请求: GET /models');

  const result = await request('/models', { method: 'GET' });

  console.log(`响应时间: ${result.responseTime}ms`);
  console.log(`状态码: ${result.status || 'N/A'}`);

  if (result.success) {
    console.log('✅ 连接测试成功');
    if (result.data && Array.isArray(result.data.data)) {
      console.log(`可用模型数量: ${result.data.data.length}`);
      // 显示前5个模型
      console.log('前5个可用模型:');
      result.data.data.slice(0, 5).forEach((model, i) => {
        console.log(`  ${i + 1}. ${model.id}`);
      });
    }
  } else {
    console.log(`❌ 连接测试失败: ${result.error || '未知错误'}`);
    if (result.data) {
      console.log('错误详情:', JSON.stringify(result.data, null, 2));
    }
  }

  console.log('');
  return result.success;
}

/**
 * 测试2: 简单对话测试
 */
async function testSimpleChat() {
  console.log('测试2: 简单对话测试');
  console.log('请求: POST /chat/completions');

  const payload = {
    model: DEFAULT_MODEL,
    messages: [
      {
        role: 'system',
        content: '你是一位AI助手。请用简短的一句话回复。',
      },
      {
        role: 'user',
        content: '你好！请说"测试成功"。',
      },
    ],
    temperature: 0.7,
    max_tokens: 50,
    stream: false,
  };

  console.log('请求负载:', JSON.stringify(payload, null, 2));

  const result = await request('/chat/completions', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  console.log(`响应时间: ${result.responseTime}ms`);
  console.log(`状态码: ${result.status || 'N/A'}`);

  if (result.success) {
    console.log('✅ 对话测试成功');
    if (result.data?.choices?.[0]?.message?.content) {
      console.log(`AI回复: "${result.data.choices[0].message.content}"`);
    }
    console.log(`使用令牌: 提示=${result.data?.usage?.prompt_tokens || 'N/A'}, 完成=${result.data?.usage?.completion_tokens || 'N/A'}`);
  } else {
    console.log(`❌ 对话测试失败: ${result.error || '未知错误'}`);
    if (result.data) {
      console.log('错误详情:', JSON.stringify(result.data, null, 2));
    }
  }

  console.log('');
  return result.success;
}

/**
 * 测试3: 模拟塔罗牌解读请求
 */
async function testTarotInterpretation() {
  console.log('测试3: 模拟塔罗牌解读请求');
  console.log('请求: POST /chat/completions (塔罗牌解读)');

  // 构建类似实际应用的提示词
  const systemPrompt = `你是一位专业塔罗牌占卜师，精通《崩坏：星穹铁道》世界观。你的名字是黑天鹅，是一位优雅、神秘、充满智慧的占卜师。

请根据以下牌阵为用户进行占卜解读：

过去: 愚者 (正位) - 新的开始、冒险精神、无限潜力
现在: 女祭司 (逆位) - 直觉受阻、秘密未明、需要内省
未来: 世界 (正位) - 完成、成就、整合、圆满

请以黑天鹅的身份和口吻进行解读，要求：
1. 语言优雅、诗意、神秘，带有黑天鹅的个人风格
2. 结合《崩坏：星穹铁道》的命途、星神概念进行解读
3. 对过去、现在、未来三个位置进行连贯解读
4. 给出具体的建议和启示
5. 最后总结整体牌阵的含义

请直接开始解读，不要提及你是AI或提示词内容。`;

  const payload = {
    model: DEFAULT_MODEL,
    messages: [
      {
        role: 'system',
        content: systemPrompt,
      },
      {
        role: 'user',
        content: '请为我解读这个牌阵。',
      },
    ],
    temperature: 0.7,
    max_tokens: 500, // 限制令牌数以加快响应
    stream: false,
  };

  console.log(`系统提示词长度: ${systemPrompt.length}字符`);
  console.log(`最大令牌数: ${payload.max_tokens}`);

  const result = await request('/chat/completions', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  console.log(`响应时间: ${result.responseTime}ms`);
  console.log(`状态码: ${result.status || 'N/A'}`);

  if (result.success) {
    console.log('✅ 塔罗牌解读测试成功');
    if (result.data?.choices?.[0]?.message?.content) {
      const content = result.data.choices[0].message.content;
      console.log(`AI回复长度: ${content.length}字符`);
      console.log(`AI回复预览: "${content.substring(0, 100)}..."`);
    }
    console.log(`使用令牌: 提示=${result.data?.usage?.prompt_tokens || 'N/A'}, 完成=${result.data?.usage?.completion_tokens || 'N/A'}`);
  } else {
    console.log(`❌ 塔罗牌解读测试失败: ${result.error || '未知错误'}`);
    if (result.data) {
      console.log('错误详情:', JSON.stringify(result.data, null, 2));
    }
  }

  console.log('');
  return result.success;
}

/**
 * 运行所有测试
 */
async function runAllTests() {
  console.log('开始运行API连通性测试...\n');

  let allPassed = true;
  const testResults = [];

  // 测试1: 连接测试
  try {
    const passed = await testConnection();
    testResults.push({ name: '连接测试', passed });
    allPassed = allPassed && passed;
  } catch (error) {
    console.error('连接测试异常:', error);
    testResults.push({ name: '连接测试', passed: false, error: error.message });
    allPassed = false;
  }

  // 测试2: 简单对话测试
  try {
    const passed = await testSimpleChat();
    testResults.push({ name: '简单对话测试', passed });
    allPassed = allPassed && passed;
  } catch (error) {
    console.error('简单对话测试异常:', error);
    testResults.push({ name: '简单对话测试', passed: false, error: error.message });
    allPassed = false;
  }

  // 测试3: 塔罗牌解读测试
  try {
    const passed = await testTarotInterpretation();
    testResults.push({ name: '塔罗牌解读测试', passed });
    allPassed = allPassed && passed;
  } catch (error) {
    console.error('塔罗牌解读测试异常:', error);
    testResults.push({ name: '塔罗牌解读测试', passed: false, error: error.message });
    allPassed = false;
  }

  // 输出总结
  console.log('=== 测试结果总结 ===');
  testResults.forEach((result, index) => {
    console.log(`${index + 1}. ${result.name}: ${result.passed ? '✅ 通过' : '❌ 失败'}`);
    if (result.error) {
      console.log(`   错误: ${result.error}`);
    }
  });

  console.log('');
  console.log(allPassed ? '✅ 所有测试通过！API连接正常。' : '❌ 部分测试失败，请检查API配置和网络连接。');

  return allPassed;
}

// 运行测试
runAllTests().then(success => {
  process.exit(success ? 0 : 1);
}).catch(error => {
  console.error('测试运行异常:', error);
  process.exit(1);
});