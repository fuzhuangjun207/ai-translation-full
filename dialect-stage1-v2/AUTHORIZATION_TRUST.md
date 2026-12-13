# 授权与可信分开判断
- WenetSpeech-Chuan/Wu/Yue: 原始音频C类待核验,展示/商用/训练均unverified,不得使用
- Common Voice: CC0+平台限制(禁识别说话人,禁重新托管/分享数据集),展示/商用/训练allowed_with_restrictions,当前未下载未导入
- CosyVoice/Fun-ASR-Nano: 未下载未试听未验证,不得标记已支持,权重许可待固定revision核验
- 可信录音三项分开: 展示(trusted_view:真人+verified+授权未撤回未过期+scope含display)、商业使用(scope含commercial)、模型训练(scope含training)分别判断,任一不满足只排除该用途;AI合成永不进真人可信视图
