# PianoVis — 3D 在线钢琴可视化演奏网页

[![License: MIT](https://img.shields.io/badge/License-MIT-d4af37.svg)](LICENSE)
[![GitHub](https://img.shields.io/badge/GitHub-ypwhs%2FPianoVis-181717?logo=github)](https://github.com/ypwhs/PianoVis)

基于 **React + TypeScript + Three.js + Web Audio API** 打造的开源沉浸式 3D 钢琴可视化演奏与指法教学应用，内置 **958 首**经人体工学跨度、左右手分离、前导空白清理与指法校验的完整曲目（覆盖启蒙音乐、经典练习曲、世界古典名曲、影视与纯音乐经典以及华语与欧美流行钢琴曲）。

## 界面预览

![首页曲库（958 首）](https://github.com/user-attachments/assets/9980a4f0-16b3-4551-bc0a-17b474a5f9fe)

| 3D 瀑布流演奏（生日快乐） | 五线谱大谱表与 3D 钢琴同步演奏 |
| :---: | :---: |
| ![生日快乐 3D 瀑布流演奏](https://github.com/user-attachments/assets/00c35128-0049-439f-818c-15268b03f7ac) | ![五线谱与 3D 钢琴同步演奏](https://github.com/user-attachments/assets/d9c271f6-b8fc-451a-8388-1ea195e445b7) |

![双八度实机演奏（Bohemian Rhapsody）](https://github.com/user-attachments/assets/0d197fe7-c387-405f-b72c-264198ded02f)

## 核心特性

- **3D 钢琴与指法演示**：88 键 3D 钢琴、半透明双手自然指法与跨手避让，支持 360° 自由旋转、缩放、平移、一键复位视角及鼠标/键盘自由弹奏。
- **瀑布流与五线谱双模式**：瀑布流直观展示音符时长与小节拍线；五线谱自动标注单音唱名、音名、简谱与和弦名称（如 `C/G`、`G`、`Am`、`Em`），支持点击任意小节跳转。
- **本地钢琴与真人唱名音频**：内置 30 个 Salamander 钢琴采样与开源真人唱名（SolfeSinger）离线分析的谐波人声音色库，实时合成连奏滑音、自然颤音与不变调的高音音色，节拍稳定不卡顿，支持首调/固定调人声跟唱与独立音量调节。
- **958 首分级曲库与多维筛选**：覆盖启蒙、练习曲、古典、影视与纯音乐、华语与欧美流行，支持 1–10 级难度分级、热度/难度/时长排序、歌手与作曲家两行折叠筛选、无变音符与拼音搜索。
- **实用演奏辅助**：支持 `0.25x–1.5x` 变速、单双手练习、节拍器、三踏板联动、中英文切换、日夜双主题以及平板/手机竖屏适配。

## 内置曲库（958 首）

| 分区 | 数量 | 代表曲目 |
| --- | :---: | --- |
| **启蒙音乐** | 78 | 欢乐颂、生日快乐、铃儿响叮当、两只老虎、小星星十二段变奏曲、绿袖子、小兔子乖乖、小毛驴、葫芦娃、友谊地久天长、奇异恩典、g 小调小步舞曲 BWV Anh.115、舒曼《旋律》等 |
| **练习曲** | 220 | **拜厄** Op.101（80）、**车尔尼** Op.599 / 821 / 840（45）、**哈农** No.1–31（31）、**布格缪勒** Op.100 / 109（26）、**克莱门蒂** Op.36 等（18）、**库劳** Op.20（3）、巴赫/亨德尔经典复调与练习（17） |
| **古典音乐** | 192 | 致爱丽丝、D 大调卡农、梦中的婚礼、土耳其进行曲、月光奏鸣曲、降 E 大调夜曲 Op.9 No.2、德彪西《月光》、幻想即兴曲、梦幻曲、革命/黑键/冬风/瀑布/大海练习曲、雨滴前奏曲、英雄波兰舞曲、悲怆/热情/华尔斯坦奏鸣曲、匈牙利狂想曲第二号、钟、爱之梦第三号、维瓦尔第《四季》4 首、柴可夫斯基《四季》Op.37a（12/12 齐全）、水之嬉戏、天鹅湖、野蜂飞舞等 |
| **影视与纯音乐** | 141 | 久石让/木村弓、坂本龙一、DJ Okawari、石进、李闰珉、理查德·克莱德曼、艾奥迪、提尔森及《爱乐之城》（4 首全收录）、《星际穿越》《铃芽之旅》《海德薇变奏曲》《Sparkle》《Unravel》《螺丝机器人工厂 2：十大世界音阶版》等经典影视、游戏与动漫钢琴曲 |
| **流行音乐** | 327 | 覆盖华语流行经典与 19 首欧美流行金曲（含周杰伦、林俊杰、陈奕迅、邓丽君、许嵩、王菲、梁静茹、薛之谦、林宥嘉、张学友、张惠妹、李健、五月天、王力宏、毛不易、邓紫棋、周深、张国荣、Bohemian Rhapsody 等） |

所有外置曲谱 JSON 按需懒加载（5 首内置 + 953 个 `public/scores/*.json`），保证首屏体积轻量且加载迅速。

## 本地开发与构建

```bash
npm install
npm run dev          # 默认 http://localhost:5173
npm run build        # TypeScript 检查后生成生产构建 dist/
npm run preview      # 本地预览 dist/ 构建产物
npm run check:hands  # 全库手键几何位置核验
npm run qa:check     # 曲库一致性、文档计数与文案套话静态检查
```

## 快捷键说明

- `Space`：播放 / 暂停
- `R`：重新开始
- `Shift`（按住）：手动踩下延音踏板
- `Esc`：关闭侧边抽屉
- `A W S E D F T G Y H U J K O L P ;`：自由弹奏 `C4–E5`（也可直接点击/拖动 3D 琴键）

## 开源协议与来源说明

- 本项目基于 [MIT License](LICENSE) 开源（Copyright © 2026 ypwhs）。仓库地址：<https://github.com/ypwhs/PianoVis>
- 曲目与开源资源来源详见 [docs/SCORE_SOURCES.md](docs/SCORE_SOURCES.md)。
- 乐曲谱子录入、清洗与验收流程详见 [docs/SCORE_INGESTION_GUIDE.md](docs/SCORE_INGESTION_GUIDE.md)。
