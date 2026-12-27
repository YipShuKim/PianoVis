# PianoVis 视觉与交互回归检查

## 哪些问题容易漏掉

| 盲区 | 现有测试能证明什么 | 仍需验证什么 |
| --- | --- | --- |
| 像素可读性 | `audit_site_smoke.mjs` 检查谱面节点、分片、播放指针和进度。`PlaybackAndMusicTheoryTests` 检查排版后的音符数量。 | 浏览器自动深色可能只改变 CSS 纸底，透明 Canvas 上的黑色音符仍然是黑色。iOS 宿主没有底色时，图层重建可能露出黑底。还要防止浅底白字。应检查合成后的纸底和原笔画。 |
| 运行中切换 | 已有浏览器测试会在瀑布流和乐谱间切换。原生测试覆盖快曲分页计算，部分界面测试通过 `-demoMode sheet` 直达演奏页。 | 仅检查启动时的深色画面，不足以确认视图在切换后能正确重绘。让同一页面经历深色、浅色、再次深色，往返舞台和乐谱，折叠、展开再折叠，检查每分钟至少 150 拍的曲目翻页后是否仍可读。 |
| 视口与乐器 | 站点测试已有四乐器演奏检查，桌面配置会随图形后端变化。`AdaptiveLayoutAndOrientationTests` 检查多种尺寸下的布局计算。 | 用同一组桌面、紧凑平板、手机竖屏和横屏尺寸逐一检查四乐器。吉他三种谱面和鼓谱图例会改变可用高度，窄屏还会换用其他工具栏。 |
| 裁切与冻结 | `audit_live_webgl.mjs` 采集钢琴手部运动、矩阵、帧数和截图。`StageCameraAndTransitionTests` 检查相机与舞台状态。 | 相机数值正常时，仍可能出现空白画布、单侧黑边、底栏偏移或按钮被父元素裁切。播放进度正常推进时，舞台画面仍可能冻结，应比较舞台主体的两帧。 |

`run_ci_gate.mjs` 先单独跑单测，再并行执行质量、三维、构建与产物检查。多帧手部检查可独立运行。原来的分工没有直接测量谱面墨迹。`ios/scripts/test_ios.sh` 会选择并启动模拟器，运行单元测试，再检查进出演奏页的日志和相机变化。它不会替代独立的界面测试。已有的 `KeyboardScrollTests` 和 `FavoritesNavigationTests` 检查输入、列表、收藏、作者导航及部分折叠屏位置，截图还需要逐张检验。

## 分层检查

| 层次 | 执行范围 | 通过条件 |
| --- | --- | --- |
| 单元测试 | Node 还原 PNG 行过滤并测试裁剪、对比度、帧差和几何边界。Python 使用合成截图验证成功和失败两种结果。 | 正常纸底、深底白字能通过。反差不足、空白、冻结、越界、偏移及过宽黑边均能报错。 |
| iOS 离屏渲染 | `VisualRegressionAuditTests` 以两种外观和四种尺寸布局真实的 `SheetMusicView`。普通曲与快曲都用 `UIHostingController` 合成，快曲再定位到后续页面。 | 在 `layer.render(in:)` 的结果上读取 RGBA。纸底相对亮度大于 0.70，墨迹超过 0.5%，墨迹与纸底对比度至少 7:1。单独报告宿主底色缺失、纯黑、外观未锁定明色。 |
| Web 浏览器 | Chrome DevTools Protocol（CDP）驱动本地生产构建。桌面 1440×900、紧凑 1024×640、竖屏 390×844、横屏 844×390。 | 主谱面至少 4.5:1，工具栏、底栏和浮层的区域检查至少 3:1。页面水平溢出不超过 1 像素。检查按钮、居中、黑边、播放变化、控制台错误、未捕获异常及 HTTP 400 以上响应。 |
| iOS 实际操作 | `VisualRegressionUITests` 在 iPhone 17 与 iPhone Duo (Folded) 上从首页选曲，切到乐谱，往返深浅主题，旋转或改变铰链角度，切歌、收藏，再进入详情、作者曲目和收藏页。 | 关键按钮可点，切歌后曲目标识改变，播放保持暂停。导出有名称的 PNG，再检查谱面、舞台和底栏。 |
| 持续集成（CI） | `ci.yml` 在 Web 离线作业完成生产构建后运行快速检查。其他浏览器作业继续按改动路径选择。 | 任一失败返回非零退出码。纯 iOS 原生和 Python 改动不启动 Web 作业。共享导出脚本按已有 Web 规则处理。原生验证留在 Mac。 |

### Web 取样方法

- 使用独立浏览器上下文和 `--mute-audio`。在首页切换乐器，搜索并清空关键词，点选曲目。检查舞台、演奏信息、钢琴五线谱、弦乐谱面、鼓谱和图例，以及设置、曲目详情、播放列表。吉他分别选择五线谱与六线谱合显、仅六线谱、仅五线谱。
- 钢琴通常检查 Canvas 分片。另一次首次打开乐谱时令未挂载画布的二维上下文探测返回空值，确认出现 `SheetSvgTile` 的符头且没有 Canvas 分片，然后恢复上下文。快曲选用 156 BPM 的曲目，跳到进度的 32% 并检查翻页距离和新页面像素。
- 用 WCAG 2.1 的 sRGB 相对亮度计算 `(较亮值 + 0.05) / (较暗值 + 0.05)`。从合成截图中分开裁取纸底、工具栏和底栏，用亮度直方图估计背景与前景，忽略零星噪点。区域统计无法保证每个字都可读。
- 钢琴另做一次同位置检查。暂停后在恢复深色的谱面上找出可辨认的笔画，再启用 `Emulation.setAutoDarkModeOverride`，在相同位置取亮度中位数。即使白色指法标记和亮色指针仍清晰，原音符读不清也会失败。查看报告时同时核对 `sheet` 和 `ink`。
- 比较舞台中部两帧，任一颜色通道变化超过 12 的像素应至少占 0.1%。布局检查区分可滚动内容与固定裁剪区。长谱带按可见谱窗测量，左右黑边宽度差不超过屏宽的 2.5%，单边不超过 8%。

## 每次改动

按影响范围选取下列检查。Web 使用 Node.js 22 或更新版本和本机 Chrome，可用 `CHROME_BIN` 指定浏览器。构建后再运行浏览器检查。

```sh
node --test scripts/visual_regression_helpers.test.mjs
npm run build
npm run audit:visual -- --quick
```

快速检查覆盖桌面四乐器、三种抽屉、钢琴 SVG 和手机竖屏快曲，包含主题往返及自动深色。仅改截图算法时可独立运行以下命令。

```sh
python3 ios/scripts/audit_ios_screenshots.py --self-test
python3 -B -m unittest ios/scripts/test_audit_ios_screenshots.py
```

仅改原生界面时使用已有内置资源，选择相关 XCTest。没有运行模拟器的授权时，只生成工程并检查编译，实际运行列为未验证。所有原生用例均须隔离音频，保持 `PIANOVIS_UI_TEST=1`，禁止接管音频会话、系统媒体控制或修改设备音量。

## 合入前

1. Web 改动运行 `npm test`，确认构建属于待测提交，再跑完整矩阵。全量会在四种尺寸重复各场景，包括首页、舞台和抽屉的浅色与自动深色。输出目录必须在仓库外。

   ```sh
   shots=$(mktemp -d)
   node scripts/audit_visual_regression.mjs --dist ./dist --save-shots "$shots"
   ```

   对照 `summary.json` 和同名 PNG。按视口、乐器、状态检查每一项。遇到 `operation` 错误时核实是否完成跳转，补跑未覆盖状态。已知问题仍记为失败，修复后用相同尺寸重测。

2. 需要运行原生测试并且允许使用模拟器时，分别把 `DEVICE_ID` 设为上述两台已有设备的标识。以下命令使用独立的结果目录，运行时不另建测试设备。

   ```sh
   results=$(mktemp -d)
   export TEST_RUNNER_PIANOVIS_UI_TEST=1
   python3 ios/scripts/generate_xcodeproj.py
   xcodebuild test -project ios/PianoVis.xcodeproj -scheme PianoVis \
     -destination "id=$DEVICE_ID" -parallel-testing-enabled NO \
     -only-testing:PianoVisTests/VisualRegressionAuditTests
   python3 ios/scripts/generate_xcodeproj.py --ui-tests
   xcodebuild test -project ios/build/PianoVis.xcodeproj -scheme PianoVisUITests \
     -destination "id=$DEVICE_ID" -parallel-testing-enabled NO \
     -only-testing:PianoVisUITests/VisualRegressionUITests \
     -resultBundlePath "$results/Visual.xcresult"
   python3 ios/scripts/generate_xcodeproj.py
   xcrun xcresulttool export attachments --path "$results/Visual.xcresult" --output-path "$results/shots"
   python3 ios/scripts/audit_ios_screenshots.py "$results/shots"
   ```

3. 检查界面测试是否留下从 `pv-01` 到 `pv-11` 的截图。脚本通过 `manifest.json` 还原附件名，也接受单张 PNG。名称含 `sheet` 时检查纸底、墨迹、舞台和底栏，含 `stage` 或 `waterfall` 时只检查舞台和底栏。首页、详情和列表检查非空白。其他名称默认按谱面处理，可用 `--mode sheet`、`--mode stage` 或 `--mode other` 指定。截图中纸底亮度至少 0.70，对比度至少 4.5:1，底栏水平偏移不超过屏宽的 3.5%。图像估算可能受浮层遮挡影响，应结合按钮实际边界复核。
4. 分开记录单测、模拟器、真机和历史截图结果。核对 Git 差异，不提交截图、报告、临时工程或曲库资源。

## 首次复测记录

在 `b64caeb` 的 Web 构建上，全量 312 项中 297 项通过，快速检查 56 项中 53 项通过。下表为自动深色下的钢琴笔画对比度，四种尺寸均低于 4.5:1。

| 视口 | 普通曲 Canvas | 快曲 Canvas | SVG |
| --- | --- | --- | --- |
| 1440×900 | 1.01:1 | 1.01:1 | 1.04:1 |
| 1024×640 | 1.01:1 | 1.01:1 | 1.04:1 |
| 390×844 | 1.00:1 | 1.01:1 | 1.01:1 |
| 844×390 | 1.02:1 | 1.02:1 | 1.04:1 |

其余三项失败发生在 390×844 的英文钢琴曲库首页。深色、浅色和自动深色下，曲目卡片都越过了可见右边界。页面本身的 `scrollWidth` 和 `clientWidth` 同为 390，检查控件边界才看得到裁切。快速检查中的三项失败分别是桌面普通曲、桌面 SVG 和竖屏快曲的自动深色检查。

普通主题下的钢琴谱面、快曲定位、四乐器播放变化、搜索、三种抽屉、小提琴谱、吉他三种谱面、鼓谱与图例通过。以上结果仅用于记录首次复测，没有设置失败豁免。原生测试的编译结果与运行结果须另行记录。
