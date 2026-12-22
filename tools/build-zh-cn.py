"""由現有繁中 UI 字典產生簡中初稿；維護者使用，不增加執行期依賴。
使用：python -m pip install opencc==1.4.2
      python tools/build-zh-cn.py
只轉換可見譯文，保留原始鍵名、正規表示式、捕獲組及 ignore/keep。
"""
from pathlib import Path
import json
from opencc import OpenCC

ROOT = Path(__file__).resolve().parents[1] / "dictionary"
convert = OpenCC("tw2sp")
TERMS = {"终端机": "终端", "分页": "标签页", "侧边栏": "侧边栏",
         "麦克风": "麦克风", "智慧体": "智能体", "资讯": "信息",
         "载入": "加载", "档案": "文件", "执行期": "运行时", "执行": "运行",
         "视讯": "视频", "萤幕": "屏幕", "记忆体": "内存", "储存": "保存",
         "搜寻": "搜索", "软体": "软件", "重新设定": "重置"}

def zh_cn(value):
    result = convert.convert(value)
    for original, translated in TERMS.items():
        result = result.replace(original, translated)
    return result

for src in sorted((ROOT / "zh-TW").glob("*.json")):
    if src.name == "custom.json":
        continue
    d = json.loads(src.read_text(encoding="utf-8"))
    if "_說明" in d:
        d["_說明"] = zh_cn(d["_說明"])
    for k in ("exact", "commands"):
        if k in d:
            d[k] = {key: zh_cn(value) for key, value in d[k].items()}
    if "patterns" in d:
        d["patterns"] = [[p[0], zh_cn(p[1]), *p[2:]] for p in d["patterns"]]
    target = ROOT / "zh-CN" / src.name
    target.write_text(json.dumps(d, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"已生成 {target.name}")
