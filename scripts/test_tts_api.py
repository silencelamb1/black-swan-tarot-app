#!/usr/bin/env python3
"""
TTS API测试脚本 - Gradio版本
根据用户提供的JSON格式调用Gradio TTS服务生成语音
通过SSE轮询获取结果
"""

import os
import sys
import json
import requests
import base64
import shutil
import tempfile
from pathlib import Path

def parse_sse_stream(response):
    """
    解析Server-Sent Events (SSE)流
    """
    buffer = ""
    for line in response.iter_lines(decode_unicode=True):
        if line:
            if line.startswith("data: "):
                data = line[6:]  # 移除"data: "前缀
                try:
                    yield json.loads(data)
                except json.JSONDecodeError:
                    # 如果不是JSON，可能是纯文本
                    yield data
        else:
            # 空行表示事件结束
            if buffer:
                try:
                    yield json.loads(buffer)
                except:
                    yield buffer
                buffer = ""

def poll_sse_results(session_hash, timeout=300):
    """
    通过SSE轮询Gradio任务结果
    """
    sse_url = f"http://localhost:7860/gradio_api/queue/data?session_hash={session_hash}"

    print(f"开始轮询SSE结果: {sse_url}")
    print(f"超时时间: {timeout}秒")

    try:
        response = requests.get(sse_url, stream=True, timeout=timeout)
        response.raise_for_status()

        # 检查Content-Type
        content_type = response.headers.get('Content-Type', '')
        print(f"SSE响应Content-Type: {content_type}")

        for event in parse_sse_stream(response):
            if isinstance(event, dict):
                # 打印事件类型以便调试
                msg = event.get('msg', '')
                event_id = event.get('event_id', '')
                print(f"收到事件: msg={msg}, event_id={event_id}")

                if msg == "process_completed":
                    print("任务处理完成!")
                    return event
                elif msg == "process_failed":
                    print("任务处理失败!")
                    error = event.get('error', '未知错误')
                    print(f"错误信息: {error}")
                    return None
                elif msg == "process_starts":
                    print("任务开始处理...")
                elif msg == "estimation":
                    print(f"预计等待时间: {event.get('rank', 'N/A')}")
                elif msg == "queue_full":
                    print("队列已满，请稍后重试")
                    return None
            else:
                # 非JSON事件
                print(f"收到非JSON事件: {event[:100]}...")

        print("SSE流结束，未收到完成事件")
        return None

    except requests.exceptions.Timeout:
        print(f"轮询超时 ({timeout}秒)")
        return None
    except Exception as e:
        print(f"轮询过程中发生错误: {type(e).__name__}: {str(e)}")
        return None

def extract_audio_from_result(result, output_file):
    """
    从Gradio结果中提取音频文件
    """
    if not result or 'output' not in result:
        print("结果中没有输出数据")
        return False

    output_data = result['output']

    if not isinstance(output_data, dict) or 'data' not in output_data:
        print(f"输出数据格式不符合预期: {type(output_data)}")
        return False

    data_array = output_data['data']

    # 查找音频数据（通常是数组中的一个元素）
    for i, item in enumerate(data_array):
        # 处理嵌套结构：item可能有value属性，value里才是实际文件数据
        actual_item = item
        if isinstance(item, dict) and 'value' in item:
            actual_item = item['value']
            print(f"找到嵌套结构，使用value中的内容")

        if isinstance(actual_item, dict):
            # 检查是否是文件数据
            if 'path' in actual_item or 'url' in actual_item or 'data' in actual_item:
                print(f"找到音频数据在位置 {i}: 项目类型={type(item).__name__}, 实际键={actual_item.keys()}")

                # 情况1: 本地文件路径
                if 'path' in actual_item and os.path.exists(actual_item['path']):
                    print(f"使用本地文件: {actual_item['path']}")
                    try:
                        with open(actual_item['path'], 'rb') as src:
                            with open(output_file, 'wb') as dst:
                                dst.write(src.read())
                        print(f"文件已复制到: {output_file}")
                        return True
                    except Exception as e:
                        print(f"复制文件失败: {str(e)}")

                # 情况2: Base64编码的数据
                elif 'data' in actual_item:
                    print("找到base64编码的音频数据")
                    try:
                        # Gradio的base64数据通常以"data:audio/wav;base64,"开头
                        data_str = actual_item['data']
                        if 'base64,' in data_str:
                            # 分割MIME类型和base64数据
                            b64_data = data_str.split('base64,')[1]
                        else:
                            b64_data = data_str

                        audio_bytes = base64.b64decode(b64_data)
                        with open(output_file, 'wb') as f:
                            f.write(audio_bytes)
                        print(f"Base64音频已保存到: {output_file}")
                        return True
                    except Exception as e:
                        print(f"解码base64数据失败: {str(e)}")

                # 情况3: URL
                elif 'url' in actual_item:
                    print(f"从URL下载: {actual_item['url']}")
                    try:
                        resp = requests.get(actual_item['url'], timeout=30)
                        if resp.status_code == 200:
                            with open(output_file, 'wb') as f:
                                f.write(resp.content)
                            print(f"音频已从URL下载到: {output_file}")
                            return True
                        else:
                            print(f"下载失败: {resp.status_code}")
                    except Exception as e:
                        print(f"下载失败: {str(e)}")

    print(f"未找到可用的音频数据，输出数据: {json.dumps(output_data, indent=2, ensure_ascii=False)[:500]}...")
    return False

def main():
    # 配置参数 - 使用用户提供的固定值
    api_url = "http://localhost:7860/gradio_api/queue/join"
    text = "我是黑天鹅 一位忆者"

    # 只取第一句用于测试（根据示例）
    short_text = "让我们看看这时间的丝线如何编织你的故事"

    # 参考音频文件路径（相对路径转换为绝对路径）
    project_root = Path(__file__).parent.parent
    audio_file_str = "C:\\Users\\Administrator\\AppData\\Local\\Temp\\gradio\\15e027b9c38cc52cec8776c52241b45159fde67cad42a507b5805b50d5e94ec0\\3月25日3.wav"
    audio_file = Path(audio_file_str)
    # 输出文件路径
    output_file = project_root / "static" / "output" / "generated_voice.wav"

    # 使用用户提供的固定会话哈希
    session_hash = "rtdx75hlbao"

    print("=== TTS API测试 (Gradio格式 + SSE轮询) ===")
    print(f"API地址: {api_url}")
    print(f"完整文本长度: {len(text)} 字符")
    print(f"使用文本: {short_text}")
    print(f"参考音频: {audio_file}")
    print(f"输出文件: {output_file}")
    print(f"会话哈希: {session_hash}")
    print()

    # 检查音频文件是否存在
    if not audio_file.exists():
        print(f"[ERROR] 错误: 参考音频文件不存在")
        print(f"请检查路径: {audio_file}")
        return 1

    # 确保输出目录存在
    output_file.parent.mkdir(parents=True, exist_ok=True)

    try:
        print("正在准备Gradio API请求...")

        # 构建请求体（根据用户提供的格式）
        request_data = {
            "data": [
                "与音色参考音频相同",  # 第一个参数：音频处理方式
                {
                    "path": str(audio_file),
                    "orig_name": audio_file.name,
                    "size": audio_file.stat().st_size,
                    "mime_type": "audio/wav",
                    "meta": {
                        "_type": "gradio.FileData"
                    },
                    "url": f"http://localhost:7860/gradio_api/file={str(audio_file)}"
                },
                short_text,  # 要合成的文本
                None,  # 情感参考音频（无）
                0.8,   # temperature
                0,     # 参数5
                0,     # 参数6
                0,     # 参数7
                0,     # 参数8
                0,     # 参数9
                0,     # 参数10
                0,     # 参数11
                0,     # 参数12
                "",    # 参数13
                False, # 参数14
                120,   # 参数15
                True,  # 参数16
                0.8,   # top_p
                30,    # 参数18
                0.8,   # 参数19
                0,     # 参数20
                3,     # 参数21
                10,    # 参数22
                1500   # 参数23
            ],
            "event_data": None,
            "fn_index": 5,  # 函数索引（根据示例）
            "trigger_id": 7,  # 触发器ID（根据示例）
            "session_hash": session_hash  # 会话哈希
        }

        print("请求体结构示例:")
        print(json.dumps(request_data, indent=2, ensure_ascii=False)[:500] + "...")
        print()

        print("正在发送TTS请求...")

        # 发送POST请求
        headers = {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        }

        response = requests.post(
            api_url,
            data=json.dumps(request_data),
            headers=headers,
            timeout=60
        )

        # 检查响应
        print(f"状态码: {response.status_code}")
        print(f"响应头: {dict(response.headers)}")

        if response.status_code == 200:
            try:
                result = response.json()
                print(f"响应类型: {type(result)}")
                print(f"Gradio响应: {json.dumps(result, indent=2, ensure_ascii=False)[:500]}...")

                # 检查是否有event_id
                event_id = result.get('event_id', '')
                if event_id:
                    print(f"任务已提交，event_id: {event_id}")

                    # 开始轮询SSE获取结果
                    print("\n开始通过SSE轮询任务结果...")
                    final_result = poll_sse_results(session_hash, timeout=300)

                    if final_result:
                        print(f"最终结果: {json.dumps(final_result, indent=2, ensure_ascii=False)[:1000]}...")

                        # 提取音频文件
                        print("\n尝试提取音频文件...")
                        if extract_audio_from_result(final_result, output_file):
                            print(f"[SUCCESS] 语音生成成功! 文件已保存到: {output_file}")

                            # 检查文件大小
                            if output_file.exists():
                                file_size = output_file.stat().st_size
                                print(f"生成的文件大小: {file_size} 字节 ({file_size/1024:.1f} KB)")
                                return 0
                            else:
                                print("[ERROR] 文件未生成")
                                return 1
                        else:
                            print("[ERROR] 无法从结果中提取音频文件")
                            return 1
                    else:
                        print("[ERROR] 未收到任务完成的结果")
                        return 1
                else:
                    print("[ERROR] 响应中没有event_id")
                    return 1

            except json.JSONDecodeError:
                # 如果返回的是音频文件而不是JSON
                print("响应似乎是二进制数据（可能是音频文件）")

                # 保存生成的音频文件
                with open(output_file, 'wb') as f:
                    f.write(response.content)

                print(f"[SUCCESS] 语音生成成功!")
                print(f"保存到: {output_file}")
                print(f"文件大小: {len(response.content)} 字节")
                return 0

        else:
            print(f"[ERROR] TTS请求失败: {response.status_code}")
            print(f"错误响应: {response.text[:500]}...")
            return 1

    except requests.exceptions.ConnectionError:
        print(f"[ERROR] 连接失败: 无法连接到 {api_url}")
        print("请确保Gradio TTS服务正在运行: http://localhost:7860")
        print("参考文档: static/ttsDoc.md")
        return 1
    except Exception as e:
        print(f"[ERROR] 发生错误: {type(e).__name__}: {str(e)}")
        import traceback
        traceback.print_exc()
        return 1

if __name__ == "__main__":
    sys.exit(main())