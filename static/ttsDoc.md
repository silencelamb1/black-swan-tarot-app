HTTP API 调用地址和参数
服务启动后运行在 http://localhost:7860

端点: POST /tts
参数	类型	必填	说明
text	string	✅	要合成的文本
spk_audio	file	✅	说话人参考音频(.wav)
emo_audio	file	❌	情感参考音频
emo_alpha	float	❌	情感强度 (默认1.0)
target_dur	float	❌	目标时长(秒)
use_speed	bool	❌	是否启用时长控制
temperature	float	❌	采样温度 (默认0.8)
top_p	float	❌	核采样 (默认0.8)
调用示例
cURL:

curl -X POST "http://localhost:7860/tts" \
  -F "text=你好，这是测试语音" \
  -F "spk_audio=@speaker.wav" \
  -F "temperature=0.8"
Python requests:

import requests

response = requests.post(
    "http://localhost:7860/tts",
    files={"spk_audio": open("speaker.wav", "rb")},
    data={
        "text": "你好，这是测试语音",
        "temperature": 0.8
    }
)

with open("output.wav", "wb") as f:
    f.write(response.content)
返回的是生成的语音文件 (WAV格式)。