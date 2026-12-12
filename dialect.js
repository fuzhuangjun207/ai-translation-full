/* 方言翻译：词库规则转换+翻译接口辅助。方言无官方翻译接口，词库覆盖常用词短句，未覆盖部分保留原文并标注。 */
(function(){"use strict";
var DIALECTS={"yushan": ["玉山话（重点）", "江西上饶玉山", {"你好": "尔好", "谢谢": "多谢尔", "吃饭": "食饭", "喝水": "食水", "回家": "归屋里", "多少钱": "几多钞票", "早上好": "天光好", "晚上好": "夜里好", "朋友": "伙计", "孩子": "细人", "老人": "老人家", "今天": "今朝", "明天": "明朝", "昨天": "昨日", "现在": "即刻", "这里": "箇里", "那里": "许里", "什么": "啥物事", "为什么": "为啥", "怎么": "哪样", "好": "好", "不好": "勿好", "喜欢": "中意", "知道": "晓得", "不知道": "勿晓得", "快点": "快些", "慢点": "慢些", "买东西": "买物事", "卖东西": "卖物事", "赚钱": "赚钞票", "工作": "做事", "睡觉": "困觉", "起床": "起身", "走路": "行路", "坐车": "乘车", "看": "望", "听": "听", "说": "讲", "想": "想", "要": "要", "不要": "勿要", "没有": "无", "有": "有", "大": "大", "小": "细", "多": "多", "少": "少", "漂亮": "好看", "好吃": "好食", "难吃": "勿好食", "便宜": "便宜", "贵": "贵", "远": "远", "近": "近", "热": "热", "冷": "冷", "下雨": "落雨", "晴天": "天晴", "学校": "学堂", "医院": "医院", "市场": "街市", "村子": "村里", "山": "山", "水": "水", "茶": "茶", "酒": "酒", "肉": "肉", "菜": "菜", "米饭": "饭", "面条": "面", "鸡蛋": "鸡子", "猪肉": "猪肉", "鱼": "鱼", "我爱你": "我中意尔", "对不起": "对勿住", "没关系": "无关系", "再见": "再会", "欢迎": "欢迎", "恭喜": "恭喜", "帮忙": "帮下忙", "等一下": "等下子", "马上来": "即刻来", "我不懂": "我听勿懂", "请说慢点": "讲慢些", "你叫什么名字": "尔叫啥名", "你从哪里来": "尔从哪块来", "我要去玉山": "我要去玉山", "玉山很好": "玉山蛮好"}, "吴语上饶片，词库为常用词重点整理，读音与用字各地村镇有差异"], "cantonese": ["粤语", "广东/香港", {"你好": "你好", "谢谢": "唔该", "吃饭": "食饭", "喝水": "饮水", "回家": "返屋企", "多少钱": "几多钱", "早上好": "早晨", "朋友": "朋友", "孩子": "细路", "今天": "今日", "明天": "听日", "昨天": "琴日", "现在": "而家", "这里": "呢度", "那里": "嗰度", "什么": "乜嘢", "为什么": "点解", "怎么": "点样", "好": "好", "不好": "唔好", "喜欢": "钟意", "知道": "知", "不知道": "唔知", "快点": "快啲", "买东西": "买嘢", "赚钱": "揾钱", "工作": "返工", "睡觉": "瞓觉", "走路": "行路", "看": "睇", "说": "讲", "不要": "唔要", "没有": "冇", "漂亮": "靓", "好吃": "好食", "便宜": "平", "贵": "贵", "下雨": "落雨", "我爱你": "我爱你", "对不起": "对唔住", "没关系": "冇关系", "再见": "拜拜", "等一下": "等一阵", "我不懂": "我唔明", "你叫什么名字": "你叫咩名"}, ""], "sichuan": ["四川话", "四川/重庆", {"你好": "你好", "谢谢": "谢谢", "吃饭": "吃饭", "喝水": "喝水", "回家": "回屋头", "多少钱": "好多钱", "朋友": "朋友", "孩子": "娃儿", "今天": "今天", "明天": "明天", "现在": "这哈儿", "这里": "这儿", "那里": "那儿", "什么": "啥子", "为什么": "为啥子", "怎么": "咋个", "好": "巴适", "不好": "不得行", "喜欢": "喜欢", "知道": "晓得", "不知道": "不晓得", "快点": "搞快点", "买东西": "买东西", "赚钱": "挣钱", "工作": "上班", "睡觉": "睡觉", "看": "看", "说": "说", "不要": "不要", "没有": "没得", "漂亮": "好看", "好吃": "好吃", "便宜": "相因", "贵": "贵", "下雨": "下雨", "对不起": "对不起", "没关系": "没得事", "再见": "再见", "等一下": "等哈儿", "我不懂": "我搞不懂", "帮忙": "帮个忙"}, ""], "dongbei": ["东北话", "辽宁/吉林/黑龙江", {"你好": "你好", "谢谢": "谢谢", "吃饭": "吃饭", "喝水": "喝水", "回家": "回家", "多少钱": "多少钱", "朋友": "哥们儿", "孩子": "孩子", "今天": "今儿个", "明天": "明儿个", "现在": "这阵儿", "这里": "这嘎达", "那里": "那嘎达", "什么": "啥", "为什么": "为啥", "怎么": "咋", "好": "挺好", "不好": "不咋地", "喜欢": "稀罕", "知道": "知道", "不知道": "不知道", "快点": "麻溜的", "买东西": "买东西", "赚钱": "挣钱", "工作": "上班", "睡觉": "睡觉", "看": "瞅", "说": "唠", "不要": "不要", "没有": "没有", "漂亮": "俊", "好吃": "好吃", "便宜": "便宜", "贵": "贵", "下雨": "下雨", "对不起": "对不住", "没关系": "没事儿", "再见": "再见", "等一下": "等会儿", "我不懂": "我整不明白", "帮忙": "帮个忙", "聊天": "唠嗑", "干什么": "干啥"}, ""], "henan": ["河南话", "河南", {"你好": "你好", "谢谢": "谢谢", "吃饭": "吃饭", "回家": "回家", "多少钱": "多少钱", "朋友": "伙计", "孩子": "孩儿", "今天": "今儿", "明天": "明儿", "现在": "这会儿", "这里": "这儿", "那里": "那儿", "什么": "啥", "为什么": "为啥", "怎么": "咋", "好": "中", "不好": "不中", "喜欢": "得劲", "知道": "知道", "不知道": "不知道", "快点": "快点儿", "买东西": "买东西", "工作": "干活", "睡觉": "睡觉", "看": "瞧", "说": "说", "不要": "不要", "没有": "没有", "漂亮": "排场", "好吃": "好吃", "便宜": "便宜", "下雨": "下雨", "对不起": "对不住", "没关系": "没事", "再见": "再见", "等一下": "等会儿", "我不懂": "我不懂", "帮忙": "帮忙", "干什么": "弄啥嘞"}, ""], "shaanxi": ["陕西话", "陕西", {"你好": "你好", "谢谢": "谢谢", "吃饭": "吃饭", "回家": "回家", "多少钱": "多少钱", "朋友": "伙计", "孩子": "娃", "今天": "今儿", "明天": "明儿", "现在": "这阵", "这里": "这搭", "那里": "那搭", "什么": "啥", "为什么": "为啥", "怎么": "咋", "好": "美得很", "不好": "不美", "喜欢": "喜欢", "知道": "知道", "不知道": "不知道", "快点": "快些", "买东西": "买东西", "工作": "干活", "睡觉": "睡觉", "看": "看", "说": "说", "不要": "不要", "没有": "没有", "漂亮": "好看", "好吃": "好吃", "便宜": "便宜", "下雨": "下雨", "对不起": "对不住", "没关系": "没事", "再见": "再见", "等一下": "等一下", "我不懂": "我不懂", "帮忙": "帮忙", "干什么": "干啥"}, ""], "shanghai": ["上海话", "上海", {"你好": "侬好", "谢谢": "谢谢侬", "吃饭": "吃饭", "喝水": "吃茶", "回家": "转去", "多少钱": "几钿", "朋友": "朋友", "孩子": "小人", "今天": "今朝", "明天": "明朝", "昨天": "昨日", "现在": "现在", "这里": "此地", "那里": "许地", "什么": "啥", "为什么": "为啥", "怎么": "哪能", "好": "好", "不好": "勿好", "喜欢": "欢喜", "知道": "晓得", "不知道": "勿晓得", "快点": "快点", "买东西": "买物事", "赚钱": "赚钞票", "工作": "做事体", "睡觉": "困觉", "看": "看", "说": "讲", "不要": "勿要", "没有": "无没", "漂亮": "好看", "好吃": "好吃", "便宜": "便宜", "贵": "贵", "下雨": "落雨", "对不起": "对勿起", "没关系": "无关系", "再见": "再会", "等一下": "等一歇", "我不懂": "我听勿懂", "帮忙": "帮忙"}, ""], "minnan": ["闽南语", "福建/台湾", {"你好": "你好", "谢谢": "多谢", "吃饭": "食饭", "喝水": "啉水", "回家": "转去厝", "多少钱": "偌济钱", "朋友": "朋友", "孩子": "囝仔", "今天": "今仔日", "明天": "明仔载", "昨天": "昨日", "现在": "即马", "这里": "遮", "那里": "遐", "什么": "啥物", "为什么": "为啥物", "怎么": "按怎", "好": "好", "不好": "毋好", "喜欢": "佮意", "知道": "知影", "不知道": "毋知影", "快点": "较紧", "买东西": "买物件", "赚钱": "趁钱", "工作": "做工课", "睡觉": "睏", "看": "看", "说": "讲", "不要": "毋爱", "没有": "无", "漂亮": "媠", "好吃": "好食", "便宜": "俗", "贵": "贵", "下雨": "落雨", "对不起": "失礼", "没关系": "无要紧", "再见": "再会", "等一下": "等一下", "我不懂": "我听无", "帮忙": "斗相共"}, ""], "hakka": ["客家话", "广东/江西/福建客家地区", {"你好": "你好", "谢谢": "多谢", "吃饭": "食饭", "喝水": "食水", "回家": "转屋下", "多少钱": "几多钱", "朋友": "朋友", "孩子": "细人", "今天": "今晡日", "明天": "天光日", "昨天": "昨晡日", "现在": "今下", "这里": "这位", "那里": "个位", "什么": "么个", "为什么": "做么个", "怎么": "样般", "好": "好", "不好": "唔好", "喜欢": "中意", "知道": "知", "不知道": "唔知", "快点": "较快", "买东西": "买东西", "赚钱": "赚银", "工作": "做事", "睡觉": "睡目", "看": "看", "说": "讲", "不要": "唔爱", "没有": "无", "漂亮": "靓", "好吃": "好食", "便宜": "便宜", "贵": "贵", "下雨": "落水", "对不起": "对唔住", "没关系": "无相干", "再见": "再会", "等一下": "等一下", "我不懂": "我听唔识", "帮忙": "帮忙"}, ""], "hunan": ["湖南话", "湖南", {"什么": "么子", "怎么": "哪样", "这里": "咯里", "那里": "那里", "孩子": "细伢子", "朋友": "朋友", "好吃": "好吃", "知道": "晓得", "不知道": "不晓得", "快点": "快点", "睡觉": "睡觉", "下雨": "落雨", "多少钱": "好多钱", "谢谢": "谢谢", "回家": "回去"}, "代表常用词"], "hubei": ["湖北话", "湖北", {"什么": "么事", "怎么": "么样", "这里": "这里", "孩子": "伢", "朋友": "朋友", "好吃": "好吃", "知道": "晓得", "不知道": "不晓得", "快点": "快点", "下雨": "下雨", "多少钱": "好多钱", "谢谢": "谢谢"}, "代表常用词"], "anhui": ["安徽话", "安徽", {"什么": "啥", "怎么": "咋", "这里": "这块", "孩子": "小伢", "朋友": "朋友", "好吃": "好吃", "知道": "晓得", "不知道": "不晓得", "下雨": "下雨", "多少钱": "多少钱", "谢谢": "谢谢"}, "代表常用词"], "jiangxi": ["江西话", "江西", {"什么": "啥", "怎么": "哪样", "这里": "箇里", "孩子": "细伢子", "朋友": "朋友", "好吃": "好食", "知道": "晓得", "不知道": "不晓得", "下雨": "落雨", "多少钱": "几多钱", "谢谢": "谢谢", "吃饭": "食饭"}, "代表常用词"], "shandong": ["山东话", "山东", {"什么": "啥", "怎么": "咋", "这里": "这儿", "孩子": "小子", "朋友": "伙计", "好吃": "好吃", "知道": "知道", "不知道": "不知道", "下雨": "下雨", "多少钱": "多少钱", "谢谢": "谢谢", "干什么": "干啥"}, "代表常用词"], "shanxi": ["山西话", "山西", {"什么": "啥", "怎么": "咋", "这里": "这搭", "孩子": "娃", "朋友": "伙计", "好吃": "好吃", "知道": "知道", "不知道": "不知道", "下雨": "下雨", "多少钱": "多少钱", "谢谢": "谢谢"}, "代表常用词"], "hebei": ["河北话", "河北", {"什么": "啥", "怎么": "咋", "这里": "这儿", "孩子": "孩子", "朋友": "朋友", "好吃": "好吃", "知道": "知道", "不知道": "不知道", "下雨": "下雨", "多少钱": "多少钱", "谢谢": "谢谢"}, "代表常用词"], "yunnan": ["云南话", "云南", {"什么": "哪样", "怎么": "咋个", "这里": "这点", "孩子": "娃娃", "朋友": "朋友", "好吃": "好吃", "知道": "晓得", "不知道": "不晓得", "下雨": "下雨", "多少钱": "好多钱", "谢谢": "谢谢"}, "代表常用词"], "guizhou": ["贵州话", "贵州", {"什么": "哪样", "怎么": "咋个", "这里": "这点", "孩子": "娃儿", "朋友": "朋友", "好吃": "好吃", "知道": "晓得", "不知道": "不晓得", "下雨": "下雨", "多少钱": "好多钱", "谢谢": "谢谢"}, "代表常用词"], "guangxi": ["广西话", "广西", {"什么": "乜嘢", "怎么": "点样", "这里": "呢度", "孩子": "细路", "朋友": "朋友", "好吃": "好食", "知道": "知", "不知道": "唔知", "下雨": "落雨", "多少钱": "几多钱", "谢谢": "唔该", "吃饭": "食饭"}, "代表常用词"], "hainan": ["海南话", "海南", {"什么": "乜", "怎么": "样", "这里": "遮", "孩子": "囝", "朋友": "朋友", "好吃": "好食", "知道": "知", "不知道": "毋知", "下雨": "落雨", "多少钱": "偌济钱", "谢谢": "多谢", "吃饭": "食饭"}, "代表常用词"], "xinjiang": ["新疆话", "新疆", {"什么": "啥", "怎么": "咋", "这里": "这搭", "孩子": "娃娃", "朋友": "朋友", "好吃": "好吃", "知道": "知道", "不知道": "不知道", "下雨": "下雨", "多少钱": "多少钱", "谢谢": "谢谢", "漂亮": "亚克西"}, "代表常用词"], "xizang": ["西藏汉语", "西藏", {"什么": "什么", "怎么": "怎么", "这里": "这里", "孩子": "孩子", "朋友": "朋友", "好吃": "好吃", "知道": "知道", "不知道": "不知道", "下雨": "下雨", "多少钱": "多少钱", "谢谢": "谢谢", "你好": "扎西德勒"}, "代表常用词"], "neimenggu": ["内蒙古话", "内蒙古", {"什么": "啥", "怎么": "咋", "这里": "这嘎达", "孩子": "孩子", "朋友": "朋友", "好吃": "好吃", "知道": "知道", "不知道": "不知道", "下雨": "下雨", "多少钱": "多少钱", "谢谢": "谢谢"}, "代表常用词"], "jiangsu": ["江苏话", "江苏", {"什么": "啥", "怎么": "哪样", "这里": "这块", "孩子": "小人", "朋友": "朋友", "好吃": "好吃", "知道": "晓得", "不知道": "不晓得", "下雨": "落雨", "多少钱": "几钿", "谢谢": "谢谢"}, "代表常用词"], "zhejiang": ["浙江话", "浙江", {"什么": "啥", "怎么": "哪样", "这里": "箇里", "孩子": "小人", "朋友": "朋友", "好吃": "好吃", "知道": "晓得", "不知道": "不晓得", "下雨": "落雨", "多少钱": "几钿", "谢谢": "谢谢"}, "代表常用词"], "fujian": ["福建话", "福建", {"什么": "啥物", "怎么": "按怎", "这里": "遮", "孩子": "囝仔", "朋友": "朋友", "好吃": "好食", "知道": "知影", "不知道": "毋知影", "下雨": "落雨", "多少钱": "偌济钱", "谢谢": "多谢", "吃饭": "食饭"}, "代表常用词"], "gansu": ["甘肃话", "甘肃", {"什么": "啥", "怎么": "咋", "这里": "这搭", "孩子": "娃", "朋友": "伙计", "好吃": "好吃", "知道": "知道", "不知道": "不知道", "下雨": "下雨", "多少钱": "多少钱", "谢谢": "谢谢"}, "代表常用词"], "qinghai": ["青海话", "青海", {"什么": "啥", "怎么": "咋", "这里": "这搭", "孩子": "娃", "朋友": "朋友", "好吃": "好吃", "知道": "知道", "不知道": "不知道", "下雨": "下雨", "多少钱": "多少钱", "谢谢": "谢谢"}, "代表常用词"], "ningxia": ["宁夏话", "宁夏", {"什么": "啥", "怎么": "咋", "这里": "这搭", "孩子": "娃", "朋友": "朋友", "好吃": "好吃", "知道": "知道", "不知道": "不知道", "下雨": "下雨", "多少钱": "多少钱", "谢谢": "谢谢"}, "代表常用词"], "tianjin": ["天津话", "天津", {"什么": "嘛", "怎么": "嘛", "这里": "这儿", "孩子": "孩子", "朋友": "朋友", "好吃": "好吃", "知道": "知道", "不知道": "不知道", "下雨": "下雨", "多少钱": "多少钱", "谢谢": "谢谢", "干什么": "干嘛"}, "代表常用词"], "beijing": ["北京话", "北京", {"什么": "什么", "怎么": "怎么", "这里": "这儿", "孩子": "孩子", "朋友": "哥们儿", "好吃": "好吃", "知道": "知道", "不知道": "不知道", "下雨": "下雨", "多少钱": "多少钱", "谢谢": "谢谢"}, "代表常用词"], "chongqing": ["重庆话", "重庆", {"什么": "啥子", "怎么": "咋个", "这里": "这儿", "孩子": "娃儿", "朋友": "朋友", "好吃": "好吃", "知道": "晓得", "不知道": "不晓得", "下雨": "下雨", "多少钱": "好多钱", "谢谢": "谢谢"}, "代表常用词"], "jilin": ["吉林话", "吉林", {"什么": "啥", "怎么": "咋", "这里": "这嘎达", "孩子": "孩子", "朋友": "哥们儿", "好吃": "好吃", "知道": "知道", "不知道": "不知道", "下雨": "下雨", "多少钱": "多少钱", "谢谢": "谢谢"}, "代表常用词"], "liaoning": ["辽宁话", "辽宁", {"什么": "啥", "怎么": "咋", "这里": "这嘎达", "孩子": "孩子", "朋友": "哥们儿", "好吃": "好吃", "知道": "知道", "不知道": "不知道", "下雨": "下雨", "多少钱": "多少钱", "谢谢": "谢谢"}, "代表常用词"], "heilongjiang": ["黑龙江话", "黑龙江", {"什么": "啥", "怎么": "咋", "这里": "这嘎达", "孩子": "孩子", "朋友": "哥们儿", "好吃": "好吃", "知道": "知道", "不知道": "不知道", "下雨": "下雨", "多少钱": "多少钱", "谢谢": "谢谢"}, "代表常用词"]};
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
window.__dialectSpeak=function(t,lang){t=(t||"").trim();if(!t||t==="翻译中…"||/翻译接口暂时不可用/.test(t))return;if(window.TTSManager){if(window.TTSManager.initFromGesture)window.TTSManager.initFromGesture();window.TTSManager.speak(t,lang||"zh");}else{try{var u=new SpeechSynthesisUtterance(t);u.lang=lang==="en"?"en-US":"zh-CN";speechSynthesis.cancel();speechSynthesis.speak(u);}catch(e){}}};
function convert(text,key,dir){
 var d=DIALECTS[key]; if(!d) return {text:text,hit:0,total:0};
 var map=d[2]; var pairs=Object.keys(map).map(function(k){return dir==="toDialect"?[k,map[k]]:[map[k],k]}).sort(function(a,b){return b[0].length-a[0].length});
 var out=text,hit=0,reps=[];
 pairs.forEach(function(p){ if(p[0]&&p[0]!==p[1]&&out.indexOf(p[0])>=0){hit++; var ph="\u0001"+reps.length+"\u0002"; reps.push(p[1]); out=out.split(p[0]).join(ph);} });
 reps.forEach(function(r,i){out=out.split("\u0001"+i+"\u0002").join(r)});
 return {text:out,hit:hit,total:pairs.length};
}
async function translateAPI(text,from,to){
 try{var r=await fetch("https://translate.googleapis.com/translate_a/single?client=gtx&sl="+from+"&tl="+to+"&dt=t&q="+encodeURIComponent(text));var j=await r.json();return j[0].map(function(x){return x[0]}).join("");}catch(e){return null}
}

/* 玉山话语音：无专用方言识别模型，用中文识别近似发音文本，再经词库反向纠正为普通话 */
var YUSHAN_ASR_FIX={"二好":"尔好","你好啊":"尔好","几多钞票":"几多钞票","几多钱":"几多钞票","多少钱":"多少钱","晓得":"晓得","不晓得":"勿晓得","勿晓得":"勿晓得","这里":"箇里","那里":"许里","什么东西":"啥物事","啥东西":"啥物事","回屋里":"归屋里","回家":"回家","小孩":"细人","鸡蛋":"鸡子","今天":"今朝","明天":"明朝","昨天":"昨日","谢谢你":"多谢尔","多谢你":"多谢尔","听不懂":"听勿懂","我不懂":"我听勿懂","等一下":"等下子","马上来":"即刻来","下雨了":"落雨","睡觉":"困觉","起床":"起身","买东西":"买物事","赚钱":"赚钞票","多少钱啊":"几多钞票"};
function yushanVoiceToMandarin(raw){
 var t=String(raw||"").trim();
 Object.keys(YUSHAN_ASR_FIX).sort(function(a,b){return b.length-a.length}).forEach(function(k){t=t.split(k).join(YUSHAN_ASR_FIX[k])});
 var r=convert(t,"yushan","toMandarin");
 return {heard:raw,corrected:t,mandarin:r.text,hit:r.hit};
}
function open(){
 if(document.getElementById("dialectPanel")){document.getElementById("dialectPanel").style.display="block";return}
 var p=document.createElement("div");p.id="dialectPanel";
 p.style.cssText="position:fixed;inset:0;z-index:10001;background:#0a0f1a;color:#e2e8f0;overflow:auto;padding:20px 16px 40px";
 var opts=Object.keys(DIALECTS).map(function(k){return '<option value="'+k+'">'+esc(DIALECTS[k][0])+" · "+esc(DIALECTS[k][1])+"</option>"}).join("");
 p.innerHTML='<div style="max-width:640px;margin:auto"><div style="display:flex;justify-content:space-between;align-items:center"><h2 style="margin:0;font-size:24px">方言翻译</h2><button id="dClose" style="background:#1e293b;color:#fff;border:0;border-radius:999px;padding:8px 16px">关闭</button></div>'
 +'<p style="color:#94a3b8;font-size:13px;line-height:1.6">覆盖各省代表方言，玉山话为重点词库。方言没有官方翻译接口，本功能用常用词短句词库规则转换，英文互译经翻译接口辅助；未被词库覆盖的词会保留原文，不冒充全句精准翻译。</p>'
+'<div style="background:#16233c;border:1px solid #2b4a73;border-radius:16px;padding:14px;margin:12px 0"><div style="font-weight:700;font-size:16px;margin-bottom:6px">🎙 说玉山话 → 转普通话</div><div style="color:#94a3b8;font-size:13px;line-height:1.6;margin-bottom:10px">点开麦后直接说玉山话，识别后自动转成普通话并朗读。玉山话没有专用识别模型，这里用中文识别听近似发音，再用玉山话词库纠正，口音重或生僻词可能不准，请以屏幕文字为准。</div><button id="dMic" style="background:#f59e0b;color:#451a03;border:0;border-radius:999px;padding:13px 24px;font-weight:800;font-size:16px">🎙 开麦说玉山话</button><div id="dMicStatus" style="color:#cbd5e1;font-size:14px;margin-top:10px;line-height:1.6">未开麦</div></div>'
 +'<label style="font-size:13px;color:#94a3b8">方言</label><select id="dLang" style="width:100%;padding:12px;border-radius:12px;background:#111c30;color:#fff;border:1px solid #263650;margin:6px 0 12px">'+opts+'</select>'
 +'<label style="font-size:13px;color:#94a3b8">方向</label><select id="dDir" style="width:100%;padding:12px;border-radius:12px;background:#111c30;color:#fff;border:1px solid #263650;margin:6px 0 12px"><option value="toDialect">普通话 → 方言</option><option value="toMandarin">方言 → 普通话</option><option value="dialectToEn">方言 → 英文</option><option value="enToDialect">英文 → 方言</option></select>'
 +'<textarea id="dIn" placeholder="输入要翻译的话，如：你好，吃饭了吗，多少钱" style="width:100%;box-sizing:border-box;min-height:110px;padding:14px;border-radius:16px;background:#111c30;color:#fff;border:1px solid #263650;font-size:17px"></textarea>'
 +'<div style="display:flex;gap:10px;margin:12px 0;flex-wrap:wrap"><button id="dGo" style="background:#38bdf8;color:#082f49;border:0;border-radius:999px;padding:12px 22px;font-weight:700">翻译</button><button id="dSpeak" style="background:#1e293b;color:#fff;border:0;border-radius:999px;padding:12px 22px">朗读结果</button><button id="dSample" style="background:#1e293b;color:#fff;border:0;border-radius:999px;padding:12px 22px">示例短句</button></div>'
 +'<div id="dOut" style="background:#111c30;border:1px solid #263650;border-radius:16px;padding:16px;min-height:70px;font-size:19px;line-height:1.7;white-space:pre-wrap">译文会出现在这里</div>'
 +'<div id="dMeta" style="color:#94a3b8;font-size:13px;margin-top:10px;line-height:1.6"></div>'
 +'<div id="dWords" style="margin-top:16px"></div></div>';
 document.body.appendChild(p);

 var micRec=null,micOn=false;
 function micStatus(t){document.getElementById("dMicStatus").textContent=t}
 function stopMic(){micOn=false;window.__forceZhRecog=false;var b=document.getElementById("dMic");if(b)b.textContent="🎙 开麦说玉山话";if(micRec){try{micRec.stop()}catch(e){} micRec=null}}
 document.getElementById("dMic").onclick=function(){
  if(micOn){stopMic();micStatus("已停止");return}
  var SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){micStatus("这个浏览器不支持语音识别。微信里请点右上角···在浏览器打开，并允许麦克风；iPhone 用 Safari。");return}
  if(window.TTSManager&&window.TTSManager.initFromGesture)window.TTSManager.initFromGesture();
  window.__forceZhRecog=true;
  micRec=new SR();micRec.lang="zh-CN";micRec.interimResults=true;micRec.continuous=false;micRec.maxAlternatives=1;
  micOn=true;this.textContent="⏹ 停止";micStatus("正在听…请说玉山话，如：尔好，今朝食饭了吗？");
  micRec.onresult=function(ev){
   var interim="",final="";
   for(var i=ev.resultIndex||0;i<ev.results.length;i++){var r=ev.results[i];if(r.isFinal)final+=r[0].transcript;else interim+=r[0].transcript}
   if(interim)micStatus("听到："+interim+"…");
   if(final){
    var v=yushanVoiceToMandarin(final);
    document.getElementById("dLang").value="yushan";document.getElementById("dDir").value="toMandarin";
    document.getElementById("dIn").value=v.corrected;
    document.getElementById("dOut").textContent=v.mandarin;
    document.getElementById("dMeta").textContent="识别听到："+v.heard+"；词库纠正为："+v.corrected+"；普通话："+v.mandarin+"（命中 "+v.hit+" 处）。方言无专用识别模型，靠中文识别+词库纠正，可能有误。";
    micStatus("普通话："+v.mandarin);
    stopMic();
    if(window.TTSManager)window.TTSManager.speak(v.mandarin,"zh");else{var u=new SpeechSynthesisUtterance(v.mandarin);u.lang="zh-CN";speechSynthesis.speak(u)}
   }
  };
  micRec.onerror=function(ev){var m=ev&&ev.error;micStatus(m==="not-allowed"||m==="service-not-allowed"?"麦克风权限被拒绝，请在浏览器设置里允许麦克风后重试。":m==="no-speech"?"没听清，请靠近麦克风再说一次。":"识别出错（"+(m||"未知")+"），请重试。");stopMic()};
  micRec.onend=function(){if(micOn){micOn=false;window.__forceZhRecog=false;var b=document.getElementById("dMic");if(b)b.textContent="🎙 开麦说玉山话"}};
  try{micRec.start()}catch(e){micStatus("开麦失败，请重试。");stopMic()}
 };
 function renderWords(){var k=document.getElementById("dLang").value;var d=DIALECTS[k];var words=Object.keys(d[2]).slice(0,60).map(function(w){return '<button class="dWord" data-w="'+esc(w)+'" style="background:#16233c;color:#cbd5e1;border:1px solid #263650;border-radius:999px;padding:7px 12px;margin:0 6px 8px 0;font-size:14px">'+esc(w)+" → "+esc(d[2][w])+"</button>"}).join("");
  document.getElementById("dWords").innerHTML='<div style="color:#94a3b8;font-size:13px;margin-bottom:8px">常用词（点选填入）· 共 '+Object.keys(d[2]).length+' 条</div>'+words;
  p.querySelectorAll(".dWord").forEach(function(b){b.onclick=function(){document.getElementById("dIn").value=b.dataset.w;document.getElementById("dGo").click();};});}
 renderWords();
 document.getElementById("dLang").onchange=renderWords;
 document.getElementById("dClose").onclick=function(){stopMic();p.style.display="none"};
 document.getElementById("dSample").onclick=function(){document.getElementById("dIn").value="你好，今天吃饭了吗？这个多少钱？谢谢你，明天见。";document.getElementById("dGo").click();};
 document.getElementById("dSpeak").onclick=function(){var t=document.getElementById("dOut").textContent;if(window.TTSManager)window.TTSManager.speak(t,"zh");else{var u=new SpeechSynthesisUtterance(t);u.lang="zh-CN";speechSynthesis.speak(u);}};
 document.getElementById("dGo").onclick=async function(){
  var text=document.getElementById("dIn").value.trim();if(!text)return;
  var key=document.getElementById("dLang").value,dir=document.getElementById("dDir").value,out=document.getElementById("dOut"),meta=document.getElementById("dMeta");
  out.textContent="翻译中…";
  if(dir==="toDialect"||dir==="toMandarin"){var r=convert(text,key,dir);out.textContent=r.text;window.__dialectSpeak(r.text,"zh");meta.textContent="词库命中 "+r.hit+" 处 · "+DIALECTS[key][0]+"词库共 "+r.total+" 条。未命中的词保留原文。"+(DIALECTS[key][3]||"");}
  else if(dir==="dialectToEn"){var m=convert(text,key,"toMandarin");var en=await translateAPI(m.text,"zh-CN","en");out.textContent=en||"翻译接口暂时不可用";if(en)window.__dialectSpeak(en,"en");meta.textContent="先经词库转普通话："+m.text+"，再经翻译接口转英文。";}
  else{var zh=await translateAPI(text,"en","zh-CN");if(!zh){out.textContent="翻译接口暂时不可用";return}var r2=convert(zh,key,"toDialect");out.textContent=r2.text;window.__dialectSpeak(r2.text,"zh");meta.textContent="先经翻译接口转普通话："+zh+"，再经词库转方言，命中 "+r2.hit+" 处。";}
 };
}
function init(){
 if(document.getElementById("dialectBtn"))return;
 var b=document.createElement("button");b.id="dialectBtn";b.textContent="🗣 方言翻译";
 b.style.cssText="position:fixed;right:14px;top:calc(120px + env(safe-area-inset-top));z-index:9997;background:#1e293b;color:#e2e8f0;border:1px solid #334155;border-radius:999px;padding:8px 14px;font-weight:600;font-size:13px";
 b.onclick=open;document.body.appendChild(b);
}
window.DialectTranslate={open:open,convert:convert,dialects:DIALECTS,yushanVoiceToMandarin:yushanVoiceToMandarin};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",function(){setTimeout(init,600)});else setTimeout(init,600);
})();/* 翻译页并列入口：语言选择下方方言栏 */
(function(){
 function insertBar(){
  if(document.getElementById("dialectBar"))return;
  var btns=[].slice.call(document.querySelectorAll("button")).filter(function(b){return /自动检测|中文|英语/.test(b.textContent)&&b.getAttribute("aria-haspopup")==="dialog"});
  if(btns.length<2)return;
  var anchor=btns[0].parentElement; if(!anchor||!anchor.parentElement)return;
  var bar=document.createElement("div");bar.id="dialectBar";
  bar.style.cssText="display:flex;gap:8px;align-items:center;margin:10px 0;flex-wrap:wrap";
  var opts=Object.keys(window.DialectTranslate.dialects).map(function(k){return '<option value="'+k+'">'+window.DialectTranslate.dialects[k][0]+'</option>'}).join("");
  bar.innerHTML='<span style="font-size:13px;color:var(--dim,#94a3b8)">方言</span><select id="dBarLang" style="flex:1;min-width:130px;padding:10px;border-radius:12px;background:var(--surface-alt,#111c30);color:var(--text,#fff);border:1px solid var(--border,#263650)">'+opts+'</select>'
  +'<select id="dBarDir" style="padding:10px;border-radius:12px;background:var(--surface-alt,#111c30);color:var(--text,#fff);border:1px solid var(--border,#263650)"><option value="toDialect">普通话→方言</option><option value="toMandarin">方言→普通话</option><option value="dialectToEn">方言→英文</option><option value="enToDialect">英文→方言</option></select>'
  +'<button id="dBarGo" style="background:#38bdf8;color:#082f49;border:0;border-radius:999px;padding:10px 18px;font-weight:700">方言翻译</button>'
  +'<textarea id="dBarIn" placeholder="在这里打字，或点开麦说玉山话，如：尔好，今朝食饭了吗" style="flex-basis:100%;box-sizing:border-box;min-height:64px;padding:12px;border-radius:14px;background:var(--surface-alt,#111c30);color:var(--text,#fff);border:1px solid var(--border,#263650);font-size:16px"></textarea>'
  +'<button id="dBarMic" style="background:#f59e0b;color:#451a03;border:0;border-radius:999px;padding:10px 18px;font-weight:800">🎙 开麦说玉山话转普通话</button><span id="dBarMicStatus" style="font-size:13px;color:var(--dim,#94a3b8)"></span>'
  +'<div id="dBarOut" style="flex-basis:100%;display:none;background:var(--surface-alt,#111c30);border:1px solid var(--border,#263650);border-radius:14px;padding:12px 14px;font-size:17px;line-height:1.6"></div>';
  anchor.parentElement.insertBefore(bar,anchor.nextSibling);
  document.getElementById("dBarGo").onclick=async function(){
   var barIn=document.getElementById("dBarIn");
   var ta=document.querySelector('textarea[aria-label="输入要翻译的文字"]');
   var text=(barIn&&barIn.value.trim())||(ta?ta.value.trim():""); var out=document.getElementById("dBarOut");out.style.display="block";
   if(!text){out.textContent="请在上方方言输入框打字，或点开麦说玉山话";if(barIn)barIn.focus();return}
   var key=document.getElementById("dBarLang").value,dir=document.getElementById("dBarDir").value;
   if(dir==="toDialect"||dir==="toMandarin"){var r=window.DialectTranslate.convert(text,key,dir);out.textContent=r.text+"（词库命中 "+r.hit+" 处）";window.__dialectSpeak(r.text,"zh");}
   else{out.textContent="翻译中…";try{var mid=dir==="dialectToEn"?window.DialectTranslate.convert(text,key,"toMandarin").text:text;
    var from=dir==="dialectToEn"?"zh-CN":"en",to=dir==="dialectToEn"?"en":"zh-CN";
    var res=await fetch("https://translate.googleapis.com/translate_a/single?client=gtx&sl="+from+"&tl="+to+"&dt=t&q="+encodeURIComponent(mid));var j=await res.json();var t=j[0].map(function(x){return x[0]}).join("");
    var finalText=dir==="enToDialect"?window.DialectTranslate.convert(t,key,"toDialect").text:t;out.textContent=finalText;window.__dialectSpeak(finalText,dir==="dialectToEn"?"en":"zh");
   }catch(e){out.textContent="翻译接口暂时不可用"}}
  };

  var barRec=null,barMicOn=false;
  document.getElementById("dBarMic").onclick=function(){
   var st=document.getElementById("dBarMicStatus"),out=document.getElementById("dBarOut");
   if(barMicOn){barMicOn=false;window.__forceZhRecog=false;this.textContent="🎙 开麦说玉山话转普通话";if(barRec)try{barRec.stop()}catch(e){} st.textContent="已停止";return}
   var SR=window.SpeechRecognition||window.webkitSpeechRecognition;
   if(!SR){st.textContent="浏览器不支持识别：微信请在浏览器打开并允许麦克风，iPhone 用 Safari";return}
   if(window.TTSManager&&window.TTSManager.initFromGesture)window.TTSManager.initFromGesture();
   window.__forceZhRecog=true;barRec=new SR();barRec.lang="zh-CN";barRec.interimResults=true;barRec.continuous=false;
   barMicOn=true;this.textContent="⏹ 停止";st.textContent="正在听…请说玉山话（无专用模型，中文识别+词库纠正）";
   var btn=this;
   barRec.onresult=function(ev){var interim="",final="";for(var i=ev.resultIndex||0;i<ev.results.length;i++){var r=ev.results[i];if(r.isFinal)final+=r[0].transcript;else interim+=r[0].transcript}
    if(interim)st.textContent="听到："+interim+"…";
    if(final){var v=window.DialectTranslate.yushanVoiceToMandarin(final);
     document.getElementById("dBarLang").value="yushan";document.getElementById("dBarDir").value="toMandarin";
     document.getElementById("dBarIn").value=v.corrected;out.style.display="block";
     out.textContent="普通话："+v.mandarin+"（听到："+v.heard+"，词库命中 "+v.hit+" 处）";
     st.textContent="已转普通话并朗读";barMicOn=false;window.__forceZhRecog=false;btn.textContent="🎙 开麦说玉山话转普通话";
     if(window.TTSManager)window.TTSManager.speak(v.mandarin,"zh");else{var u=new SpeechSynthesisUtterance(v.mandarin);u.lang="zh-CN";speechSynthesis.speak(u)}}};
   barRec.onerror=function(ev){var m=ev&&ev.error;st.textContent=m==="not-allowed"?"麦克风权限被拒绝，请允许麦克风后重试":m==="no-speech"?"没听清，靠近麦克风再说一次":"识别出错（"+(m||"未知")+"），请重试";barMicOn=false;window.__forceZhRecog=false;btn.textContent="🎙 开麦说玉山话转普通话"};
   barRec.onend=function(){if(barMicOn){barMicOn=false;window.__forceZhRecog=false;btn.textContent="🎙 开麦说玉山话转普通话"}};
   try{barRec.start()}catch(e){st.textContent="开麦失败，请重试";barMicOn=false;window.__forceZhRecog=false}
  };
 }
 setInterval(insertBar,1200);insertBar();
})();
