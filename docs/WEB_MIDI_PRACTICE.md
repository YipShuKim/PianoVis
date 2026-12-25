# Web MIDI 电钢琴连接与跟弹练习

演奏页左下角新增「键盘 / 跟弹」入口，支持外接电钢琴实时发声、3D 琴键高亮与跟弹练习。未连接电钢琴时，也可直接用鼠标点击 3D 琴键或电脑键盘（`A W S E D F T G Y H U J K O L P ;`）体验跟弹。

| 桌面宽屏跟弹练习 | 竖屏 / 平板跟弹练习 |
| :---: | :---: |
| ![桌面宽屏跟弹练习面板](images/midi-practice-follow-along.png) | ![竖屏平板跟弹练习面板](images/midi-practice-portrait.png) |

## 功能说明

- **自由弹奏**：连接 MIDI 键盘后实时发声（带力度响应）并高亮 3D 琴键；延音踏板（CC64）自动映射到网页延音状态，与电脑 `Shift`、鼠标踏板互不冲突。按 `0x80` 或力度为 0 的 `0x90` 识别松键，支持 CC120/CC123 全部音符关闭与断连防卡音。
- **跟弹练习（等弹模式）**：
  - 按乐谱起始拍将音符分组（和弦与齐奏合并，同一音高去重），复用设置中的左手 / 右手 / 双手手型筛选。
  - 当前目标组以大字音符名 + 指法编号徽章和面板内 88 键迷你键盘（紫色）提示。
  - 弹齐当前组全部目标音后自动跳到下一组；和弦可分先后按齐，不必严格同时落下。弹错音符正常发声并计入「错音 / 正确率」，但不会卡死或推进。
  - 支持「跳一步」「回到开头」、点击进度条或五线谱跳转对齐步骤；结束后可「再练一遍」。
  - 跟弹期间暂停谱面自动演奏，避免谱面替你弹奏；退出跟弹后恢复普通自动播放。

## 美得理 SAP200 连接方法

SAP200 官方规格支持 USB MIDI（免驱）、5 级力度响应、半踏延音踏板与蓝牙 MIDI（面板五针口只有 MIDI OUT，连接电脑/平板优先用 USB 口）。

- 关闭琴自身扬声器、只听网页采样音色：按住面板【切换】键再按 `B4` 琴键（本机键盘发声开/关）。再次执行可恢复。
- 想让 SAP200 的扬声器播放网页声音：保持 USB 线连接（SAP200 的 USB 接口支持双向 USB 音频），将系统声音输出选择为美得理 USB 音频设备。

### iPad（USB 直连）

iPadOS 自带 **Safari 不支持 Web MIDI API**（iPad 上的 Chrome 同样基于 WebKit，也不支持）。因此不要把网页直接开在 Safari 里等键盘响应：

1. 硬件连接：
   - USB-C 接口 iPad：使用 USB-C 转 USB-B 打印线直连 SAP200，或用 USB-C 扩展坞 + 原装 USB-B 线。
   - Lightning 接口 iPad：使用「闪电转 USB 3 相机转换器」（或带供电的 USB 转接器）连接 SAP200 USB 线。
2. 在 App Store 安装免费的 [MIDIWeb Browser](https://apps.apple.com/app/midiweb-browser/id6757226617)（或同类支持 Web MIDI 的 iOS 浏览器，如 Web MIDI Browser）。这类 App 内部通过原生 CoreMIDI 桥接出标准 `navigator.requestMIDIAccess`。
3. 在 MIDIWeb Browser 的地址栏输入 NAS 上的 PianoVis 地址（如 `http://192.168.1.50:8080`）打开，进入任意曲目演奏页，点左下角「键盘 / 跟弹」→「连接 MIDI 键盘」，在浏览器提示中允许 MIDI 权限，设备列表会出现 `MEDELI SAP200 MIDI ...`。
4. 首次点击页面按钮时即完成网页音频解锁；随后点击「跟弹练习」开始。

### 电脑（Mac / Windows）

- 使用 **Chrome / Edge**（支持 Web MIDI 的浏览器）通过 **HTTPS** 或 **localhost** 访问页面。局域网纯 HTTP（如 `http://192.168.x.x:8080`）属于非安全上下文，浏览器会隐藏 `requestMIDIAccess`。
- 若 NAS 只有 HTTP，可在电脑上临时端口转发后访问 localhost：
  `ssh -L 8080:127.0.0.1:8080 <user>@<NAS_IP>`，然后在 Chrome 打开 `http://localhost:8080`。
- macOS 不建议用自带 Safari（同样不支持 Web MIDI；除非自行安装第三方 Safari Web MIDI 扩展）。

## 模块化与上游同步边界

所有新代码集中在独立目录 `src/midiPractice/`，不改动上游的 3D 场景、琴键类、`ControlBar`、设置持久化结构或 8 个 locale 文件：

- `webMidi.ts`：Web MIDI 消息解析与设备生命周期管理（无外部依赖，不请求 sysex 权限）。
- `followAlong.ts`：纯跟弹分组与会话状态机（无 React / 音频副作用）。
- `messages.ts`：组件自带的 8 语言文案字典。
- `styles.ts` + `MiniKeyboard.tsx` + `MidiPracticeDock.tsx`：自包含 UI、样式注入与面板交互。

对上游源文件的唯一改动是 `src/components/VisualizerPage.tsx` 中的集中接线（约 50 行）：

1. 引入并渲染 `<MidiPracticeDock>`（位于 `stage-workspace` 末尾，绝对定位悬浮，不占布局流）。
2. 4 个 ref（`midiPedalRef`、`midiPracticeActiveRef`、`midiPracticeActionsRef`）与 `updateManualPedal` 合并 MIDI 踏板来源。
3. `handleTogglePlay` / `handleRestart` / `handleSeekBeat` 开头在跟弹模式下转发给面板动作；`handleUserNoteOn/Off` 与电脑键盘弹奏委托给面板统一发声与状态跟踪。
4. `handleSnapshot` 中跟弹期间不叠加谱面自动踏板状态。

后续合并上游 `master` 若在此处出现冲突，只需保留上述挂接点即可。单元测试位于 `scripts/web_midi_practice.test.mjs`（已加入 `npm test`）。
