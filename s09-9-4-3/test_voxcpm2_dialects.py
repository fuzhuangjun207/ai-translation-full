"""VoxCPM2 三方言最小验证脚本（免费GPU环境运行，本机未实跑）。
用法: pip install voxcpm soundfile && python test_voxcpm2_dialects.py
输出 out/<dialect>_<i>.wav + results.jsonl（文本/耗时/显存峰值）"""
import json, time, os
SENTENCES = {
 "sichuan": ["你吃饭了没有嘛？","这个多少钱嘛？","我今天回家，明天见。"],
 "henan": ["你吃饭了没有？","这个多少钱？","我今天回家，明天见。"],
 "minnan": ["你吃饭了没有？","这个多少钱？","我今天回家，明天见。"],
}  # 每方言扩至10条后运行；方言触发方式以官方文档为准，实测防读成普通话
def main():
    import torch
    from voxcpm import VoxCPM
    assert torch.cuda.is_available(), "无GPU，停止（不CPU冒充）"
    model = VoxCPM.from_pretrained("openbmb/VoxCPM2")
    os.makedirs("out", exist_ok=True)
    with open("out/results.jsonl","w",encoding="utf-8") as f:
        for dialect, texts in SENTENCES.items():
            for i, text in enumerate(texts):
                t0=time.time(); wav=model.generate(text=text)
                import soundfile as sf; sf.write(f"out/{dialect}_{i}.wav", wav, 48000)
                f.write(json.dumps({"dialect":dialect,"text":text,"sec":round(time.time()-t0,2),
                  "vram_gb":round(torch.cuda.max_memory_allocated()/1e9,2)},ensure_ascii=False)+"\n")
if __name__=="__main__": main()
