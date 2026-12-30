# PianoVis 开发与产品规范

本仓库（`ypwhs/PianoVis`，MIT 开源，默认分支 `master`）为 3D 钢琴可视化演奏应用。新增或替换乐谱前先读 [乐谱录入规范](docs/SCORE_INGESTION_GUIDE.md)，并在 [曲谱来源说明](docs/SCORE_SOURCES.md) 记录来源与核验结论。

## 工程、工作区与提交要求

- **分支与工作区**：改动在独立分支或独立工作树中完成（按当前操作系统习惯组织路径，不绑定具体系统目录）。合并并打完发布标签后，将临时工作树切回该发布标签（分离 HEAD）或移除临时工作树，并删除已合并的本地分支，同时同步 `master`。
- **发布标签（`vYYYY.M.D.P`）**：每次正式合并 `master` 并部署上线时，按 `vYYYY.M.D.P`（月、日无前导零，当天首版 `P=0`，同日多次发布递增 `P`，如 `v2026.12.21.0`）给 `master` 合并提交打附注标签并推送，严禁移动或覆盖已发布标签。先打标签再在该标签提交上执行 `npm run build` 与部署，使网页底部、`SettingsDrawer` 与 `<meta name="pianovis-version">` 显示的版本号与线上提交完全一致。
- **提交与署名**：提交信息用 `英文类型(范围): 中文简述`。提交说明、作者信息、PR 标题与正文、代码注释及公开文档中，严禁出现非本人共同作者署名（如 `Co-Authored-By`）或自动生成工具的名称与标识，也不写入服务器路径、本机绝对路径或个人私有信息。
- **全自托管与路由**：乐谱、Salamander 钢琴音频（MP3）与三维模型全部自托管，除鸿蒙网页字体 CDN（`fastly.jsdelivr.net`）外禁止外链其他外部内容分发网络（CDN）。曲目地址统一为 `/song/<原名外语或英语或拼音>`，不保留旧编号映射；误访问路径提供得体说明页，禁用简陋 404 页。
- **禁止入库的生成物**：严禁提交 `public/previews/song-previews.v1.bin`、`public/scores-manifest.json` 或截图文件（仅 `docs/images/` 中作为 README/文档配图的正式界面图允许入库）。所有单曲预览数据统一存在各自曲目 JSON（`public/scores/*.json`）第一行的 `preview` 字段，构建时由 Vite 自动打包。
- **单曲预览生成避坑**：更新单曲预览图请直接执行 `node scripts/generate_song_previews.mjs --song <id>`，避免使用 `npm run generate:previews -- --song <id>`（部分终端会吞掉 `--` 导致全库重生成）。
- **多乐器架构与代码复用**：拓展或维护小提琴等乐器前先读 [多乐器复用与架构规范](docs/MULTI_INSTRUMENT_ARCHITECTURE.md)。遵循“先复用再扩展”，直接参数化复用播放时钟、筛选状态与路由（`HomeFilterState` / `buildHomeUrl`）、播放底栏（`ControlBar`）、详情抽屉（`SongInfoDrawer`）、五线谱排版内核（`sheetEngraving`）及四层持久缓存；严禁在目录 TS 内联大段 `previewNotes`（封面预览统一构建期打包二进制 `.bin` 且不入库，目录数据走独立 `*-catalog-data` 分包）；必须采用记录 `sourceRepo`/`sourceFile` 的真实开源原谱（保留完整多音和弦与原版速度），并坚持网格实测顶点对齐、实录采样无峰直通总线、物理模型声画联动（暂停即静止）与真实持器人体工学第一视角。

## 性能、音频与三维交互

- **节奏与画质优先**：演奏节奏稳定与音频低延迟第一优先级；保持 4K 高清渲染（不降低 `MAX_BACKING_PIXELS = 8_500_000`，不关闭抗锯齿 `antialias: true`）。
- **播放与踏板**：仅前台播放，不弹系统后台媒体卡片；从钢琴演奏页返回曲库（含浏览器后退）时，须立即取消未发声的未来音符并保留当前正在发声的钢琴余韵与大厅混响自然淡出，禁止硬切断，同时保持切后台立即静音；桌面、iPad、iPhone 刷新或切屏返回后自动恢复发声；乐谱前瞻踏板与手动 `Shift`/鼠标踏板分层管理，松开即释放且兼容中文输入法键码。
- **三维手部与视角**：左键/单指拖空白 360° 自由旋转，右键/中键/双指平移缩放，点按琴键不与拖拽冲突；使用指腹自然触键，保持关节克制、消除果冻效应与双手重叠碰撞。

## 乐谱、五线谱、唱名与曲库

- **乐谱质量**：只收录人工编配钢琴独奏谱，拒收音频自动转谱；入库满足 `offGrid < 2%`、`rhStealsLhAccomp = 0`、`sameKey = 0`，保留原谱自然力度与踏板，不按个人喜好随意改写力度。
- **五线谱与唱名**：五线谱在各类屏幕比例下完整显示不裁切；和弦统一显示和弦名，不堆砌散音；唱名去掉八度数字，支持固定调/首调与显隐切换，严格过滤伴奏、流畅断句、不加“下一句”、不录对不上的歌词；人声唱音保持自然音域，消除气音炸耳、高音电音与快音结巴。
- **曲库、首图与文案**：曲库按热度加浏览器本地点击量加权排序，流行按歌手、古典按作曲家筛选；首图选取代表性 30–60 秒横轴纯瀑布流（无面积填充与跳线）；曲目介绍以 `detailedIntro` 为中英文唯一正文源，保持双语同步、零模板套话，不使用“骨骼”等生硬措辞。

## iOS 端测试、合规与合并前审查

- **按影响范围做真实验证**：原生代码在本机 Mac 编译并用模拟器运行相关 XCTest。禁止用正则搜索 Swift 源码代替运行测试，不为原生交互新增 Linux CI。仅修改规则或文档时核对条款、命令和触发路径即可。
- **自动测试全程静音**：测试进程从启动起隔离音频，模拟器与真机均不得连接扬声器、抢占音频会话或接管系统媒体控制。界面测试禁止延迟自动播放，音频测试使用离线渲染。网页自动化在浏览器进程内静音。不得修改电脑、设备或用户应用的音量、静音状态及偏好设置。无法保证静音时先停下可能外放的用例。
- **搜索框、输入法与列表交互**：复用现有内置曲库。用 `python3 ios/scripts/generate_xcodeproj.py` 生成常规工程，以 `xcodebuild test` 的 `-only-testing:PianoVisTests/PlaylistQueueTests` 运行相关单元测试。用 `python3 ios/scripts/generate_xcodeproj.py --ui-tests` 生成独立工程，运行 `ios/build/PianoVis.xcodeproj` 的 `PianoVisUITests` 方案。使用屏幕键盘，在曲库和播放列表验证首次滑动收起键盘、保留已确认文字、再次输入后点选并打开对应曲目。模拟器、真机与输入法组合状态的验证结果分别报告。
- **其他 iOS 改动**：按受影响模块选择用例。跨模块或涉及进出演奏页时，用 `bash ios/scripts/test_ios.sh --skip-export` 执行完整原生回归与页面切换检查。仅在内置资源缺失或相关源数据有变时准备资源。修改曲库导出逻辑时运行 `node --test scripts/ios_library_sqlite.test.mjs` 和 `bash ios/scripts/test_ios.sh`。
- **提交与合并 PR 前必查清单**：
  - **纯本地与 iCloud 边界（保障中国大陆区 ICP 备案例外）**：`ios/PianoVis/Sources` 严禁引入 `URLSession`、`URLRequest`、`CFNetwork`、`WKWebView`、`Darwin.socket` 等自定义网络接口或网址下载逻辑；`Info.plist` 保持 `CFBundlePackageType = APPL`、`UIBackgroundModes = audio`、`.pianodb` 专属文档类型（`com.ypw.pianovis.library`，`LSHandlerRank = Owner`，兼容 `.sqlite` / `.db`），不含 `CFBundleURLTypes`、`pianovis://` 或旧后缀 `.pvlib`。
  - **版权与合规一致性**：内置曲库默认 `--edition=public-domain`；Swift 源码与界面不引用 `SCORE_SOURCES.md`、不使用“完整曲库 / 公有领域”字样、商店文案不写死精确曲目数字；`ios/appstore/privacy-policy.html`、`ios/appstore/support.html` 与 `public/` 同名文件逐字节一致。
  - **音频、同步与交互核心要求**：实时音频保持音频线程无锁采样级排程与退后台平滑发声（锁屏与控制中心控制完整，退后台暂停 Metal 与五线谱刷新）；iCloud 同步保留 `.icloud` 未下载存根、内部状态放私有 `SyncData/`、就地打开 `.pianodb` 走 `NSFileCoordinator`；搜索输入防抖并隔离键盘安全区，进出演奏页无异常放大与返回突变。
  - **纯 iOS 改动隔离**：纯 iOS 改动不得触发或顺带重新部署网页应用（若更新隐私政策或支持页，仅同步对应静态 HTML）。
  - **TestFlight 仅推内测**：应用已正式上架 App Store，后续推送 TestFlight 仅做内部测试（处理完成后设非豁免加密为否并填写测试说明即可自动分发内测组），不再挂载外部测试组，也不提交外测审核；App Store 正式审核待用户明确确认后再提交。

## 自主协作、验收与交付习惯

- **自主推进与并行协作**：工程方案清晰时直接决定并端到端推进，不反复反问卡进度；对多轮提到的历史问题主动逐项清点核对。主控保持及时响应，耗时实现、批量审谱或构建发布可分发给并行成员，排查问题后顺手修完并验证，不只查不改。
- **按改动影响范围自查**：先定位受影响的功能和平台。开发中集中修改、定向验证，改动稳定后统一补齐必要回归。相同代码与资源已有有效结果时复用证据。编译、模拟器、曲库导出和高负载检查错开执行，限制并发，测试完成后关闭本次启动的模拟器。
  - 仅改 iOS 原生界面时按上方 iOS 清单执行，跳过全量 `npm test`、`npm run qa:check`、网页构建、指法审计和曲库导出。仅改网页时不启动手机、模拟器或原生编译。
  - 网页功能按模块运行对应测试。涉及网页构建、资源打包或曲库一致性时分别补 `npm run build` 或 `npm run qa:check`。跨模块改动影响广泛时再跑全量 `npm test`。共享逻辑改动覆盖实际使用它的各平台。
  - 手部、指法或相关曲谱改动按影响范围运行 `node scripts/fingering_benchmark.test.mjs`、`node --test scripts/etude_fingering.test.mjs` 与 `node scripts/audit_hand_key_alignment.mjs`。
  - 界面或三维视觉改动先复现，用目标平台采集同配置前后对比图（改前标红、改后标绿），目视核对。网页使用无界面浏览器，原生应用使用模拟器或真机。
- **直接合并上线**：仅在涉及网页部署且当前环境已配置生产站点发布凭据时，改动通过相关测试、脚本审计、生产构建与无界面浏览器核验后，可直接压缩合并 PR、按 `vYYYY.M.D.P` 打附注标签并推送，在该标签提交上重新构建并同步更新线上站点，校验核心静态资源 HTTP 200 与线上 `pianovis-version` 元信息（无发布凭据时止步于 PR 与验证报告）。
- **清晰交付与位置表述**：交付开头用表格汇总项目、PR/提交、状态与改动摘要；回复只呈现用户有用的结论、效果、风险与截图，严禁罗列代码片段、源码文件名、类名、函数名与内部实现细节（仅用户主动索要时提供）；说明谱面或画面位置时直接写“第 X 小节第 Y 拍（几分几秒）”，不直接甩 `b=6` 这类内部累计拍号。
