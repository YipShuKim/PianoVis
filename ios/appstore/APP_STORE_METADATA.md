# PianoVis — App Store Connect Metadata

> Ready-to-paste metadata for **App Store Connect** (`com.ypw.pianovis`, version `1.0.0`) in both **Simplified Chinese (`zh-Hans`)** and **English (`en-US`)**.
>
> Architecture: **iOS App** (`SwiftUI` + `SceneKit/Metal` + `AVAudioEngine` + `Canvas` grand staff + pure-Swift glTF 2.0 crystal hands). Zero background or startup network requests.
>
> Default App Store build (`--edition=public-domain`): **986** public-domain graded pieces (**58** beginner / **481** etude / **447** classical), bundled inside a single Schema V2 `pianovis.sqlite` database.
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
| **App Privacy** | **Data Not Collected** (zero tracking, zero analytics, zero accounts, zero background requests; optional user-initiated URL import fetches only the URL submitted or confirmed by the user) |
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
内置 986 首分级曲库与 Salamander 三角钢琴采样，88 键 3D 舞台、25 关节水晶双手自然指法、瀑布流与五线谱大谱表同步显示，搭载实时共振峰唱名跟唱，并支持用户主动导入本地 MIDI 与外部曲库包。无广告、启动零联网。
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

• 986 首内置分级曲库
  应用内置 986 首经跨度与指法校验的完整曲目，统一封装在单一 Schema V2 SQLite 曲库文件中，覆盖 1–10 级难度分级：
  - 启蒙音乐（58 首）：欢乐颂、生日快乐、小星星变奏曲、绿袖子、奇异恩典及经典传统民谣与入门旋律
  - 练习曲（481 首）：拜厄 Op.101、车尔尼 Op.599 / 821 / 840 / 849 / 299、哈农、布格缪勒 Op.100 / 109、克莱门蒂、库劳以及巴赫、亨德尔经典练习
  - 古典音乐（447 首）：巴赫《平均律键盘曲集》、肖邦练习曲与前奏曲、舒曼《童年情景》、柴可夫斯基《四季》，以及贝多芬、莫扎特、李斯特、德彪西、萨蒂等经典钢琴作品

• 曲库管理与用户自主导入
  内置「曲库管理」页面，支持查看当前曲库状态、版本、体积、分类统计与来源归属明细。您可以：
  - 导入本地单首 `.mid` / `.midi` 文件即刻演奏（仅保存于本机）
  - 导入本地 `.sqlite` / `.pvlib` / `.db` 曲库包，或在主动填写、粘贴链接并点击确认后下载导入外部曲库包与清单 JSON
  - 自由选择「自动识别 / 合并去重 / 整库替换」导入模式，按曲目编号与内容摘要自动去重
  - 随时一键「恢复内置曲库」，同时完整保留界面设置、播放计数与已导入的 MIDI 曲目

• 实用练琴与多维筛选工具
  支持 0.25x–1.5x 无级变速与原速复位、左手 / 右手 / 双手分练、木鱼强弱拍节拍器、瀑布流下落速度调节、快速曲目与作曲家搜索、难度级数 / 调号 / 分类分组筛选、钢琴卷帘封面预览及本地播放次数排序。

• 播放列表队列与后台控制
  支持列表循环、单曲循环与随机播放三种队列模式，可随时切换上一首 / 下一首。返回桌面或锁屏后音频仍可继续播放，并可通过控制中心（右上角下拉）与锁屏媒体卡片执行播放、暂停、上一首、下一首及进度拖动；进入后台后自动暂停 3D 渲染以节省电量。

• 为 iPhone 与 iPad 打造
  支持中英文双语与日间 / 夜间双主题；全面适配刘海屏、灵动岛、折叠屏与底部安全区域；iPhone 支持横竖屏切换与横屏锁定以获得宽阔的 88 键视野，iPad 提供沉浸式大屏分栏与多小节乐谱体验；开启机身静音开关仍可正常外放练琴。

• 隐私友好・默认零联网
  无账号体系、无广告、无第三方统计追踪。启动与日常练琴期间不发起任何网络请求，仅在您主动点击下载或确认外部链接时向您指定的地址发起单次请求。所有界面偏好与本地播放记录仅保存在您的设备中。
```

### What's New *(1.0.0 — optional for initial release)*
```text
PianoVis iOS 首个正式版本上线：
• 内置 986 首分级钢琴曲库（启蒙 58 / 练习曲 481 / 古典 447）与 30 个 Salamander 采样
• 88 键 3D 舞台、25 关节水晶双手动画与交互式黄铜三踏板
• 瀑布流与上谱下琴同步五线谱双模式，0.25x–1.5x 变速与单双手分练
• 64 复音钢琴引擎与实时共振峰首调 / 固定调唱名跟唱
• 新增曲库管理：支持导入本地 MIDI、外部 SQLite 曲库包与链接按需下载，并可随时恢复内置曲库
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
88-key 3D piano practice app with 986 built-in pieces, 25-joint crystal hands, split grand staff, Salamander audio, and local MIDI / SQLite library import.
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

• 986 Built-in Graded Pieces
  Single Schema V2 SQLite library across Grades 1–10:
  - Beginner (58): Ode to Joy, Happy Birthday, Twinkle Variations, Greensleeves, Amazing Grace, folk melodies, and starter pieces
  - Etudes (481): Beyer Op. 101, Czerny Op. 599/821/840/849/299, Hanon, Burgmüller Op. 100 & 109, Clementi, Kuhlau, Bach, and Handel
  - Classical (447): Bach Well-Tempered Clavier, Chopin Etudes & Preludes, Schumann, Tchaikovsky, Beethoven, Mozart, Liszt, Debussy, Satie, and more

• Score Library Manager & User-Initiated Import
  Inspect library status, version, size, counts, and source attributions:
  - Import local `.mid` / `.midi` files for on-device playback
  - Import `.sqlite` / `.pvlib` / `.db` packs, or enter/confirm a user-supplied URL or manifest JSON
  - Choose Auto, Merge (deduplicated by song ID and content hash), or Replace
  - Reset to the built-in 986 pieces anytime while preserving settings, play counts, and MIDI files

• Focused Practice Tools & Fast Filtering
  Adjust tempo 0.25x–1.5x with reset, practice Left, Right, or Both Hands, enable the woodblock metronome, tune waterfall speed, browse piano-roll previews, and filter by category, grade (1–10), key, composer, play counts, or search.

• Playlist Queue & Background Audio
  List Loop, Single Loop, or Shuffle modes with previous/next controls. Audio continues on the Home Screen or Lock Screen, with play, pause, previous, next, and scrub controls in Control Center and on the Lock Screen. 3D Metal rendering pauses in the background to save battery.

• Crafted for iPhone & iPad
  English and Simplified Chinese with Dark and Light themes, safe-area support for Dynamic Island, notches, and foldables, landscape lock for wide 88-key viewing, universal iPad layout, and playback with the silent switch on.

• Private by Design & iCloud Sync
  No sign-up, analytics, ads, or startup network calls. External libraries, imported MIDI files, settings, and play counts sync via your private iCloud account (Files → iCloud Drive → PianoVis). External downloads occur only when you tap Download & Import or confirm a link.
```

### What's New *(1.0.0 — optional for initial release)*
```text
Initial iOS release of PianoVis:
• 986 built-in piano pieces (58 beginner / 481 etude / 447 classical) and 30 Salamander samples
• 88-key 3D stage, 25-joint crystal hands, and interactive 3-pedal lyre
• Waterfall & split grand staff with 3D hands, 0.25x–1.5x speed, LH/RH/Both practice
• 64-voice sampler + formant solfege singing (Movable Do / Fixed Do)
• Score Library manager with local MIDI import, SQLite/URL library import, and one-tap reset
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

1. Public-Domain Bundled Library & Zero Startup Network Requests
   PianoVis is built with SwiftUI, SceneKit/Metal, Canvas, and AVAudioEngine — with zero third-party SDKs, no embedded browser/server, no login, and zero background or startup network requests.
   All 986 built-in public-domain piano scores (58 beginner, 481 etude, 447 classical) and their piano-roll previews are stored in a single Schema V2 SQLite database (NativeData/pianovis.sqlite), alongside 30 Salamander Grand Piano MP3 samples, the SolfeSinger harmonic voice bank (voice-bank.json), and 3D hand models (left.glb / right.glb, loaded by a pure-Swift glTF 2.0 parser).

2. Optional User-Initiated Library & MIDI Import
   Users can tap "Library" in the top bar (or open Settings → Score Library) to:
   - Import local .mid / .midi files for on-device playback.
   - Import local .sqlite / .pvlib / .db score library packages, or explicitly paste/confirm a user-provided HTTPS/HTTP URL or manifest JSON.
   No URL is hardcoded in the app, and no automatic download occurs on launch or when opening a pianovis:// link — users always review the host and path and tap "Confirm & Import". Users can reset back to the built-in 986 public-domain library at any time.

3. Local Storage & Private iCloud Sync
   Only four non-sensitive preference keys are written to UserDefaults.standard on device:
   - pianovis.lang.v1 (interface language)
   - pianovis.theme.v1 (Dark/Light appearance)
   - pianovis.settings.v1 (practice & display settings)
   - pianovis.playCounts.v1 (local play counts for sorting)
   When signed into iCloud, those preferences sync via NSUbiquitousKeyValueStore, and imported libraries/MIDI pieces sync inside the user's private iCloud Drive container (iCloud.com.ypw.pianovis, visible in Files → iCloud Drive → PianoVis). The developer has zero access to user iCloud data. SQLite always opens local sandbox copies under Application Support/PianoVis/Library/.

4. Audio & Silent Switch Behavior
   AVAudioSession is configured off the main thread with category .playback so the 64-voice AVAudioEngine piano sampler and formant solfege synthesizer play immediately during practice even if the iPhone Ring/Silent switch is enabled.

5. Background Audio Mode (UIBackgroundModes: audio) — Guideline 2.5.4
   UIBackgroundModes: audio is strictly used so piano playback continues smoothly when the user returns to the Home Screen or locks the device. It is paired with MPNowPlayingInfoCenter and MPRemoteCommandCenter to support play, pause, toggle play/pause, next track, previous track, and scrub/playback position controls on the Lock Screen and in Control Center. Immediately upon entering the background, SceneKit/Metal rendering and CADisplayLink frame updates pause completely, leaving only the lightweight audio playback timer running to save battery.

6. Quick Review Walkthrough
   - Launch PianoVis: lands directly on the bilingual 986-piece public-domain library (use the ZH/EN toggle at the top to switch languages; Dark/Light theme toggle beside it).
   - Tap "Library" in the top bar to inspect current library status, categories, installed packs, and import options (local file, URL, or MIDI).
   - Tap any piece (e.g., "Ode to Joy" or "Happy Birthday" under Beginner) to enter the 3D Visualizer.
   - Tap Play in the bottom bar to hear the Salamander grand piano and watch the 25-joint crystal hands animate on the 88 keys.
   - Tap Play → return to the Home Screen or lock the device / pull down Control Center (top-right corner) → verify playback continues and pause, play, previous, and next controls work.
   - Toggle between "Waterfall" and "Sheet" (Canvas grand staff) in the top bar; tap or drag any measure in Sheet view to seek.
   - Open Settings (gear icon) to enable "Vocal Solfège" (Movable Do / Fixed Do formant synthesis), choose camera presets, inspect dynamic open-source credits, or manage the library.
   - On iPhone, tap the orientation button in the top bar (or rotate the device) to lock landscape mode for a full-width 88-key view.

7. Encryption & Privacy
   - ITSAppUsesNonExemptEncryption is set to false (no custom/non-exempt encryption).
   - Zero data collection, zero tracking, zero ads, and zero developer-hosted analytics or cloud endpoints.
```
