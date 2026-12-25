# PianoVis — App Store Connect Metadata

> Ready-to-paste metadata for **App Store Connect** (`com.ypw.pianovis`, version `1.0.0`) in both **Simplified Chinese (`zh-Hans`)** and **English (`en-US`)**.
>
> Architecture: **iOS App** (`SwiftUI` + `SceneKit/Metal` + `AVAudioEngine` + `Canvas` grand staff + pure-Swift glTF 2.0 crystal hands). Zero background or startup network requests.
>
> Default App Store build (`--edition=public-domain`): graded public-domain piano library (beginner, etude, and classical categories), bundled inside a single Schema V2 `pianovis.sqlite` database.
>
> **Guideline 5.2.1 Note:** The default `--edition=public-domain` catalog excludes contemporary copyrighted pop, soundtrack, and modern solo repertoire. See [RELEASE_CHECKLIST.md](./RELEASE_CHECKLIST.md) for edition export flags and copyright verification details.

---

## Global App Store Connect Settings

| Field | Value |
| --- | --- |
| **Bundle ID** | `com.ypw.pianovis` |
| **SKU** | `pianovis-ios-1` (suggested) |
| **Primary Language** | Simplified Chinese (`zh-Hans`) or English (`en-US`) |
| **Platforms** | iOS (Universal: iPhone + iPad, iOS 16.0+) |
| **Primary Category** | **Music** |
| **Secondary Category** | **Education** |
| **Age Rating** | **4+** (No violence, profanity, gambling, UGC, web browsing, or ads) |
| **Price** | Free (recommended) — update in App Store Connect if priced |
| **Copyright** | `2026 Peiwen Yang` |
| **Export Compliance** | `ITSAppUsesNonExemptEncryption = false` (No non-exempt encryption) |
| **App Privacy** | **Data Not Collected** (zero tracking, zero analytics, zero accounts, zero custom networking code; Apple iCloud only for private device sync) |
| **Privacy Policy URL** | `https://piano.ypw.io/privacy-policy.html` *(hosted from `public/privacy-policy.html`)* |
| **Support URL** | `https://piano.ypw.io/support.html` *(hosted from `public/support.html`)* |
| **Marketing URL** *(optional)* | `https://github.com/ypwhs/PianoVis` |

---

## Simplified Chinese (`zh-Hans`)

### App Name *(≤ 30 chars)*
```text
PianoVis 3D 钢琴可视化与指法
```
*(20 chars)*

### Subtitle *(≤ 30 chars)*
```text
88键三角钢琴・双手动画・指法练琴
```
*(17 chars)*

### Promotional Text *(≤ 170 chars — editable without new review)*
```text
内置丰富分级钢琴曲库与 Salamander 三角钢琴采样，88 键 3D 舞台、25 关节水晶双手自然指法、瀑布流与五线谱大谱表同步显示，搭载实时共振峰唱名跟唱，支持 .pianodb / MIDI 本地导入与 iCloud 自动同步。无广告、纯本地运行。
```
*(122 chars)*

### Keywords *(≤ 100 chars, comma-separated, no spaces wasted)*
```text
钢琴,3D钢琴,钢琴练习,指法,五线谱,瀑布流,琴谱,视奏,唱名,简谱,车尔尼,拜厄,哈农,肖邦,古典钢琴,三角钢琴,节拍器,练琴,音乐教育
```
*(73 chars)*

### Description *(≤ 4000 chars)*
```text
PianoVis 是一款专为钢琴学习者与音乐爱好者打造的 3D 钢琴可视化演奏与指法练习应用。无需登录账号、默认无需联网，随时在 iPhone 与 iPad 上感受真实的 88 键三角钢琴视奏、指法拆解与声音表现。

【核心亮点】

• 88 键 3D 三角钢琴与多点触控自由弹奏
  基于 SceneKit 与 Metal 渲染的 88 键 3D 演奏舞台，呈现乌木漆面琴身、酒红色琴呢、香槟金铭牌与随延音踏板升起的黄铜制音栏。内置「经典 / 演奏者 / 电影」三组流畅切换视角，支持多指同时按压琴键与滑动滑奏，力度与触键发光自然反馈。

• 25 关节水晶半透明双手与自然指法
  采用纯 Swift glTF 2.0 解析器加载 25 关节手部模型，配合自定义 Metal 水晶菲涅尔玻璃材质与实时手部运动学动画，清晰呈现 1–5 指按压、手腕过渡与跨手避让动作，左右手分色标识，直观掌握每一拍的手位与指法安排。

• 瀑布流 & 五线谱双模式
  一键切换 3D 落下瀑布流与上谱下琴同步分屏的五线谱大谱表视图。支持点击或拖动五线谱任意小节即时跳转播放；同步支持指法（1–5）、唱名（Do Re）、音名（C4）、简谱（1 2 3）标注与力度记号显示，并可单独控制琴键文字标注。

• 64 复音 Salamander 三角钢琴引擎
  实时 64 复音音频引擎，内置 30 个 Salamander Grand Piano 高品质采样（Alexander Holm，CC-BY-3.0）、音乐厅级混响与即时多谐波合成方案，联动三踏板组件与交互式延音踏板，飞行模式也能获得饱满、稳定的钢琴音色。

• 共振峰主旋律唱名跟唱
  内置开源 SolfeSinger 谐波人声音色库（MIT）与共振峰合成器，仅跟唱主旋律单音而不叠唱和弦，支持「首调 / 固定调」自由切换、独立人声音量调节以及瀑布流上方唱音歌词栏显示，辅助视唱与旋律记忆。

• 内置分级钢琴曲库
  应用内置海量经跨度与指法校验的完整曲目，统一封装在单一 Schema V2 SQLite 曲库文件中，覆盖 1–10 级难度分级：
  - 启蒙音乐：欢乐颂、生日快乐、小星星变奏曲、绿袖子、奇异恩典及经典传统民谣与入门旋律
  - 练习曲：拜厄 Op.101、车尔尼 Op.599 / 821 / 840 / 849 / 299、哈农、布格缪勒 Op.100 / 109、克莱门蒂、库劳以及巴赫、亨德尔经典练习
  - 古典音乐：巴赫《平均律键盘曲集》、肖邦练习曲与前奏曲、舒曼《童年情景》、柴可夫斯基《四季》，以及贝多芬、莫扎特、李斯特、德彪西、萨蒂等经典钢琴作品

• 曲库管理与用户自主导入
  内置「曲库管理」页面，支持查看当前曲库状态、版本、体积、分类统计与来源归属明细。您可以：
  - 导入本地单首 `.mid` / `.midi` 文件即刻演奏（并随 iCloud 自动同步）
  - 通过「文件」、Safari 下载或隔空投送直接点开专属 `.pianodb` 曲库文件导入（标准 SQLite 3 单文件，兼容 `.sqlite` / `.db` 后缀），亦可放入 iCloud 云盘自动同步
  - 自由选择「自动识别 / 合并去重 / 整库替换」导入模式，按曲目编号与内容摘要自动去重
  - 随时一键「恢复内置曲库」，同时完整保留界面设置、播放计数与已导入的 MIDI 曲目

• 实用练琴与多维筛选工具
  支持 0.25x–1.5x 无级变速与原速复位、左手 / 右手 / 双手分练、木鱼强弱拍节拍器、瀑布流下落速度调节、快速曲目与作曲家搜索、难度级数 / 调号 / 分类分组筛选、钢琴卷帘封面预览及本地播放次数排序。

• 播放列表队列与后台控制
  支持列表循环、单曲循环与随机播放三种队列模式，可随时切换上一首 / 下一首。返回桌面或锁屏后音频仍可继续播放，并可通过控制中心（右上角下拉）与锁屏媒体卡片执行播放、暂停、上一首、下一首及进度拖动；进入后台后自动暂停 3D 渲染以节省电量。

• 为 iPhone 与 iPad 打造
  支持中英文双语与日间 / 夜间双主题；全面适配刘海屏、灵动岛、折叠屏与底部安全区域；iPhone 支持横竖屏切换与横屏锁定以获得宽阔的 88 键视野，iPad 提供沉浸式大屏分栏与多小节乐谱体验；开启机身静音开关仍可正常外放练琴。

• 隐私友好・纯本地与 iCloud 同步
  无账号体系、无广告、无第三方统计追踪，不含任何自定义网络请求代码或自有后端服务器。所有界面偏好、本地播放记录与您自行导入的曲库仅保存在设备本地，并在登录同一 Apple ID 时通过 Apple 官方 iCloud 在本人设备间自动同步。
```

### What's New *(1.0.0 — optional for initial release)*
```text
PianoVis iOS 首个正式版本上线：
• 内置丰富分级钢琴曲库（启蒙 / 练习曲 / 古典）与 30 个 Salamander 采样
• 88 键 3D 舞台、25 关节水晶双手动画与交互式黄铜三踏板
• 瀑布流与上谱下琴同步五线谱双模式，0.25x–1.5x 变速与单双手分练
• 64 复音钢琴引擎与实时共振峰首调 / 固定调唱名跟唱
• 新增曲库管理：支持专属 .pianodb（兼容 .sqlite / .db）直接点开导入、本地 MIDI 导入、iCloud 自动同步与一键恢复内置曲库
• 新增播放列表队列（列表循环 / 单曲循环 / 随机播放、上一首 / 下一首）与后台音频播放及控制中心 / 锁屏媒体控制
• 支持 iPhone 横屏锁定、折叠屏与 iPad 适配、日夜主题与中英文切换
```

---

## English (`en-US`)

### App Name *(≤ 30 chars)*
```text
PianoVis: 3D Piano & Fingering
```
*(30 chars)*

### Subtitle *(≤ 30 chars)*
```text
88 Keys, 3D Hands & Sheet View
```
*(30 chars)*

### Promotional Text *(≤ 170 chars — editable without new review)*
```text
88-key 3D piano practice app with a rich built-in piano library, 25-joint crystal hands, split grand staff, Salamander audio, .pianodb/MIDI import & iCloud sync.
```
*(160 chars)*

### Keywords *(≤ 100 chars, comma-separated, no spaces wasted)*
```text
piano,3d,fingering,sheet,music,waterfall,solfege,sightreading,czerny,beyer,chopin,classical,practice
```
*(100 chars)*

### Description *(≤ 4000 chars)*
```text
PianoVis is a 3D piano visualizer and fingering practice app for iPhone and iPad. Practice on device with no account, no ads, no tracking, and zero startup network requests.

HIGHLIGHTS

• 88-Key 3D Grand Piano & Multi-Touch
  Real-time 88-key 3D stage with ebony lacquer, burgundy felt, a champagne-gold nameplate, and an animated brass damper rail. Switch Classic, Performer, and Cinema cameras, or play with multi-touch polyphony, glissando drag, and velocity glow.

• 25-Joint Crystal Hands & Natural Fingering
  Translucent 25-joint hands with Fresnel crystal shading and real-time kinematics. Color-coded hands show ergonomic 1–5 finger placement, wrist transitions, and crossover lifts without obscuring key labels.

• Waterfall & Split Grand Staff View
  Toggle between the 3D waterfall and a split grand staff synced above the 3D keyboard. Tap or drag the staff to seek. Show Fingering (1–5), Solfege (Do Re), Pitch (C4), or Jianpu (1 2 3) badges, dynamics, and optional key labels.

• 64-Voice Salamander Grand Piano Sound
  64-voice sampler with 30 Salamander Grand Piano samples (Alexander Holm, CC-BY-3.0), concert-hall reverb, harmonic fallback, and an interactive three-pedal lyre—warm tone even in Airplane Mode.

• Formant Solfege Singing
  Built-in SolfeSinger voice bank (MIT) and formant synthesizer sing only the lead melody line (never chords), with Movable Do and Fixed Do, independent vocal volume, and a live solfege bar.

• Built-in Graded Piano Library
  Single Schema V2 SQLite library across Grades 1–10:
  - Beginner: Ode to Joy, Happy Birthday, Twinkle Variations, Greensleeves, Amazing Grace, folk melodies, and starter pieces
  - Etudes: Beyer Op. 101, Czerny Op. 599/821/840/849/299, Hanon, Burgmüller Op. 100 & 109, Clementi, Kuhlau, Bach, and Handel
  - Classical: Bach Well-Tempered Clavier, Chopin Etudes & Preludes, Schumann, Tchaikovsky, Beethoven, Mozart, Liszt, Debussy, Satie, and more

• Score Library Manager & User-Initiated Import
  Inspect library status, version, size, counts, and source attributions:
  - Import local `.mid` / `.midi` files for on-device playback with iCloud sync
  - Open dedicated `.pianodb` library files directly from Files, Safari downloads, or AirDrop (standard SQLite 3 format; compatible with `.sqlite` / `.db`)
  - Choose Auto, Merge (deduplicated by song ID and content hash), or Replace
  - Reset to the built-in library anytime while preserving settings, play counts, and MIDI files

• Focused Practice Tools & Fast Filtering
  Adjust tempo 0.25x–1.5x with reset, practice Left, Right, or Both Hands, enable the woodblock metronome, tune waterfall speed, browse piano-roll previews, and filter by category, grade (1–10), key, composer, play counts, or search.

• Playlist Queue & Background Audio
  List Loop, Single Loop, or Shuffle modes with previous/next controls. Audio continues on the Home Screen or Lock Screen, with play, pause, previous, next, and scrub controls in Control Center and on the Lock Screen. 3D Metal rendering pauses in the background to save battery.

• Crafted for iPhone & iPad
  English and Simplified Chinese with Dark and Light themes, safe-area support for Dynamic Island, notches, and foldables, landscape lock for wide 88-key viewing, universal iPad layout, and playback with the silent switch on.

• Private by Design & Apple iCloud Sync
  No sign-up, analytics, ads, developer servers, or custom networking code. External libraries, imported MIDI files, settings, and play counts live locally on device and sync solely through your private Apple iCloud account (Files → iCloud Drive → PianoVis).
```

### What's New *(1.0.0 — optional for initial release)*
```text
Initial iOS release of PianoVis:
• Built-in graded piano library (beginner, etudes, classical) and 30 Salamander samples
• 88-key 3D stage, 25-joint crystal hands, and interactive 3-pedal lyre
• Waterfall & split grand staff with 3D hands, 0.25x–1.5x speed, LH/RH/Both practice
• 64-voice sampler + formant solfege singing (Movable Do / Fixed Do)
• Score Library manager with .pianodb / .sqlite / MIDI local import, iCloud sync, and one-tap reset
• Playlist queue (list loop, single loop, shuffle, prev/next) plus background audio playback with Control Center & Lock Screen media controls
• iPhone landscape lock, foldable & iPad layout, Dark/Light & EN/ZH themes
```

---

## App Review Information & Review Notes

### Contact Information *(fill before submission)*
| Field | Value |
| --- | --- |
| **First Name** | `Peiwen` |
| **Last Name** | `Yang` |
| **Phone Number** | `<+86 / +1 your phone>` |
| **Email Address** | `ypw@dlcv.ai` |
| **Sign-In Required** | **No** (no user accounts or login exist in the app) |

### Review Notes *(paste into App Store Connect → App Review Information → Notes)*
```text
Thank you for reviewing PianoVis!

1. Public-Domain Library & Zero Custom Networking Code
PianoVis uses SwiftUI, SceneKit/Metal, Canvas, and AVAudioEngine — zero third-party SDKs, no embedded browser/server, no login, no developer backend, and zero URLSession/URLRequest APIs anywhere in the app source. All built-in public-domain scores (beginner, etude, classical) and previews live in a single Schema V2 SQLite file (NativeData/pianovis.sqlite), alongside 30 Salamander MP3 samples, SolfeSinger voice-bank.json, and hand models (left.glb/right.glb).

2. Optional Local Library (.pianodb) & MIDI Import
Tap "Library" (or Settings → Score Library) to import local .mid/.midi files or .pianodb library files (PianoVis's dedicated extension for standard SQLite 3 single files, LSHandlerRank = Owner; also compatible with .sqlite/.db) directly from Files, Safari downloads, AirDrop, or the in-app picker. No URL download feature or custom URL scheme exists. Users can export their current library as .pianodb and reset to the built-in library anytime.

3. Local Storage & Private iCloud Sync
Only four non-sensitive preference keys are stored in UserDefaults.standard: pianovis.lang.v1, pianovis.theme.v1, pianovis.settings.v1, and pianovis.playCounts.v1. When signed into iCloud, they sync via NSUbiquitousKeyValueStore, and imported libraries/MIDI pieces sync inside the user's private iCloud Drive container (iCloud.com.ypw.pianovis, visible in Files → iCloud Drive → PianoVis). The developer has zero access to user iCloud data. SQLite always opens local sandbox copies under Application Support/PianoVis/Library/.

4. Audio & Silent Switch Behavior
AVAudioSession uses .playback off the main thread so the 64-voice AVAudioEngine piano sampler and formant solfege synthesizer play even with the Ring/Silent switch on.

5. Background Audio Mode (UIBackgroundModes: audio) — Guideline 2.5.4
Used strictly so piano playback continues on the Home Screen or Lock Screen. Paired with MPNowPlayingInfoCenter and MPRemoteCommandCenter for play, pause, toggle, next, previous, and scrub controls in Control Center and on the Lock Screen. SceneKit/Metal and CADisplayLink pause completely in the background to save battery.

6. Quick Review Walkthrough
- Launch PianoVis: opens directly to the bilingual built-in library (ZH/EN and Dark/Light toggles at top).
- Tap "Library" to inspect status, categories, packs, and local import/export (.pianodb, .sqlite, .mid, iCloud Drive).
- Open any piece (e.g., "Ode to Joy") and tap Play to hear Salamander audio and see 25-joint crystal hands on 88 keys.
- Return to Home Screen or lock device / pull down Control Center → verify background playback and remote controls.
- Toggle Waterfall / Sheet (tap/drag staff to seek), check Settings → Vocal Solfège (Movable/Fixed Do) and dynamic credits, and test landscape lock on iPhone.

7. Encryption & Privacy
ITSAppUsesNonExemptEncryption = false. Zero data collection, zero tracking, zero ads, and zero developer-hosted endpoints.
```
