# PianoVis — App Store Connect Metadata (`68a560f`)

> Ready-to-paste metadata for **App Store Connect** (`com.ypw.pianovis`, version `1.0.0`) in both **Simplified Chinese (`zh-Hans`)** and **English (`en-US`)**.
>
> Architecture: **iOS App** (`SwiftUI` + `SceneKit/Metal` + `AVAudioEngine` + `Canvas` grand staff + pure-Swift glTF 2.0 crystal hands). Zero network requests at runtime.
>
> All catalog counts are verified against commit `68a560f` (`1,355` total pieces: `5` built-in + `1,350` bundled `scores/*.json`, over `1.5M` note events).
>
> **Important pre-submission note:** Before submitting the full `68a560f` catalog to App Store Review, read the **Guideline 5.2.1 Copyright Advisory** in [RELEASE_CHECKLIST.md](./RELEASE_CHECKLIST.md). If you switch to a public-domain-only catalog build before release, update the catalog counts and genre bullets in both locales below to match that build.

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
| **App Privacy** | **Data Not Collected** (zero tracking, zero analytics, zero accounts, zero network requests) |
| **Privacy Policy URL** | `https://<your-domain-or-github-pages>/privacy-policy.html` *(host `ios/appstore/privacy-policy.html`)* |
| **Support URL** | `https://<your-domain-or-github-pages>/support.html` *(host `ios/appstore/support.html`)* |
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
内置 1355 首分级曲库与 Salamander 三角钢琴采样，88 键 3D 演奏舞台、25 骨骼水晶双手自然指法、瀑布流与五线谱大谱表同步显示，并搭载实时共振峰唱名跟唱引擎。支持 iPhone 横竖屏锁定、折叠屏与 iPad 大屏练习，无广告、无需联网。
```
*(162 chars)*

### Keywords *(≤ 100 chars, comma-separated, no spaces wasted)*
```text
钢琴,3D钢琴,钢琴练习,指法,五线谱,瀑布流,琴谱,视奏,唱名,简谱,车尔尼,拜厄,哈农,肖邦,古典钢琴,三角钢琴,节拍器,练琴,音乐教育
```
*(73 chars)*

### Description *(≤ 4000 chars)*
```text
PianoVis 是一款专为钢琴学习者与音乐爱好者打造的 3D 钢琴可视化演奏与指法练习应用。无需登录账号、无需联网，随时在 iPhone 与 iPad 上感受真实的 88 键三角钢琴视奏、指法拆解与声音表现。

【核心亮点】

• 88 键 3D 三角钢琴与多点触控自由弹奏
  基于 SceneKit 与 Metal 渲染的 88 键 3D 演奏舞台，呈现乌木漆面琴身、酒红色琴呢、香槟金铭牌与随延音踏板升起的黄铜制音栏。内置「经典 / 演奏者 / 电影」三组流畅切换视角，支持多指同时按压琴键与滑动滑奏，力度与触键发光自然反馈。

• 25 骨骼水晶半透明双手与自然指法
  采用纯 Swift glTF 2.0 解析器加载 25 骨骼手部模型，配合自定义 Metal 水晶菲涅尔玻璃材质与实时手部运动学动画，清晰呈现 1–5 指按压、手腕过渡与跨手避让动作，左右手分色标识，直观掌握每一拍的手位与指法安排。

• 瀑布流 & 五线谱双模式
  一键切换 3D 落下瀑布流与上谱下琴同步分屏的五线谱大谱表视图。支持点击或拖动五线谱任意小节即时跳转播放；同步支持指法（1–5）、唱名（Do Re）、音名（C4）、简谱（1 2 3）标注与力度记号显示，并可单独控制琴键文字标注。

• 64 复音 Salamander 三角钢琴引擎
  实时 64 复音音频引擎，内置 30 个 Salamander Grand Piano 高品质采样（Alexander Holm，CC-BY-3.0）、音乐厅级混响与即时多谐波合成兜底方案，联动三踏板组件与交互式延音踏板，飞行模式也能获得饱满、稳定的钢琴音色。

• 共振峰主旋律唱名跟唱
  内置开源 SolfeSinger 谐波人声音色库（MIT）与共振峰合成器，仅跟唱主旋律单音而不叠唱和弦，支持「首调 / 固定调」自由切换、独立人声音量调节以及瀑布流上方唱音歌词栏显示，辅助视唱与旋律记忆。

• 1,355 首分级曲库
  全库共收录 1,355 首经人体工学跨度与指法校验的完整曲目（含 5 首内置启蒙乐曲与 1,350 份本地乐谱 JSON，总计超过 150 万个音符事件），覆盖 1–10 级难度分级：
  - 启蒙音乐（78 首）：欢乐颂、生日快乐、小星星十二段变奏曲、绿袖子、奇异恩典、经典童谣与民谣
  - 练习曲（420 首）：拜厄 Op.101（108 首齐全）、车尔尼 Op.599（100 首齐全）/ 821 / 840 / 849 / 299（共 158 首）、哈农（43 首）、布格缪勒 Op.100 / 109（31 首）、克莱门蒂（18 首）、库劳（3 首）与巴赫 / 亨德尔练习（59 首）
  - 古典音乐（366 首）：巴赫《平均律键盘曲集》第一、二册全套（48 首）、肖邦练习曲 Op.10 / Op.25 与前奏曲 Op.28 全套、舒曼《童年情景》Op.15 全套、柴可夫斯基《四季》、贝多芬、莫扎特、李斯特、拉赫玛尼诺夫、德彪西、拉威尔、萨蒂等经典名作
  - 现代钢琴（46 首）：当代独奏与新世纪风格钢琴纯音乐
  - 影视原声（99 首）：经典电影、剧集、动漫与游戏原声钢琴改编
  - 流行音乐（346 首）：华语与欧美经典流行钢琴改编曲目

• 实用练琴与多维筛选工具
  支持 0.25x–1.5x 无级变速与原速复位、左手 / 右手 / 双手分练、木鱼强弱拍节拍器、瀑布流下落速度调节、快速曲目与作曲家搜索、难度级数 / 调号 / 分类分组筛选、钢琴卷帘封面预览及本地播放次数排序。

• 为 iPhone 与 iPad 打造
  支持中英文双语与日间 / 夜间双主题；全面适配刘海屏、灵动岛、折叠屏与底部安全区域；iPhone 支持横竖屏切换与横屏锁定以获得宽阔的 88 键视野，iPad 提供沉浸式大屏分栏与多小节乐谱体验；开启机身静音开关仍可正常外放练琴。

• 隐私友好・零追踪
  不发起联网请求、无账号体系、无广告、无第三方统计追踪。所有界面偏好与本地播放记录仅保存在您的设备中。
```
*(1,856 chars)*

### What's New *(1.0.0 — optional for initial release)*
```text
PianoVis iOS 首个正式版本上线：
• 内置 1,355 首分级钢琴曲库、钢琴卷帘封面预览与 30 个 Salamander 采样
• 88 键 3D 舞台、25 骨骼水晶双手动画与交互式黄铜三踏板
• 瀑布流与上谱下琴同步五线谱双模式，0.25x–1.5x 变速与单双手分练
• 64 复音钢琴引擎与实时共振峰首调 / 固定调唱名跟唱
• 支持 iPhone 横屏锁定、折叠屏与 iPad 适配、日夜主题与中英文切换
```
*(301 chars)*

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
88-key 3D grand piano practice app with 1,355 graded pieces, 25-bone crystal hands, split grand staff, and 64-voice Salamander piano sound. Zero ads or tracking.
```
*(162 chars)*

### Keywords *(≤ 100 chars, comma-separated, no spaces wasted)*
```text
piano,3d,fingering,sheet,music,waterfall,solfege,sightreading,czerny,beyer,chopin,classical,practice
```
*(100 chars)*

### Description *(≤ 4000 chars)*
```text
PianoVis is a 3D piano visualizer and fingering practice app for iPhone and iPad. Everything runs locally on device with zero runtime network requests, no account, no ads, and no tracking.

HIGHLIGHTS

• 88-Key 3D Grand Piano & Multi-Touch
  Explore a real-time 88-key 3D piano stage with ebony lacquer styling, burgundy felt, a champagne-gold nameplate, and an animated brass damper rail. Switch between Classic, Performer, and Cinema camera presets, or play the 3D keys directly with multi-touch polyphony, glissando drag, and velocity glow.

• 25-Bone Crystal Hands & Natural Fingering
  Translucent 25-bone hands rendered with Fresnel crystal highlights and real-time kinematics. Color-coded right and left hands show ergonomic 1–5 finger placement, wrist transitions, and crossover lifts without obscuring key labels.

• Waterfall & Split Grand Staff View
  Toggle between the 3D waterfall and a split grand staff synced directly above the animated 3D keyboard and hands. Tap or drag anywhere on the staff to seek. Show synchronized Fingering (1–5), Solfege (Do Re), Pitch (C4), or Jianpu (1 2 3) badges, dynamics, and optional key labels.

• 64-Voice Salamander Grand Piano Sound
  Real-time 64-voice sampler with 30 bundled Salamander Grand Piano samples (Alexander Holm, CC-BY-3.0), concert-hall reverb, harmonic synthesis fallback, and an interactive three-pedal lyre—warm tone even in Airplane Mode.

• Formant Solfege Singing
  Uses the bundled SolfeSinger voice bank (MIT) and a real-time formant synthesizer. Sings only the lead melody line (never chords), supports Movable Do and Fixed Do, offers independent vocal volume, and shows a live solfege bar above the stage.

• 1,355 Graded Piano Pieces
  Browse 1,355 bundled pieces (5 built-in starter arrangements + 1,350 local JSON scores, over 1.5M notes total), calibrated across Grades 1–10:
  - Beginner (78): Ode to Joy, Happy Birthday, Twinkle Variations, Greensleeves, Amazing Grace, folk songs, and starter melodies
  - Etudes (420): Beyer Op. 101 (all 108), Czerny Op. 599 (all 100) / 821 / 840 / 849 / 299 (158 total), Hanon (43), Burgmüller Op. 100 & 109 (31), Clementi (18), Kuhlau (3), and Bach/Handel studies (59)
  - Classical (366): Complete Bach Well-Tempered Clavier Books I & II (48), Chopin Etudes Op. 10 & 25 and Preludes Op. 28, Schumann Scenes from Childhood Op. 15, Tchaikovsky The Seasons, plus works by Beethoven, Mozart, Liszt, Rachmaninoff, Debussy, Ravel, Satie, and more
  - Modern Piano (46): Contemporary solo piano and new-age pieces
  - Soundtracks (99): Film, TV, anime, and video game piano arrangements
  - Pop (346): Chinese and Western pop piano arrangements

• Focused Practice Tools & Fast Filtering
  Adjust tempo from 0.25x to 1.5x with one-tap reset, practice Left, Right, or Both Hands, enable the woodblock metronome, tune waterfall speed, browse piano-roll previews, and filter by category, grade (1–10), key, composer/artist, play counts, or search.

• Crafted for iPhone & iPad
  Supports English and Simplified Chinese with Dark and Light themes. Respects Dynamic Island, notches, foldable screens, and safe areas. Includes an iPhone landscape lock toggle for a wide 88-key view, universal iPad layout, and media playback audio that works with the silent switch on.

• Private by Design
  Zero network calls at runtime, no sign-up, no analytics, and no ads. Preferences and local play counts stay strictly on your device.
```
*(3,629 chars)*

### What's New *(1.0.0 — optional for initial release)*
```text
Initial iOS release of PianoVis:
• 1,355 graded piano pieces bundled with 30 Salamander grand piano samples
• 88-key 3D stage, 25-bone crystal hands, and interactive 3-pedal lyre
• Waterfall & split grand staff with 3D hands, 0.25x–1.5x speed, LH/RH/Both practice
• 64-voice sampler + formant solfege singing (Movable Do / Fixed Do)
• iPhone landscape lock, foldable & iPad layout, Dark/Light & EN/ZH themes
```
*(527 chars)*

---

## App Review Information & Review Notes

### Contact Information *(fill before submission)*
| Field | Value |
| --- | --- |
| **First Name** | `Peiwen` |
| **Last Name** | `Yang` |
| **Phone Number** | `<+86 / +1 your phone>` |
| **Email Address** | `<your-review-contact@example.com>` |
| **Sign-In Required** | **No** (no user accounts or login exist in the app) |

### Review Notes *(paste into App Store Connect → App Review Information → Notes)*
```text
Thank you for reviewing PianoVis!

1. Zero Network Requests / All Resources Bundled
   PianoVis is built with SwiftUI, SceneKit/Metal, Canvas, and AVAudioEngine — with zero third-party SDKs, no embedded browser/server, no login, and zero network requests at runtime.
   All 1,355 piano scores, preview pack (song-previews.v1.bin), 30 Salamander Grand Piano MP3 samples, the SolfeSinger harmonic voice bank (voice-bank.json), and 3D hand models (left.glb / right.glb, loaded by a pure-Swift glTF 2.0 parser) are bundled directly inside the app (NativeData/).

2. Local-Only Storage
   Only four non-sensitive preference keys are written to UserDefaults.standard on device:
   - pianovis.lang.v1 (interface language)
   - pianovis.theme.v1 (Dark/Light appearance)
   - pianovis.settings.v1 (practice & display settings)
   - pianovis.playCounts.v1 (local play counts for sorting)
   Nothing ever leaves the device.

3. Audio & Silent Switch Behavior
   AVAudioSession is configured off the main thread with category .playback so the 64-voice AVAudioEngine piano sampler and formant solfege synthesizer play immediately during practice even if the iPhone Ring/Silent switch is enabled.

4. Quick Review Walkthrough
   - Launch PianoVis: lands directly on the bilingual repertoire library (use the ZH/EN toggle at the top to switch languages; Dark/Light theme toggle beside it).
   - Tap any piece (e.g., "Happy Birthday" or "Ode to Joy" under Beginner) to enter the 3D Visualizer.
   - Tap Play in the bottom bar to hear the Salamander grand piano and watch the 25-bone crystal hands animate on the 88 keys.
   - Toggle between "Waterfall" and "Sheet" (native Canvas grand staff) in the top bar; tap or drag any measure in Sheet view to seek.
   - Open Settings (gear icon) to enable "Vocal Solfège" (Movable Do / Fixed Do formant synthesis), choose camera presets, toggle hands/key labels, or adjust waterfall speed.
   - On iPhone, tap the orientation button in the top bar (or rotate the device) to lock landscape mode for a full-width 88-key view.

5. Encryption & Privacy
   - ITSAppUsesNonExemptEncryption is set to false (no custom/non-exempt encryption).
   - Zero data collection, zero tracking, zero ads, and zero external endpoints.
```
