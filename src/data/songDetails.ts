import type { SongCatalogEntry, SongDetailedMeta } from '../types/piano';

type SongSummaryForDetails = Pick<
  SongCatalogEntry,
  | 'id'
  | 'titleZh'
  | 'titleEn'
  | 'composer'
  | 'category'
  | 'difficultyLabel'
  | 'description'
  | 'techniqueFocus'
>;

/**
 * 启蒙与民谣曲目档案（5 首入门教学编配 + 4 首 musetrainer 启蒙/经典民谣）。
 */
const BEGINNER_DETAILS: Record<string, SongDetailedMeta> = {
  'jingle-bells': {
    names: {
      popular: ['圣诞铃声', '雪橇歌', 'Jingle Bells'],
      officialZh: '铃儿响叮当',
      officialEn: 'Jingle Bells (One Horse Open Sleigh)',
      original: 'The One Horse Open Sleigh',
      originalLang: '英语',
      catalogOpus: '1857 年单曲初版',
    },
    year: '1857',
    eraOrStyle: '19 世纪美国流行歌曲 · 圣诞经典',
    detailedIntro:
      '美国作曲家詹姆斯·罗德·皮尔庞特 1857 年发表了《铃儿响叮当》，原名《单马敞篷雪橇》。\n\n1965 年，双子星 6 号的宇航员曾在轨道上用口琴和小铃铛演奏它。',
    practiceTips: [
      '副歌开头是两组各三个重复的 E，再接 E、G、C、D、E；先单手唱准这一句再弹。',
      '先把速度降到一半，用单手练熟副歌再合手，稳了再提回 Allegro 的原速。',
    ],
  },
  'happy-birthday': {
    names: {
      popular: ['祝你生日快乐', '生日歌', 'Happy Birthday to You'],
      officialZh: '生日快乐',
      officialEn: 'Happy Birthday to You',
      original: 'Good Morning to All',
      originalLang: '英语',
      catalogOpus: '源自 1893 年歌曲集《Song Stories for the Kindergarten》',
    },
    year: '1893',
    eraOrStyle: '19 世纪美国童谣 · 三拍子抒情改编',
    detailedIntro:
      '《生日快乐》的旋律由美国的米尔德里德·希尔与帕蒂·希尔姐妹创作，1893 年以《大家早上好》之名收入幼儿园歌集。\n\n后来这段旋律配上生日歌词，成了世界各地通用的庆生歌。',
    practiceTips: [
      '全曲以弱起开始，先唱出起拍的两个音，再让重音落到下一小节的第一拍。',
      '第三句开头有一个向上的八度大跳，先单手弹准这个高音，再放回整句里。',
    ],
  },
  'happy-new-year': {
    names: {
      popular: ['恭喜新年好', '新年歌'],
      officialZh: '新年好',
      officialEn: 'Happy New Year',
      original: 'Happy New Year',
      originalLang: '英语',
      catalogOpus: '传统三拍子节庆民歌',
    },
    year: '19 世纪',
    eraOrStyle: '传统节庆民歌 · 三拍子抒情小品',
    detailedIntro:
      '《新年好》是传统的新年祝贺歌曲，三拍子，旋律简单上口。\n\n钢琴谱把它弹成两遍：第一遍用轻柔的分解和弦，第二遍右手改为三度与六度双音。',
    practiceTips: [
      '三拍子要数“强、弱、弱”，先单手唱着旋律弹，再让左手的分解和弦轻轻跟上。',
      '第二遍右手的三度、六度双音，先分别弹上下声部，再合起来，力度由 mp 逐步推向 f。',
    ],
  },
  'ode-to-joy': {
    names: {
      popular: ['欢乐颂主题', '第九交响曲主题', '贝九合唱主题'],
      officialZh: '欢乐颂',
      officialEn: 'Ode to Joy',
      original: 'An die Freude',
      originalLang: '德语',
      catalogOpus: 'Op. 125（第九交响曲第四乐章）',
    },
    year: '1824',
    eraOrStyle: '古典主义晚期 · 交响曲主题钢琴改编',
    detailedIntro:
      '《欢乐颂》的主题来自贝多芬《第九交响曲》（Op. 125）第四乐章，歌词取自席勒的诗《欢乐颂》。\n\n交响曲 1824 年首演，主题先由低音弦乐轻声奏出，再一层层加入更多声部。',
    practiceTips: [
      '旋律几乎全是级进，只有少数同音反复；先唱出来，再用同样的连贯弹出来。',
      '全曲力度从 mp 逐段加强到 ff，每次重复都要比上一遍更厚、更响，不要一开始就用力。',
    ],
  },
  'two-tigers': {
    names: {
      popular: ['雅克兄弟', 'Are You Sleeping'],
      officialZh: '两只老虎',
      officialEn: 'Frère Jacques',
      original: 'Frère Jacques',
      originalLang: '法语',
      catalogOpus: '18 世纪法国传统轮唱卡农',
    },
    year: '约 1780',
    eraOrStyle: '传统法国民谣 · 二声部卡农启蒙',
    detailedIntro:
      '《两只老虎》的曲调来自法国传统轮唱歌曲《雅克兄弟》（Frère Jacques），在中国被配上了新的歌词。\n\n马勒在《第一交响曲》第三乐章里把它改成小调，当作葬礼进行曲的主题。',
    practiceTips: [
      '前 8 小节左右手轮流唱同一条旋律，先各弹各的，再注意手位交接处音不要断。',
      '后半是两声部轮唱，后进入的声部晚两小节，先单练第二声部，再合手。',
    ],
  },
  greensleeves: {
    names: {
      popular: ['What Child Is This'],
      officialZh: '绿袖子',
      officialEn: 'Greensleeves',
      original: 'Greensleeves',
      originalLang: '英语',
      catalogOpus: '约 1580 年英格兰传统民谣',
    },
    year: '约 1580',
    eraOrStyle: '文艺复兴时期 · 英格兰传统民谣',
    detailedIntro:
      '《绿袖子》是流传于 16 世纪英格兰的传统民谣，1580 年在伦敦登记出版，19 世纪又曾被填入圣诞颂歌《这是哪位圣婴》的歌词。\n\n全曲以温和摇曳的三拍子展开，在自然小调与和声小调色彩间自然流转，既带文艺复兴时期的古朴哀愁，也适合初学阶段磨炼绵长如诉的连奏线条。',
    practiceTips: [
      '右手歌唱性长乐句保持指尖贴键连奏，用自然重力起伏撑出三拍呼吸。',
      '留意乐句转折处的和声小调临时升音，与自然小调的柔和色调做出对比。',
    ],
  },
  'carol-of-the-bells': {
    names: {
      popular: ['铃声颂歌', '乌克兰钟声颂歌'],
      officialZh: '钟声颂歌',
      officialEn: 'Carol of the Bells',
      original: 'Щедрик (Shchedryk)',
      originalLang: '乌克兰语',
      catalogOpus: 'Leontovych 1916 年合唱改编',
    },
    year: '1916',
    eraOrStyle: '20 世纪初东欧民歌改编 · 节日复调小品',
    detailedIntro:
      '《钟声颂歌》原名《Shchedryk》，由乌克兰作曲家米科拉·莱翁托维奇于 1916 年根据民间新年歌谣改编，1936 年经彼得·威尔豪斯基填入英语歌词。\n\n全曲紧紧围绕 F–E–F–D 四音固定动机反复旋绕，借由声部渐次叠置与力度推高，模拟出银铃由远及近层层回荡的节日气象。',
    practiceTips: [
      '核心 F–E–F–D 四音动机保持颗粒轻盈与拍点精准，切忌越弹越赶拍。',
      '随内声部与低音逐步加入，循序推高音量，留足后半程高潮张力。',
    ],
  },
  'bella-ciao': {
    names: {
      popular: ['再见吧姑娘', '贝拉乔'],
      officialZh: '啊朋友再见',
      officialEn: 'Bella Ciao',
      original: 'Bella ciao',
      originalLang: '意大利语',
      catalogOpus: '意大利传统民歌 / 反法西斯颂歌',
    },
    year: '1943–1945（现代流行版本）',
    eraOrStyle: '意大利民谣 · 叙事进行曲风格',
    detailedIntro:
      '《啊朋友再见》源自意大利北部稻田民谣，二战期间由反法西斯游击队填入新词传唱，后来借影视作品广为各国听众所熟知。\n\n全曲在干脆果断的四四拍切分与柱式伴奏中推进，从低沉内敛的独白开场一步步点燃情绪，最终推向高亢整齐的合唱式副歌。',
    practiceTips: [
      '旋律中的切分抢拍弹得果断清晰，与左手稳定四拍柱式伴奏形成推进张力。',
      '把握从安静起头到副歌全奏的力度落差，起唱段保留音量空间。',
    ],
  },
  'twinkle-variations': {
    names: {
      popular: ['小星星变奏曲', '一闪一闪小星星变奏曲', '妈妈请听我说变奏曲'],
      officialZh: '小星星十二段变奏曲',
      officialEn: '12 Variations on "Ah vous dirai-je, Maman"',
      original: '12 Variations sur "Ah! vous dirai-je, maman"',
      originalLang: '法语',
      catalogOpus: 'K. 265 / 300e（C 大调原调）',
    },
    year: '1781–1782',
    eraOrStyle: '古典主义时期 · 主题与变奏曲',
    detailedIntro:
      '莫扎特于 1781 至 1782 年在维也纳写成《小星星十二段变奏曲》（K. 265 / 300e），取材自法国流行童谣《啊！妈妈请听我说》。\n\n全作宛如古典钢琴技巧微缩画卷：由质朴主题出发，先后历经十六分音符跑动、左手琶音、三度双音、切分节奏、转入 c 小调的第 8 变奏、卡农对位直至璀璨尾声。',
    practiceTips: [
      '主题确立一个稳定从容的基础速度，后续十二段变奏才能在统一脉冲下转换。',
      '第 8 变奏转入 c 小调时放软触键并突出双声部歌唱，与前后明亮段形成对比。',
      '遇到十六分音符与三度双音变奏先单练弱指跑动段落，保持指尖珠玉颗粒。',
    ],
  },
};

/**
 * 古典、浪漫、巴洛克、印象派、拉格泰姆与新世纪名作档案（41 首）。
 */
const CLASSICAL_DETAILS: Record<string, SongDetailedMeta> = {
  'minuet-in-g': {
    names: {
      popular: ['小步舞曲', '巴赫小步舞曲'],
      officialZh: 'G 大调小步舞曲（安娜·玛格达莱娜笔记本）',
      officialEn: 'Minuet in G Major, BWV Anh. 114',
      original: 'Menuett in G-Dur',
      originalLang: '德语',
      catalogOpus: 'BWV Anh. 114（佩措尔德作）',
    },
    year: '1725',
    eraOrStyle: '巴洛克时期 · 古典舞曲小品',
    detailedIntro:
      '《G 大调小步舞曲》（BWV Anh.114）收录于 1725 年巴赫家庭笔记本，实为管风琴师克里斯蒂安·佩措尔德之作。\n\n全曲结构为对称的 A、B 二段体，两条各自独立歌唱的声部干净清澈，无需多余踏板修饰，是步入巴洛克二声部礼仪与对位的必弹曲目。',
    practiceTips: [
      '分别单练高音声部与低音对位线，确保左手不再只是机械伴奏而是另一条旋律。',
      '尽量少用或不用踏板，靠手指干净的连断对照展现三拍子宫廷舞步感。',
    ],
  },
  'canon-george-winston': {
    names: {
      popular: ['C大调卡农', '乔治·温斯顿卡农', '我的野蛮女友卡农', '白胡子老爷爷卡农'],
      officialZh: '卡农变奏曲（乔治·温斯顿版）',
      officialEn: 'Variations on the Kanon by Pachelbel',
      original: 'Variations on the Kanon by Pachelbel',
      originalLang: '英语',
      catalogOpus: '收录于乔治·温斯顿 1982 年专辑《December》',
    },
    year: '1982',
    eraOrStyle: '现代新世纪钢琴 · C 大调固定低音变奏',
    detailedIntro:
      '美国新世纪钢琴家乔治·温斯顿（George Winston）将这首改编作品收录于 1982 年冬季独奏专辑《December》，并在 2001 年电影《我的野蛮女友》中随银幕传遍亚洲。\n\n与帕赫贝尔约 1680 年的 D 大调三声部巴洛克卡农原版相比，温斯顿将其移至无升降号的 C 大调（C–G–Am–Em–F–C–F–G），舍弃严格三声部模仿对位，改以开放五度与十度抒情和弦静谧起首，继而通过八度厚重织体、十六分音符奔涌、第 49 小节骤然沉入极低音区的静谧间奏、高音区华彩攀升，直至第 85 小节标志性的右手十六分同音反复尾声，在 93 小节内完成极具画面感的钢琴变奏长卷。',
    practiceTips: [
      '开篇前 8 小节左手开放五度与右手旋律音保持宽广呼吸，踏板随每两拍和弦根音切换，避免浑浊。',
      '第 49 小节沉入深低音区（G1–A1–E1–F1）时突然收轻音量，为后段高潮爬升留足动态余量。',
      '第 85 至 92 小节右手连续十六分同音反复（E5–D5–C5–B4 等）手腕保持放松轻弹，突出左手上行分解低音线。',
    ],
  },
  'canon-in-d': {
    names: {
      popular: ['卡农', '帕赫贝尔卡农'],
      officialZh: 'D 大调卡农',
      officialEn: 'Canon in D Major',
      original: 'Kanon und Gigue in D-Dur',
      originalLang: '德语',
      catalogOpus: 'P. 37 / T. 337',
    },
    year: '约 1680',
    eraOrStyle: '巴洛克时期 · 固定低音变奏与卡农',
    detailedIntro:
      '德国作曲家约翰·帕赫贝尔于约 1680 年创作了原本写给三把小提琴与通奏低音的《D 大调卡农与吉格》。\n\n整部作品稳立于两小节循环一次的八和弦低音进行（D–A–Bm–F♯m–G–D–G–A）之上，钢琴独奏忠实呈现了旋律从沉静二分音符逐步繁衍为八分、十六分音符华彩的建筑般推进。',
    practiceTips: [
      '左手八和弦固定低音循环保持平稳克制，不要因上方织体加密而越弹越快。',
      '随着右侧旋律由八分音符跨入十六分音符奔涌段，提前统一拍子呼吸防止突兀加速。',
    ],
  },
  'mariage-damour': {
    names: {
      popular: ['爱的婚礼', '理查德·克莱德曼 梦中的婚礼'],
      officialZh: '梦中的婚礼（理查德·克莱德曼版）',
      officialEn: "Mariage d'Amour (Richard Clayderman)",
      original: "Mariage d'Amour",
      originalLang: '法语',
      catalogOpus: '保罗·德·塞内维尔 1978 / 理查德·克莱德曼 1979 年首演录制',
    },
    year: '1979',
    eraOrStyle: '现代新世纪 · 法式浪漫轻音乐',
    detailedIntro:
      '《梦中的婚礼》由法国作曲家保罗·德·塞内维尔（Paul de Senneville）创作于 1978 年，1979 年由理查德·克莱德曼（Richard Clayderman）首演录制并风靡全球（并非肖邦作品）。\n\n当前谱面为理查德·克莱德曼 1979 年经典原版（g 小调，1,084 音符，72 BPM，时长约 02:53），包含轻柔前奏、标志性摇曳主旋律、细腻转调桥段与清澈的高音收束；原谱在乐句过渡处保留 31 处 4/4、3/4、7/8、6/8、12/8 与 9/8 混合拍号变化。',
    practiceTips: [
      '左手摇曳琶音伴奏保持柔软流动性，让出声音空间给右手如歌的主旋律。',
      '转调衔接段与前后尾声避免急躁赶拍，依据和声变换及时换干净踏板。',
    ],
  },
  'mariage-damour-george-davidson': {
    names: {
      popular: ['梦中的婚礼扩展版', '春日圆舞曲（误标）', '爱的婚礼（乔治·戴维森版）'],
      officialZh: '梦中的婚礼（乔治·戴维森版）',
      officialEn: "Mariage d'Amour (George Davidson)",
      original: "Mariage d'Amour",
      originalLang: '法语',
      catalogOpus: '保罗·德·塞内维尔 1978 / 乔治·戴维森改编',
    },
    year: '1978',
    eraOrStyle: '现代新世纪 · 浪漫抒情钢琴改编',
    detailedIntro:
      '《梦中的婚礼》原作由法国作曲家保罗·德·塞内维尔写于 1978 年，1979 年经理查德·克莱德曼首演走红。互联网上曾长期将其误标为“肖邦《春日圆舞曲》”，但实际上它并非肖邦作品，流传最广的加长抒情钢琴视频大多源自钢琴家乔治·戴维森（George Davidson）的演奏改编版。\n\n与理查德·克莱德曼 1979 年经典原版相比，乔治·戴维森版将全曲扩展至 83 小节、1623 个音符（速度 100 BPM），在保留 g 小调标志性摇曳低音与副歌主题的同时，加入了更丰富的装饰转音、高音区华彩分解琶音与延展尾声，并在前奏及乐句转折处自然融入 5/4、3/4 与 7/8 过渡拍号。',
    practiceTips: [
      '前奏第 3 小节及主题回归前的 5/4 延展小节顺着呼吸推至下一个低音 C3，不要硬抢拍。',
      '装饰转音与高音区快速分解琶音保持手腕放松、触键轻盈，踏板随低音根音每小节清晰更换。',
    ],
  },
  'fur-elise': {
    names: {
      popular: ['献给爱丽丝', '给爱丽丝', 'a 小调巴加泰勒', 'Für Elise'],
      officialZh: '致爱丽丝（a 小调小品）',
      officialEn: 'Für Elise (Bagatelle in A Minor)',
      original: 'Für Elise',
      originalLang: '德语',
      catalogOpus: 'WoO 59',
    },
    year: '1810',
    eraOrStyle: '古典主义时期 · 钢琴小品（回旋曲）',
    detailedIntro:
      '贝多芬的《致爱丽丝》（WoO 59）是一首 a 小调钢琴小品，作于 1810 年，直到 1867 年才出版。\n\n它是回旋曲式：开头 E–D♯–E–D♯–E–B–D–C–A 的摇摆主题一再回来，中间夹着两段对比的插部。',
    practiceTips: [
      '先把开头 E–D♯–E–D♯–E–B–D–C–A 弹得很轻，当作一句话唱完，再接左手 A 的琶音。',
      '到 C 段，左手在低音 A 上反复敲击，先压低力度，让右手的推进逐渐变强。',
    ],
  },
  'turkish-march': {
    names: {
      popular: ['土耳其回旋曲', 'Alla Turca'],
      officialZh: '土耳其进行曲（A 大调第 11 号钢琴奏鸣曲第三乐章）',
      officialEn: 'Turkish March (Rondo Alla Turca)',
      original: 'Alla Turca (Klaviersonate Nr. 11)',
      originalLang: '意大利语 / 德语',
      catalogOpus: 'K. 331 / 300i（第三乐章）',
    },
    year: '约 1783',
    eraOrStyle: '古典主义时期 · 钢琴奏鸣曲回旋乐章',
    detailedIntro:
      '《土耳其进行曲》是莫扎特 A 大调第十一钢琴奏鸣曲（K. 331）的终曲，约作于 1783 年。\n\n题名 Alla Turca 指向十八世纪维也纳流行的土耳其军乐风格。a 小调的主题与 A 大调的明亮段落轮流出现，低音带着鼓点般的短促和弦。',
    practiceTips: [
      '主题开头那串小音符要和后面的主音放进同一个手腕动作里，先慢速弹匀再加速。',
      '左手和弦保持短促，右手旋律则要唱成连贯的线条，两手触键方式不同，要分别听。',
    ],
  },
  'moonlight-sonata': {
    names: {
      popular: ['月光奏鸣曲', '月光第一乐章'],
      officialZh: '升 c 小调第 14 号钢琴奏鸣曲 第一乐章',
      officialEn: 'Moonlight Sonata (1st Mvt., Adagio sostenuto)',
      original: 'Klaviersonate Nr. 14 cis-Moll (Quasi una fantasia)',
      originalLang: '德语 / 意大利语',
      catalogOpus: 'Op. 27 No. 2（第一乐章）',
    },
    year: '1801',
    eraOrStyle: '古典主义向浪漫主义过渡 · 幻想曲式奏鸣曲',
    detailedIntro:
      '《月光奏鸣曲》第一乐章出自贝多芬 1801 年的升 c 小调奏鸣曲 Op. 27 No. 2，谱面注明“仿佛一首幻想曲”。\n\n“月光”之名并非贝多芬所取，而是他去世后评论家雷尔施塔布把乐曲比作琉森湖上的月夜。整个乐章几乎不间断的三连音伴奏，托着低沉缓慢的旋律。',
    practiceTips: [
      '先只弹持续的三连音伴奏，把它压得很轻、很匀，再叠上方的旋律。',
      '旋律里的附点音要比伴奏明显一档；先在心里数着三连音，再唱旋律，避免被伴奏带着赶。',
    ],
  },
  'moonlight-sonata-3rd': {
    names: {
      popular: ['月光第三乐章', '月光终曲'],
      officialZh: '升 c 小调第 14 号钢琴奏鸣曲 第三乐章',
      officialEn: 'Moonlight Sonata (3rd Mvt., Presto agitato)',
      original: 'Presto agitato (Klaviersonate Nr. 14)',
      originalLang: '意大利语 / 德语',
      catalogOpus: 'Op. 27 No. 2（第三乐章）',
    },
    year: '1801',
    eraOrStyle: '古典主义晚期 / 浪漫先声 · 戏剧性奏鸣曲终曲',
    detailedIntro:
      '《月光奏鸣曲》第三乐章是贝多芬 Op. 27 No. 2 的终曲，速度标记为 Presto agitato（急板、激动地）。\n\n开头右手的上行分解和弦之后紧跟两个有力的和弦，随后音乐在升 c 小调里一路奔涌，是这部奏鸣曲里技术要求最高的乐章。',
    practiceTips: [
      '开头上行琶音后的两个重和弦，先单独练落键的力度与整齐，再接回琶音。',
      '密集的十六分音符先用中速分段练，每段从一个重音走到下一个重音，再连成长句。',
    ],
  },
  'chopin-nocturne': {
    names: {
      popular: ['肖邦夜曲', '降 E 大调夜曲'],
      officialZh: '降 E 大调夜曲 Op. 9 No. 2',
      officialEn: 'Nocturne in E♭ Major, Op. 9 No. 2',
      original: 'Nocturne en mi bémol majeur, Op. 9 n° 2',
      originalLang: '法语',
      catalogOpus: 'Op. 9 No. 2',
    },
    year: '1830–1832',
    eraOrStyle: '浪漫主义时期 · 钢琴夜曲',
    detailedIntro:
      '肖邦的《降 E 大调夜曲》Op. 9 No. 2 写于 1830 至 1832 年间，是他最常被演奏的夜曲之一。\n\n左手起伏摇摆的伴奏托着歌唱般的旋律，旋律每次回来都添上新的装饰音，最后以一段华彩式的下行装饰收束。',
    practiceTips: [
      '左手每小节只有一个重心，先把摇摆的伴奏单练到自然，再加右手的歌唱旋律。',
      '旋律每次重现的装饰音要像自然吐字：先去掉装饰音弹骨架，再一个一个加回去。',
    ],
  },
  'pathetique-2nd': {
    names: {
      popular: ['悲怆第二乐章', '悲怆如歌慢板'],
      officialZh: 'c 小调第 8 号钢琴奏鸣曲《悲怆》第二乐章',
      officialEn: 'Pathétique Sonata (2nd Mvt., Adagio cantabile)',
      original: 'Adagio cantabile (Sonate Pathétique)',
      originalLang: '意大利语 / 法语',
      catalogOpus: 'Op. 13（第二乐章）',
    },
    year: '1798',
    eraOrStyle: '古典主义时期 · 如歌慢板回旋曲',
    detailedIntro:
      '《悲怆奏鸣曲》Op. 13 的第二乐章，是贝多芬 1798 年写下的 A♭ 大调如歌慢板（Adagio cantabile）。\n\n乐章为回旋曲式，主旋律在上方歌唱，内声部以持续的三连音型伴奏，温暖而安稳。',
    practiceTips: [
      '旋律要像大提琴一样连贯。先把右手旋律单独哼唱一遍，找准每句的呼吸点再弹。',
      '内声部的三连音伴奏要比旋律轻一档，练习时让它始终待在旋律的下面。',
    ],
  },
  'beethoven-symphony-5': {
    names: {
      popular: ['命运交响曲', '命运', '贝五'],
      officialZh: 'c 小调第 5 号交响曲《命运》第一乐章',
      officialEn: 'Symphony No. 5 in C Minor (1st Mvt.)',
      original: 'Sinfonie Nr. 5 in c-Moll',
      originalLang: '德语',
      catalogOpus: 'Op. 67（第一乐章钢琴改编版）',
    },
    year: '1804–1808',
    eraOrStyle: '古典主义向浪漫主义过渡 · 交响曲钢琴改编',
    detailedIntro:
      '《命运交响曲》即贝多芬的第五交响曲（Op. 67，c 小调），这里是它第一乐章的钢琴版，速度为 Allegro con brio。\n\n乐章从“短短短长”的四音动机 G–G–G–E♭ 开始，几乎所有主要乐句都由这个节奏生长而来。作品 1808 年在维也纳首演；相传贝多芬称它为命运在敲门，此说出自他的秘书申德勒。',
    practiceTips: [
      '开头四音动机后的长音要数足拍子，先不看键盘唱出来，再弹出相同的停顿。',
      '这个节奏会在全乐章反复出现，每次出现都先分清它落在强拍还是弱起，让动机始终有推进感。',
    ],
  },
  'danse-villageoise': {
    names: {
      popular: ['兰德勒舞曲', '七首兰德勒舞曲'],
      officialZh: '乡村舞曲（七首兰德勒舞曲之一）',
      officialEn: 'Danse Villageoise (Ländler, WoO 11)',
      original: 'Danse villageoise / Sieben Ländler',
      originalLang: '法语 / 德语',
      catalogOpus: 'WoO 11（D 大调第一首等舞曲集）',
    },
    year: '约 1799',
    eraOrStyle: '古典主义时期 · 奥地利乡村舞曲',
    detailedIntro:
      '《乡村舞曲》（Danse Villageoise）出自贝多芬 1799 年前后的兰德勒舞曲集 WoO 11，是一首 D 大调的三拍子舞曲。\n\n兰德勒是奥地利一带的民间舞曲，被看作维也纳华尔兹的前身。曲子明朗轻快，重心落在每小节的第一拍。',
    practiceTips: [
      '每小节第一拍是舞步的落脚点，先轻拍出三拍，再弹出轻重分明的节拍。',
      '跳音要短而轻，连奏的音要接紧，用对比练出舞步里“踏”与“滑”的区别。',
    ],
  },
  'chopin-nocturne-op9-1': {
    names: {
      popular: ['降 b 小调夜曲', '肖邦第一首夜曲'],
      officialZh: '降 b 小调夜曲 Op. 9 No. 1',
      officialEn: 'Nocturne in B♭ Minor, Op. 9 No. 1',
      original: 'Nocturne en si bémol mineur, Op. 9 n° 1',
      originalLang: '法语',
      catalogOpus: 'Op. 9 No. 1',
    },
    year: '1830–1832',
    eraOrStyle: '浪漫主义时期 · 钢琴夜曲',
    detailedIntro:
      '《降 b 小调夜曲》Op. 9 No. 1 是肖邦夜曲系列的开篇，写于 1830 至 1832 年间，速度标记为 Larghetto。\n\n左手以宽广的分解和弦铺底，右手旋律带着即兴般的自由装饰。中段转入 D♭ 大调，色彩明亮起来，随后回到 b♭ 小调，最后以大调和弦结尾。',
    practiceTips: [
      '右手快速的装饰音串不要赶，先放慢到每个音都清楚，再按有弹性的节奏流出来。',
      '中段转入 D♭ 大调后音色要比前段更亮、更暖，先单独听这段和声的变化，再决定触键。',
    ],
  },
  'chopin-nocturne-20': {
    names: {
      popular: ['升 c 小调夜曲', '肖邦遗作夜曲'],
      officialZh: '升 c 小调第 20 号夜曲（遗作）',
      officialEn: 'Nocturne No. 20 in C♯ Minor, Op. posth.',
      original: 'Nocturne en ut dièse mineur (Lento con gran espressione)',
      originalLang: '法语 / 意大利语',
      catalogOpus: 'Op. posth. / B. 49（WN 37）',
    },
    year: '1830',
    eraOrStyle: '浪漫主义时期 · 抒情钢琴夜曲',
    detailedIntro:
      '肖邦的《升 c 小调夜曲》（遗作）写于 1830 年，生前没有出版，常被编为第 20 号。\n\n相传他是为姐姐路德维卡练习而写，其中带有《f 小调第二钢琴协奏曲》的影子。电影《钢琴家》中也出现过这首乐曲。',
    practiceTips: [
      '谱面标记 Lento con gran espressione，先把速度定在每拍都能心里数清，再放开乐句的伸缩。',
      '接近尾声处的快速音型要弹得轻而均匀，先拆成每拍一组慢练。',
    ],
  },
  'chopin-prelude-4': {
    names: {
      popular: ['e 小调前奏曲', '窒息前奏曲'],
      officialZh: 'e 小调前奏曲 Op. 28 No. 4',
      officialEn: 'Prelude in E Minor, Op. 28 No. 4',
      original: 'Prélude en mi mineur, Op. 28 n° 4',
      originalLang: '法语',
      catalogOpus: 'Op. 28 No. 4',
    },
    year: '1838–1839',
    eraOrStyle: '浪漫主义时期 · 抒情微型前奏曲',
    detailedIntro:
      '《e 小调前奏曲》是肖邦 24 首前奏曲 Op. 28 中的第 4 首，写于 1838 至 1839 年，全曲只有 25 小节。\n\n右手旋律在少数几个音附近低回，左手和弦一步步下沉。相传它曾在肖邦的葬礼上用管风琴演奏。',
    practiceTips: [
      '右手旋律只在相邻的几个音之间移动，先单独唱出来，找到每一句的最高点和落点。',
      '左手和弦逐步下行，先用同一音量弹匀，再听出每次换和弦时色彩的细微变化。',
    ],
  },
  'chopin-waltz-a-minor': {
    names: {
      popular: ['a 小调圆舞曲', '遗作圆舞曲'],
      officialZh: 'a 小调圆舞曲（遗作）',
      officialEn: 'Waltz in A Minor, Op. posth. (B. 150)',
      original: 'Valse en la mineur, B. 150',
      originalLang: '法语',
      catalogOpus: 'Op. posth. / B. 150',
    },
    year: '1843–1848',
    eraOrStyle: '浪漫主义时期 · 沙龙圆舞曲',
    detailedIntro:
      '肖邦的《a 小调圆舞曲》（B. 150）是一首遗作，生前未出版，作曲时间据信在 1843 至 1848 年间。\n\n三拍子的舞曲以 a 小调的忧郁旋律为主，篇幅不长，常被用来初次接触肖邦的圆舞曲风格。',
    practiceTips: [
      '左手是“低音—和弦—和弦”的三拍型：把第一拍压低、后两拍轻放，再配上右手旋律。',
      '旋律里叹息式的下行要有点弹性，句尾稍微放宽，再回到拍子上，不要拖得太久。',
    ],
  },
  'chopin-waltz-op64-2': {
    names: {
      popular: ['升 c 小调圆舞曲', '肖邦第七圆舞曲'],
      officialZh: '升 c 小调圆舞曲 Op. 64 No. 2',
      officialEn: 'Waltz in C♯ Minor, Op. 64 No. 2',
      original: 'Valse en ut dièse mineur, Op. 64 n° 2',
      originalLang: '法语',
      catalogOpus: 'Op. 64 No. 2',
    },
    year: '1847',
    eraOrStyle: '浪漫主义时期 · 诗意钢琴圆舞曲',
    detailedIntro:
      '《升 c 小调圆舞曲》是肖邦 Op. 64 的第二首，1847 年写成，同一套的第一首是《小狗圆舞曲》。\n\n乐曲先以沉思的主题开始，之后进入 Più mosso，一连串八分音符快速旋转。中段转入 D♭ 大调，音色变暖，最后回到最初的情绪。',
    practiceTips: [
      'Più mosso 段的八分音符先按每小节一组练，要有向上的方向感，不要平均用力。',
      '中段转入 D♭ 大调后，左手的圆舞曲节拍要更轻更稳，右手旋律才能显出温暖的歌唱。',
    ],
  },
  'chopin-ballade-1': {
    names: {
      popular: ['肖邦第一叙事曲', 'g 小调叙事曲', '叙一'],
      officialZh: 'g 小调第一叙事曲 Op. 23',
      officialEn: 'Ballade No. 1 in G Minor, Op. 23',
      original: 'Ballade n° 1 en sol mineur, Op. 23',
      originalLang: '法语',
      catalogOpus: 'Op. 23',
    },
    year: '1831–1835',
    eraOrStyle: '浪漫主义时期 · 史诗性钢琴叙事曲',
    detailedIntro:
      '肖邦的《g 小调第一叙事曲》Op. 23 写于 1831 至 1835 年间，是他四首叙事曲中的第一首。\n\n乐曲以缓慢的 Largo 引子开始，随后进入主要部分。两个对比的主题在发展中不断扩张，最后以 Presto con fuoco 的急板尾声收束。',
    practiceTips: [
      '引子的 Largo 要先听清和声的悬而未决，再用主题进入的第一个音来定速度。',
      '两个主题性格不同，先分别弹熟，再单练它们之间的过渡，让速度变化是慢慢推出来的。',
      '结尾 Presto con fuoco 先用慢速练音型的跳跃，把落点记熟，最后才加速。',
    ],
  },
  'bach-prelude-1': {
    names: {
      popular: ['平均律第一首前奏曲', 'C 大调前奏曲'],
      officialZh: 'C 大调前奏曲（平均律钢琴曲集第一册）',
      officialEn: 'Prelude No. 1 in C Major, BWV 846',
      original: 'Präludium in C-Dur (Das Wohltemperierte Klavier I)',
      originalLang: '德语',
      catalogOpus: 'BWV 846',
    },
    year: '1722',
    eraOrStyle: '巴洛克时期 · 复调前奏曲',
    detailedIntro:
      '《C 大调前奏曲》BWV 846 是巴赫《平均律钢琴曲集》第一卷的开篇，1722 年成书。\n\n全曲共 35 小节，几乎全由同一种分解和弦音型构成，真正变化的是底下的和声。后来古诺在它之上写成了《圣母颂》。',
    practiceTips: [
      '每小节的音型相同，先只弹每小节的第一个低音，听清和声怎样一小节一小节地变。',
      '分解和弦的音量要匀，用手指的细微差别带出和声的变化，而不是靠突然加重。',
    ],
  },
  'bach-prelude-2': {
    names: {
      popular: ['c 小调前奏曲', '平均律第二首前奏曲'],
      officialZh: 'c 小调前奏曲（平均律钢琴曲集第一册）',
      officialEn: 'Prelude No. 2 in C Minor, BWV 847',
      original: 'Präludium in c-Moll (Das Wohltemperierte Klavier I)',
      originalLang: '德语',
      catalogOpus: 'BWV 847',
    },
    year: '1722',
    eraOrStyle: '巴洛克时期 · 托卡塔式前奏曲',
    detailedIntro:
      '《c 小调前奏曲》BWV 847 是巴赫《平均律钢琴曲集》第一卷的第二首，1722 年成书，托卡塔式的急速音型一气呵成。\n\n两手在持续的十六分音符里相互承接，临近尾声转成 Presto，再以缓慢的 Adagio 收束，最后落在明亮的 C 大调和弦。',
    practiceTips: [
      '十六分音符的流动贯穿全曲，先用慢速分小节弹，以每小节第一个音作为落脚点。',
      '尾声从 Presto 突然转到 Adagio，先把这个速度反差单独练，再接回前面的快段。',
    ],
  },
  'air-on-the-g-string': {
    names: {
      popular: ['巴赫咏叹调', 'G 弦之歌'],
      officialZh: 'G 弦上的咏叹调（第三号管弦乐组曲）',
      officialEn: 'Air on the G String (Orchestral Suite No. 3)',
      original: 'Air (Ouvertüre Nr. 3 D-Dur)',
      originalLang: '法语 / 德语',
      catalogOpus: 'BWV 1068（第二乐章）',
    },
    year: '约 1731',
    eraOrStyle: '巴洛克时期 · 管弦乐抒情乐章改编',
    detailedIntro:
      '《G 弦上的咏叹调》源自巴赫《第三号管弦乐组曲》BWV 1068 的第二乐章，约作于 1731 年。\n\n1871 年小提琴家威廉密把它改编成可在小提琴 G 弦上演奏的版本，因此得到这个名字。钢琴版里稳步行进的低音托着悠长的旋律。',
    practiceTips: [
      '左手低音像脚步一样均匀行走，先单练左手，让每一步的音量一致。',
      '右手的长线条要靠耳朵连接，先在心里唱完整句，再弹出气口的位置。',
    ],
  },
  'toccata-and-fugue': {
    names: {
      popular: ['巴赫托卡塔'],
      officialZh: 'd 小调托卡塔与赋格',
      officialEn: 'Toccata and Fugue in D Minor',
      original: 'Toccata und Fuge d-Moll',
      originalLang: '德语',
      catalogOpus: 'BWV 565',
    },
    year: '约 1704–1708',
    eraOrStyle: '巴洛克时期 · 管风琴巨作钢琴改编',
    detailedIntro:
      '《d 小调托卡塔与赋格》BWV 565 是归在巴赫名下的管风琴名作，据推测成于 1704 至 1708 年。\n\n开头由 A–G–A 三个音起势，接着是快速的音阶和琶音，后半部分转为赋格。迪士尼电影《幻想曲》也用过它的管弦乐版本。',
    practiceTips: [
      '开头 A–G–A 之后的长休止要数足，让停顿本身成为音乐的一部分。',
      '赋格主题每次进入时都要先找到它，先单独唱主题，再听它在各声部之间怎样传递。',
    ],
  },
  'bach-g-minor': {
    names: {
      popular: ['Luo Ni G 小调巴赫'],
      officialZh: 'G 小调巴赫（现代流行钢琴改编）',
      officialEn: 'G Minor Bach',
      original: 'G Minor Bach',
      originalLang: '英语',
      catalogOpus: 'Luo Ni 倪椤 2010 年原创改编（灵感源自 BWV 847）',
    },
    year: '2010',
    eraOrStyle: '现代新世纪 / 古典跨界流行',
    detailedIntro:
      '《G Minor Bach》是倪椤（Luo Ni）2010 年写的钢琴曲，名字里带着“巴赫”，但并非巴赫所作。\n\n它从巴赫《c 小调前奏曲》BWV 847 中得到灵感，把巴洛克式的连续音型与更现代的和声、节奏结合在一起。',
    practiceTips: [
      '先单独练左手，让它像鼓点一样稳，再加上右手，听清到底是谁在推动节奏。',
      '右手的快速音型先拆成每几个音一组，慢练到音量均匀，再连成整句。',
    ],
  },
  'mozart-sonata-16': {
    names: {
      popular: ['简易奏鸣曲', '莫扎特简易奏鸣曲', 'K. 545'],
      officialZh: 'C 大调第 16 号钢琴奏鸣曲《简易奏鸣曲》第一乐章',
      officialEn: 'Piano Sonata No. 16 in C Major (Sonata facile)',
      original: 'Klaviersonate Nr. 16 C-Dur (Sonata facile)',
      originalLang: '德语 / 意大利语',
      catalogOpus: 'K. 545（第一乐章）',
    },
    year: '1788',
    eraOrStyle: '古典主义时期 · 钢琴奏鸣曲',
    detailedIntro:
      '《C 大调第十六钢琴奏鸣曲》K. 545 是莫扎特 1788 年写成的“简易奏鸣曲”。\n\n莫扎特在自己的作品目录里把它称作给初学者的小奏鸣曲。第一乐章 Allegro 的主题清朗，左手是均匀的阿尔贝蒂低音，右手穿插成串的音阶跑动。',
    practiceTips: [
      '左手阿尔贝蒂低音要均匀而轻，先单练到像安静的背景线，不要抢右手的风头。',
      '右手音阶段落先慢练，听每个音大小一致，句尾落在低音上时把音量收轻。',
    ],
  },
  lacrimosa: {
    names: {
      popular: ['落泪之日', '痛哭之日', '安魂曲落泪之日'],
      officialZh: '安魂曲：落泪之日（Lacrimosa）',
      officialEn: 'Lacrimosa (from Requiem, K. 626)',
      original: 'Lacrimosa (Requiem in d-Moll)',
      originalLang: '拉丁语',
      catalogOpus: 'K. 626（原调 d 小调；本谱为 a 小调改编版）',
    },
    year: '1791',
    eraOrStyle: '古典主义时期 · 宗教合唱作品钢琴改编',
    detailedIntro:
      '《落泪之日》是莫扎特《安魂曲》K. 626 中的一个乐章，写于他去世的 1791 年，全曲未能完成。\n\n据说他只写到开头的几小节，其余由学生聚斯迈尔补完。这个钢琴版为 a 小调（原曲为 d 小调），起伏摇摆的伴奏托着叹息般的旋律。',
    practiceTips: [
      '伴奏每组三个音，先把每组第一个音弹得稍重、后两个轻，形成摇动感。',
      '旋律叹息式的下行落在弱位置，句尾轻轻放手，不要在句尾加力。',
    ],
  },
  'clair-de-lune': {
    names: {
      popular: ['月光', '德彪西月光'],
      officialZh: '月光（贝加摩组曲第三乐章）',
      officialEn: 'Clair de Lune (Suite bergamasque)',
      original: 'Clair de lune (Suite bergamasque)',
      originalLang: '法语',
      catalogOpus: 'L. 75（第三乐章）',
    },
    year: '1890（1905 年定稿出版）',
    eraOrStyle: '印象派 · 钢琴组曲',
    detailedIntro:
      '《月光》是德彪西《贝加莫组曲》的第三首，约作于 1890 年，1905 年修订后出版。\n\n曲名取自魏尔伦的同名诗。音乐以 D♭ 大调的柔和和声开始，中段 Un poco mosso 起伏更大，琶音如水波漫开，随后回到安静的开头，渐渐消失。',
    practiceTips: [
      '开头的弱奏要靠手臂的重量轻轻压下去，先把音量定在最弱，再逐渐加到第一个高点。',
      '中段琶音要流动得像水波，先把一组琶音分成上行与下行两个方向练，再合成一气。',
    ],
  },
  'arabesque-no-1': {
    names: {
      popular: ['阿拉伯风格曲', '第一号阿拉伯风格曲'],
      officialZh: '第一号阿拉伯风格曲',
      officialEn: 'Arabesque No. 1 in E Major',
      original: 'Première Arabesque (Deux Arabesques)',
      originalLang: '法语',
      catalogOpus: 'L. 66 No. 1',
    },
    year: '1888–1891',
    eraOrStyle: '印象派早期 · 抒情钢琴小品',
    detailedIntro:
      '《第一号阿拉伯风格曲》是德彪西 1888 至 1891 年间写的《两首阿拉伯风格曲》中的第一首，编号 L. 66。\n\n“阿拉伯风格”原指装饰艺术中缠绕的曲线。乐曲里右手三连音与左手二连音交错，听来轻盈流动。',
    practiceTips: [
      '先一只手轻敲二连音的节拍，另一只手弹三连音，直到三对二的关系变得自然。',
      '三连音要像一阵风那样圆滑地流过去，不要在每组第一个音上加重。',
    ],
  },
  'gymnopedie-no-1': {
    names: {
      popular: ['裸体歌舞', '吉姆诺佩蒂第一首'],
      officialZh: '裸体歌舞 第一首（吉姆诺佩蒂）',
      officialEn: 'Gymnopédie No. 1',
      original: 'Gymnopédie n° 1',
      originalLang: '法语',
      catalogOpus: 'Trois Gymnopédies No. 1',
    },
    year: '1888',
    eraOrStyle: '法国近代 / 极简主义先声 · 氛围钢琴曲',
    detailedIntro:
      '萨蒂的《裸体歌舞》第一首作于 1888 年，是同名三首钢琴小品的开篇。\n\n谱面标明 Lent et douloureux（缓慢而痛苦）。左手在 G 大七和弦与 D 大七和弦之间轻轻摇摆，右手的旋律简单而稀疏，仿佛时间慢了下来。',
    practiceTips: [
      '左手的低音与和弦之间要有距离感，先把低音轻放，再把和弦弹得比低音更轻。',
      '右手旋律稀疏，每个音都要听它在空中停留，先慢速唱出来，再接上左手。',
    ],
  },
  'gnossienne-no-1': {
    names: {
      popular: ['诺西恩第一首'],
      officialZh: '玄秘曲 第一首',
      officialEn: 'Gnossienne No. 1',
      original: 'Gnossienne n° 1',
      originalLang: '法语',
      catalogOpus: 'Trois Gnossiennes No. 1',
    },
    year: '1890',
    eraOrStyle: '法国近代 / 先锋极简 · 异域神秘小品',
    detailedIntro:
      '萨蒂的《玄秘曲》第一首作于 1890 年，是他《三首玄秘曲》之一。\n\n乐谱不写小节线和拍号，只在谱面上留下一些提示性的法文词句。旋律在带异域色彩的音阶里缓缓盘旋，其中的增二度音程尤其醒目。',
    practiceTips: [
      '没有小节线，就不要按固定拍子去数，先看乐句的起落，把每一句唱完一口气再弹。',
      '左手低音与和弦往复要像平稳的呼吸，右手的增二度音程慢慢听出来，不要匆忙滑过。',
    ],
  },
  'liebestraum-no-3': {
    names: {
      popular: ['爱之梦', '第三首爱之梦'],
      officialZh: '爱之梦 第三号（降 A 大调）',
      officialEn: 'Liebestraum No. 3 in A♭ Major',
      original: 'Liebestraum Nr. 3 (O lieb, so lang du lieben kannst)',
      originalLang: '德语',
      catalogOpus: 'S. 541 No. 3',
    },
    year: '1850',
    eraOrStyle: '浪漫主义时期 · 抒情夜曲/炫技钢琴曲',
    detailedIntro:
      '《爱之梦》第三首是李斯特 1850 年的钢琴曲，取材于他自己为弗赖利格拉特的诗《哦，爱吧，只要你还能爱》谱的歌曲。\n\n乐曲以中音区的歌唱旋律开始，经过两段华彩乐句推向最高点，然后在宁静中结束。',
    practiceTips: [
      '中音区旋律要由手臂的重量送出，先单练旋律，唱出每个长音的走向。',
      '两段华彩乐句不要被速度带跑，先把音型分成几组慢练匀，再让它像一条流动的线。',
    ],
  },
  'la-campanella': {
    names: {
      popular: ['小铃铛', '帕格尼尼大练习曲第三首'],
      officialZh: '钟（帕格尼尼大练习曲第三号）',
      officialEn: 'La Campanella (Grandes études de Paganini No. 3)',
      original: 'La Campanella',
      originalLang: '意大利语',
      catalogOpus: 'S. 141 No. 3',
    },
    year: '1851',
    eraOrStyle: '浪漫主义时期 · 超级炫技练习曲',
    detailedIntro:
      '《钟》（La Campanella）是李斯特《帕格尼尼大练习曲》的第三首，1851 年定稿。\n\n旋律取材于帕格尼尼 b 小调第二小提琴协奏曲的末乐章。高音区的反复音和大幅度跳进是它的标志，听起来像一串清亮的小铃。',
    practiceTips: [
      '先分别听清大跳两端的音，再用手腕带动，不靠手臂伸展，练到落点不必看键盘。',
      '高音反复音要轻而干净，先降低力度、放慢速度，再逐渐找回铃铛的清亮感。',
    ],
  },
  'schubert-serenade': {
    names: {
      popular: ['舒伯特小夜曲', '天鹅之歌小夜曲'],
      officialZh: '小夜曲（舒伯特作曲 / 李斯特改编）',
      officialEn: 'Serenade (Ständchen)',
      original: 'Ständchen (Schwanengesang, D. 957 Nr. 4)',
      originalLang: '德语',
      catalogOpus: 'D. 957 No. 4 / S. 560 No. 7',
    },
    year: '1828（李斯特改编 1838）',
    eraOrStyle: '浪漫主义早期 · 艺术歌曲钢琴改编',
    detailedIntro:
      '《小夜曲》（Ständchen）原是舒伯特 1828 年《天鹅之歌》中的一首艺术歌曲，歌词出自雷尔施塔布。\n\n李斯特 1838 年把它改成钢琴独奏，让旋律与伴奏同在键盘上，模仿歌者在吉他声中倾诉。',
    practiceTips: [
      '旋律在钢琴的上方声部，先单独唱出来，再让伴奏退到它的后面。',
      '伴奏的吉他式音型要轻而均匀，练习时刻意压低音量，让旋律保持突出。',
    ],
  },
  'ave-maria': {
    names: {
      popular: ['舒伯特圣母颂', '埃伦的第三首歌'],
      officialZh: '圣母颂（埃伦的第三首歌）',
      officialEn: 'Ave Maria, D. 839',
      original: 'Ellens dritter Gesang (Ave Maria)',
      originalLang: '德语 / 拉丁语',
      catalogOpus: 'Op. 52 No. 6, D. 839',
    },
    year: '1825',
    eraOrStyle: '浪漫主义早期 · 抒情歌曲钢琴改编',
    detailedIntro:
      '《圣母颂》D. 839 是舒伯特 1825 年写的歌曲《埃伦的第三首歌》，歌词取自司各特长诗《湖上夫人》的德译本。\n\n后来人们为它配上拉丁语的《圣母颂》祷词，成为流传最广的版本。钢琴伴奏以连绵的分解和弦铺开，托着缓慢的 B♭ 大调旋律。',
    practiceTips: [
      '伴奏的分解和弦要连成一条平稳的波，先用最轻的音量慢速只练伴奏。',
      '旋律的长音要靠耳朵撑满，先默唱一遍整句，找到每次换气的位置再弹。',
    ],
  },
  'swan-lake': {
    names: {
      popular: ['天鹅湖主题', '天鹅之歌'],
      officialZh: '天鹅湖（主题旋律）',
      officialEn: 'Swan Lake Theme',
      original: 'Лебединое озеро (Lebedinoe ozero)',
      originalLang: '俄语',
      catalogOpus: 'Op. 20（第二幕核心主题）',
    },
    year: '1875–1876',
    eraOrStyle: '浪漫主义时期 · 俄国芭蕾舞剧主题改编',
    detailedIntro:
      '《天鹅湖》主题出自柴可夫斯基的同名芭蕾舞剧 Op. 20，写于 1875 至 1876 年。\n\n这段主题属于第二幕，原曲由双簧管在竖琴的分解和弦上吹出；钢琴版保留了缓慢的 b 小调旋律和起伏的伴奏。',
    practiceTips: [
      '右手旋律要像双簧管那样发声，开头轻轻出声，音量随乐句慢慢上升。',
      '左手伴奏模仿竖琴的分解和弦，从低音流到高音，先慢速练到每次音量都平稳。',
    ],
  },
  'waltz-of-the-flowers': {
    names: {
      popular: ['胡桃夹子花之圆舞曲'],
      officialZh: '花之圆舞曲（胡桃夹子组曲）',
      officialEn: 'Waltz of the Flowers (The Nutcracker)',
      original: 'Вальс цветов (Щелкунчик)',
      originalLang: '俄语',
      catalogOpus: 'Op. 71（第二幕终场组曲）',
    },
    year: '1892',
    eraOrStyle: '浪漫主义晚期 · 芭蕾舞剧圆舞曲改编',
    detailedIntro:
      '柴可夫斯基为芭蕾舞剧《胡桃夹子》（Op. 71，1892 年）第二幕写下了《花之圆舞曲》。\n\n原曲以竖琴的华彩引入，随后圆号奏出 D 大调的圆舞曲主题；段落较多，几个主题轮流回到耳边。',
    practiceTips: [
      '圆舞曲的重心在每小节第一拍，先单练左手“低音—和弦—和弦”，让它稳而轻，像舞步一样。',
      '原曲是管弦乐，练习时想象圆号唱主题、弦乐伴奏：右手旋律连成长线，左手和弦保持轻盈。',
    ],
  },
  'sugar-plum-fairy': {
    names: {
      popular: ['糖梅仙子'],
      officialZh: '糖梅仙子舞曲（胡桃夹子组曲）',
      officialEn: 'Dance of the Sugar Plum Fairy',
      original: 'Танец феи Драже (Щелкунчик)',
      originalLang: '俄语',
      catalogOpus: 'Op. 71（第二幕双人舞变奏）',
    },
    year: '1892',
    eraOrStyle: '浪漫主义晚期 · 芭蕾奇幻小品改编',
    detailedIntro:
      '《糖梅仙子舞曲》出自柴可夫斯基的芭蕾舞剧《胡桃夹子》（1892 年），原曲由钢片琴主奏。\n\n1891 年柴可夫斯基在巴黎见到这种新乐器，悄悄订购并带回俄国，用在这支舞曲里。它晶莹的音色像小玻璃珠一颗一颗落下。',
    practiceTips: [
      '钢片琴的音色是点状的，右手用指尖快速离键，把每个音弹成一颗小珠，而不是连成一线。',
      '左手伴奏要比旋律更轻，先让它轻到几乎听不见，再慢慢加回，直到刚好托住旋律。',
    ],
  },
  'hungarian-dance-5': {
    names: {
      popular: ['匈牙利舞曲第五号', '匈五'],
      officialZh: '匈牙利舞曲 第五号',
      officialEn: 'Hungarian Dance No. 5',
      original: 'Ungarischer Tanz Nr. 5',
      originalLang: '德语',
      catalogOpus: 'WoO 1 No. 5（原为升 f 小调四手联弹，钢琴独奏版多为 g 小调）',
    },
    year: '1869',
    eraOrStyle: '浪漫主义时期 · 民族风情吉普赛舞曲',
    detailedIntro:
      '勃拉姆斯的《匈牙利舞曲》第五号取材于匈牙利吉普赛风格的民间舞曲，属于 1869 年出版的第一集。\n\n他年轻时曾与匈牙利小提琴家雷梅尼一同巡演，对这类舞曲十分着迷。曲中速度忽快忽慢，沉郁的叹息与奔放的急奏轮番出现。钢琴独奏版常见为 g 小调，原版是四手联弹。',
    practiceTips: [
      '速度的突然放慢和突然回快要事先在心里唱好，先分别练每个速度的段落，再练转换。',
      '沉郁的慢句要弹出伸缩感，句尾稍作停留；随后的急奏则立刻回到原速，不拖泥带水。',
    ],
  },
  'flight-of-the-bumblebee': {
    names: {
      popular: ['大黄蜂的飞行', '黄蜂飞舞'],
      officialZh: '野蜂飞舞',
      officialEn: 'Flight of the Bumblebee',
      original: 'Полёт шмеля (Сказка о царе Салтане)',
      originalLang: '俄语',
      catalogOpus: '歌剧《萨尔坦沙皇的故事》第三幕间奏曲',
    },
    year: '1899–1900',
    eraOrStyle: '浪漫主义晚期 / 俄国五人团 · 极速炫技小品',
    detailedIntro:
      '《野蜂飞舞》是里姆斯基-科萨科夫的歌剧《萨尔坦沙皇的故事》第三幕的管弦乐间奏曲，写于 1899 至 1900 年。\n\n剧中被施了魔法的王子变成大黄蜂飞去。乐曲几乎由不间断的半音阶急速音流组成，拉赫玛尼诺夫和齐夫拉等人都做过钢琴版本。',
    practiceTips: [
      '半音阶要一个音挨一个音走，先慢速让手指经过每个半音，弹到每个音一样轻，再提速。',
      '音流在上下起伏处会转向，先标出每次转折的位置，让手腕在转折前就提前准备好。',
    ],
  },
  passacaglia: {
    names: {
      popular: ['亨德尔帕萨卡利亚'],
      officialZh: '帕萨卡利亚（亨德尔主题 / 哈尔沃森改编）',
      officialEn: 'Passacaglia (Handel / Halvorsen)',
      original: 'Passacaglia (Harpsichord Suite No. 7, HWV 432)',
      originalLang: '意大利语 / 英语',
      catalogOpus: 'HWV 432（原调 g 小调；本谱为 a 小调改编版）',
    },
    year: '1720 / 1894',
    eraOrStyle: '巴洛克主题 / 浪漫派变奏改编',
    detailedIntro:
      '《帕萨卡利亚》取材于亨德尔《g 小调第七号古钢琴组曲》（HWV 432）的终乐章，经哈尔沃森改写而广为人知。\n\n亨德尔的组曲发表于 1720 年，哈尔沃森在 1894 年把它写成弦乐二重奏。帕萨卡利亚是在反复的和声框架上不断变奏的体裁，变奏逐步加密。这个钢琴版为 a 小调。',
    practiceTips: [
      '先找出每次循环里重复的和声骨架，只弹低音与和弦，再逐段加上上方的音型。',
      '变奏越到后面越密，要在音量上留余地，让最后的高潮比前面任何一段都更大。',
    ],
  },
  'hungarian-sonata': {
    names: {
      popular: [],
      officialZh: '匈牙利奏鸣曲',
      officialEn: 'Hungarian Sonata',
      original: 'Sonate hongroise',
      originalLang: '法语',
      catalogOpus: '保罗·德·塞内维尔 1997 年作（专辑《Les Rendez-vous du Hasard》）',
    },
    year: '1997',
    eraOrStyle: '现代新世纪 · 浪漫流行钢琴曲',
    detailedIntro:
      '《匈牙利奏鸣曲》是法国作曲家保罗·德·塞内维尔 1997 年的钢琴曲，他也是《梦中的婚礼》的作者。\n\n乐曲虽称奏鸣曲，实际是一首自由的浪漫钢琴小品，在 c 小调里以高音区清亮的琶音和低音的分解和弦为主。',
    practiceTips: [
      '高音区的琶音要清亮而不尖锐，先把音量压低，再一点点放出琶音的光泽。',
      '低音的分解和弦在换和声处有轻微的重心，先单练左手，听清每次和声的更替，再合上右手。',
    ],
  },
  'the-entertainer': {
    names: {
      popular: ['艺人', '骗中骗主题曲'],
      officialZh: '演艺人',
      officialEn: 'The Entertainer',
      original: 'The Entertainer (A Ragtime Two-Step)',
      originalLang: '英语',
      catalogOpus: '1902 年拉格泰姆钢琴曲（20 世纪美国经典）',
    },
    year: '1902',
    eraOrStyle: '拉格泰姆（Ragtime）· 早期爵士先声',
    detailedIntro:
      '《演艺人》是“拉格泰姆之王”斯科特·乔普林 1902 年发表的钢琴曲，副题为“拉格泰姆两步舞曲”。\n\n1973 年电影《骗中骗》用它作主题音乐，使它重新流行。乔普林在乐谱上叮嘱：拉格泰姆绝不该弹得太快。左手稳健的低音与和弦交替，右手的切分旋律在拍点之间跳跃。',
    practiceTips: [
      '左手是稳定的“低音—和弦”交替，先单练左手到像节拍器一样稳，再让右手去“拉扯”节奏。',
      '右手的切分音要对着左手稳定的拍子弹，先慢速分句，听清切分音落在哪里，别因为快而丢掉拍点。',
    ],
  },
  'maple-leaf-rag': {
    names: {
      popular: ['枫叶拉格泰姆'],
      officialZh: '枫叶拉格',
      officialEn: 'Maple Leaf Rag',
      original: 'Maple Leaf Rag',
      originalLang: '英语',
      catalogOpus: '1899 年拉格泰姆代表作',
    },
    year: '1899',
    eraOrStyle: '拉格泰姆（Ragtime）· 早期爵士经典',
    detailedIntro:
      '《枫叶拉格》是斯科特·乔普林 1899 年出版的钢琴曲，名字来自密苏里州塞达利亚的枫叶俱乐部。\n\n据称它是第一首乐谱销量过百万的钢琴曲，确立了拉格泰姆 AA–BB–A–CC–DD 的典型结构。曲子以 A♭ 大调、进行曲速度写成，左手在低音与和弦之间大幅跳动。',
    practiceTips: [
      '左手每一拍都要在低音和高位和弦之间大幅跳动，先单练左手，看着落点再弹。',
      '按 AA–BB–A–CC–DD 的结构分段练，重复段可以换一个力度或触键，避免两遍一模一样。',
    ],
  },
};

/**
 * POP909 华语流行经典档案（23 首周杰伦 + 16 首林俊杰 + 6 首陈奕迅 = 45 首）。
 */
const POP_DETAILS: Record<string, SongDetailedMeta> = {
  // ===== 周杰伦 Jay Chou (23 首) =====
  'bu-neng-shuo-de-mi-mi': {
    names: {
      popular: [],
      officialZh: '不能说的秘密',
      officialEn: 'Secret',
      original: '不能说的秘密',
      originalLang: '汉语',
      catalogOpus: '电影《不能说的秘密》原声带',
    },
    year: '2007',
    eraOrStyle: '华语流行 · 校园抒情摇滚',
    detailedIntro:
      '周杰伦自编自导的电影《不能说的秘密》（2007）有一首同名主题曲，由他本人作曲。\n\n钢琴版 89 小节，约 297 秒。右手开头 C5 连续重复，之后落到 B4；左手以 G 为中心，在 G2+D3、G3 之后降到 F♯3 反复。力度从 p 到 f，起伏很大。',
    practiceTips: [
      '右手开头 C5 连续重复，每一下的力度和长短要有细微变化，先唱出节奏再弹。',
      '左手从 G3 降到 F♯3 的半音下行是和声的转折，单独弹几遍，听清它如何牵动右手。',
    ],
  },
  'shi-jie-mo-ri': {
    names: {
      popular: [],
      officialZh: '世界末日',
      officialEn: 'End of the World',
      original: '世界末日',
      originalLang: '汉语',
      catalogOpus: 'EP《范特西 PLUS》（原版 1998 年由咻比嘟哗首唱）',
    },
    year: '2001',
    eraOrStyle: '华语流行 · 抒情慢板',
    detailedIntro:
      '周杰伦在 2001 年的 EP《范特西 PLUS》中收录了《世界末日》，这首歌最早由咻比嘟哗在 1998 年唱出。\n\n钢琴版 72 小节，约 254 秒。右手在 D4、C4+E4、F♯4 附近小幅度移动，像在低声叙述；左手以 G2+D3+G3 的和弦开始，再走 C3+E3+G3，和声缓缓推进。',
    practiceTips: [
      '右手开头 D4 重复几次再上到 F♯4，每次重复都要有细微差别，像在讲述。',
      '左手 G2+D3+G3 的三音和弦要弹得厚而不重，随右手的收尾逐渐把力度收回。',
    ],
  },
  'dong-feng-po': {
    names: {
      popular: [],
      officialZh: '东风破',
      officialEn: 'East Wind Breaks',
      original: '东风破',
      originalLang: '汉语',
      catalogOpus: '专辑《叶惠美》',
    },
    year: '2003',
    eraOrStyle: '华语中国风 · 五声音阶 R&B 抒情',
    detailedIntro:
      '2003 年收录于专辑《叶惠美》的《东风破》，由周杰伦作曲、方文山填词，将传统五声音阶与现代抒情节奏融为一体。\n\n前奏右手以 D4-A4-B4-E4 勾勒出古朴的五声拨弦轮廓，左手 G2-D3-G3 柔和摇曳，94 小节内余韵悠长。',
    practiceTips: [
      '前奏右手 D4-A4-B4-E4 五声拨弦线条弹得轻柔颗粒感，模仿琵琶余韵。',
      '全曲共 94 小节、每拍音符较密，注意右手装饰音与左手 G2-D3-G3 踏板同步换净。',
    ],
  },
  'zui-chang-de-dian-ying': {
    names: {
      popular: [],
      officialZh: '最长的电影',
      officialEn: 'The Longest Movie',
      original: '最长的电影',
      originalLang: '汉语',
      catalogOpus: '专辑《我很忙》',
    },
    year: '2007',
    eraOrStyle: '华语流行 · 叙事抒情慢歌',
    detailedIntro:
      '周杰伦在 2007 年专辑《我很忙》中包揽词曲的《最长的电影》，从清冷的钢琴独白缓缓推向尾段的情感爆发。\n\n前奏右手连续轻触 E4+G♯4 与 D4+G♯4 柱式双音，配合左手 E2+E3 至 C♯2+C♯3 阶梯下行低音奠定叙事基调。',
    practiceTips: [
      '开篇右手重复 E4+G♯4 转 D4+G♯4 时，上方 G♯4 保持均匀弱奏，突出下声部半音下行。',
      '全曲 116 小节、动态由 pp 攀至 mf，副歌转调推进时留意左手大跨度八度精准落点。',
    ],
  },
  'ban-dao-tie-he': {
    names: {
      popular: [],
      officialZh: '半岛铁盒',
      officialEn: 'Peninsula Ironbox',
      original: '半岛铁盒',
      originalLang: '汉语',
      catalogOpus: '专辑《八度空间》',
    },
    year: '2002',
    eraOrStyle: '华语流行 · R&B 叙事说唱抒情',
    detailedIntro:
      '《半岛铁盒》出自周杰伦 2002 年专辑《八度空间》，将轻快对话式的节奏律动与流畅抒情副歌自然缝合。\n\n右手开篇即在 B♭4、G5 与 E♭4 间灵巧折返跳跃，左手随之以 E♭3-B♭3-D3 织出慵懒的切分韵脚。',
    practiceTips: [
      '开头右手在 B♭4-G5 与 E♭4-F5 间宽跨度跳动，用四指五指轻点高音切勿手腕僵硬。',
      '全曲 85 小节包含 145 次踏板切换，主歌切分节奏段落控制好踩踏深度保持干净。',
    ],
  },
  'fa-ru-xue': {
    names: {
      popular: [],
      officialZh: '发如雪',
      officialEn: 'Hair Like Snow',
      original: '发如雪',
      originalLang: '汉语',
      catalogOpus: '专辑《十一月的萧邦》',
    },
    year: '2005',
    eraOrStyle: '华语中国风 · 古典史诗抒情',
    detailedIntro:
      '方文山填词、周杰伦作曲的《发如雪》，作为 2005 年专辑《十一月的萧邦》代表作，融合了五声古意与说唱转折。\n\n前奏右手以 C♯4+D♯4+B4 清脆和弦亮出古筝般的颗粒感，随后在 137 小节里铺陈起伏跌宕的抒情长卷。',
    practiceTips: [
      '开篇右手 C♯4+D♯4+B4 柱式和弦后紧接 F♯4-G♯4-B4-D♯5 琶音，注意高音连贯。',
      '左手由 F♯3+B3 跨至 B2 与 A♯2 的根音换位时，提前移位并在 137 小节中保持稳健拍感。',
    ],
  },
  'ye-qu': {
    names: {
      popular: [],
      officialZh: '夜曲',
      officialEn: 'Nocturne',
      original: '夜曲',
      originalLang: '汉语',
      catalogOpus: '专辑《十一月的萧邦》',
    },
    year: '2005',
    eraOrStyle: '华语流行 · 嘻哈古典跨界抒情',
    detailedIntro:
      '领衔 2005 年专辑《十一月的萧邦》的《夜曲》，以清冷的吉他分解织体与哀婉旋律说唱成为周杰伦广受喜爱的名曲。\n\n前奏右手从 F5-G5 攀至连续的 A♭5 轻声呼唤，左手则以 F2-C3-F3-A♭3 奏出深沉循环的夜色伴奏。',
    practiceTips: [
      '左手开头 F2-C3-F3-A♭3 与 E♭2-C3-E♭3-G3 的跨八度分解要均匀连贯，撑住全曲骨架。',
      '右手连弹四下 A♭5 后急落 E♭4 再跳回 G5，收拢手指动作控制好每次落键音量。',
    ],
  },
  'kai-bu-liao-kou': {
    names: {
      popular: [],
      officialZh: '开不了口',
      officialEn: "Can't Speak (I Find It Hard to Say)",
      original: '开不了口',
      originalLang: '汉语',
      catalogOpus: '专辑《范特西》',
    },
    year: '2001',
    eraOrStyle: '华语流行 · R&B 抒情慢歌',
    detailedIntro:
      '徐若瑄填词、周杰伦作曲的《开不了口》收录于 2001 年专辑《范特西》，以真挚青涩的旋律张力讲述难以言说的告白。\n\n前奏右手在 C♯4+B4 与 C♯5 间轻声倾诉，左手则以 A2+E3+A3 至 E2、D2 阶梯低音温柔托底。',
    practiceTips: [
      '开头右手 C♯4+B4 接 E4-C♯5-E4-B4 时，把上方旋律音唱连贯，E4 伴奏内声部要轻。',
      '左手由 A2+E3+A3 下行至 E2、D2 后再落入 A1 低音八度，注意 149 次踏板的及时更换。',
    ],
  },
  'ge-qian': {
    names: {
      popular: [],
      officialZh: '搁浅',
      officialEn: 'Stranded',
      original: '搁浅',
      originalLang: '汉语',
      catalogOpus: '专辑《七里香》',
    },
    year: '2004',
    eraOrStyle: '华语流行 · 戏剧性抒情慢歌',
    detailedIntro:
      '《搁浅》出自周杰伦 2004 年专辑《七里香》，全曲从轻声低语一路推升至令人揪心的高音呐喊。\n\n前奏右手以 G4+C5 与下行双音叹息开局，左手在 A2 与 B♭2 间跨度穿梭，60 小节内张力层层递进。',
    practiceTips: [
      '右手前奏连续出现 A4+C5、G4+B♭4、G4+A4 下行双音，突出上声部 C5-B♭4-A4 级进歌唱。',
      '全曲 60 小节伴随 113 次踏板，副歌情绪推进时切忌右手砸键，保持共鸣通透。',
    ],
  },
  'ming-ming-jiu': {
    names: {
      popular: [],
      officialZh: '明明就',
      officialEn: 'Obviously',
      original: '明明就',
      originalLang: '汉语',
      catalogOpus: '专辑《十二新作》',
    },
    year: '2012',
    eraOrStyle: '华语流行 · 英伦抒情慢歌',
    detailedIntro:
      '方文山写词、周杰伦作曲的《明明就》收入 2012 年专辑《十二新作》，以清冽舒展的英伦慢板情歌风貌著称。\n\n开篇右手自 E5-F♯5 轻声启唱并滑入 C♯4+A4 和弦，左手 D3-A3 至 C♯3-G♯3 伴奏平缓优雅。',
    practiceTips: [
      '开头右手从高音 E5-F♯5-E5 落入 C♯4+A4 双音时，跨指滑顺避免重拍突兀下砸。',
      '全曲仅 60 小节但每拍近七个音，中后段密集分解伴奏先慢练匀手再合拍。',
    ],
  },
  'qing-tian': {
    names: {
      popular: [],
      officialZh: '晴天',
      officialEn: 'Sunny Day',
      original: '晴天',
      originalLang: '汉语',
      catalogOpus: '专辑《叶惠美》',
    },
    year: '2003',
    eraOrStyle: '华语流行 · 校园英伦摇滚抒情',
    detailedIntro:
      '收录在 2003 年专辑《叶惠美》里的《晴天》，凭着极简清澈的吉他风前奏成为无数华语听众记忆里的青春符号。\n\n右手开篇在 E4+G4 与高音 D5 间反复点缀出清脆拨弦感，左手低音按 G3-F♯3-E3-C3 顺阶缓缓滑落。',
    practiceTips: [
      '前奏右手在 G4 与 D5 间往返点奏时用大指轻碰 G4，切忌盖住下方与上方旋律呼应。',
      '左手根音由 G3 顺着 F♯3-E3 走往 C3 的经典下行线条要弹稳，带动全曲 77 小节呼吸。',
    ],
  },
  'ai-zai-xi-yuan-qian': {
    names: {
      popular: [],
      officialZh: '爱在西元前',
      officialEn: 'Love Before AD',
      original: '爱在西元前',
      originalLang: '汉语',
      catalogOpus: '专辑《范特西》',
    },
    year: '2001',
    eraOrStyle: '华语流行 · 复古 R&B 轻快律动',
    detailedIntro:
      '周杰伦 2001 年专辑《范特西》中的《爱在西元前》，由方文山将古文明意象写进轻快俏皮的节奏情歌。\n\n前奏右手连续在 E♭4 上弹出富于弹性的同音律动，左手则以 A♭2-E♭3-A♭3 跃动切分托起怀旧风味。',
    practiceTips: [
      '开篇右手同音重复 E♭4 要带有弹性摇摆律动，切忌呆板数拍生硬敲击。',
      '全曲共 61 小节、踏板逾百次，注意副歌切分跳音处及时抬踏板免于浑浊。',
    ],
  },
  'tian-tian-de': {
    names: {
      popular: [],
      officialZh: '甜甜的',
      officialEn: 'Sweet',
      original: '甜甜的',
      originalLang: '汉语',
      catalogOpus: '专辑《我很忙》',
    },
    year: '2007',
    eraOrStyle: '华语流行 · 轻快校园甜歌',
    detailedIntro:
      '收入 2007 年专辑《我很忙》的《甜甜的》，由周杰伦作曲、方文山填词，满溢轻快清甜的校园气息。\n\n开篇右手从 E4-B4-E5 明亮跃起后落入双音，左手在 E3 与 A2+A3 间轻巧弹跳，贯穿 114 小节。',
    practiceTips: [
      '开头右手 E4-B4-E5-D♯5 跨八度上扬接双音，手指轻捷跨过黑键切莫拖泥带水。',
      '全曲 114 小节节奏欢快，左手由 E3 切至 A2+A3-C♯4+E4 时保持颗粒弹性与短踏板。',
    ],
  },
  'jian-dan-ai': {
    names: {
      popular: [],
      officialZh: '简单爱',
      officialEn: 'Simple Love',
      original: '简单爱',
      originalLang: '汉语',
      catalogOpus: '专辑《范特西》',
    },
    year: '2001',
    eraOrStyle: '华语流行 · 阳光轻摇滚',
    detailedIntro:
      '2001 年《范特西》专辑里的《简单爱》，由周杰伦谱曲、徐若瑄填词，唱出最纯粹爽朗的青春告白。\n\n右手以 G4-D5-G4 清爽开句并缀以 E4+D5 叠音，左手以 C3 与 G2 朴素根音伴随全曲 106 小节行进。',
    practiceTips: [
      '开头右手在 G4 与 D5 间轻松弹跳时，兼顾下声部 E4 与 C4 的轻柔点缀。',
      '全曲共 106 小节、节奏明朗，左手 C3-G3 与 G2-G3 伴奏手腕放松莫压死拍点。',
    ],
  },
  'suan-shen-me-nan-ren': {
    names: {
      popular: [],
      officialZh: '算什么男人',
      officialEn: 'What Kind of Man',
      original: '算什么男人',
      originalLang: '汉语',
      catalogOpus: '专辑《哎呦，不错哦》',
    },
    year: '2014',
    eraOrStyle: '华语流行 · 抒情摇滚慢板',
    detailedIntro:
      '周杰伦 2014 年专辑《哎呦，不错哦》中的《算什么男人》，由其亲自包揽词曲，直白倾吐失恋后的懊悔自问。\n\n前奏右手从 F5-E♭5-D♭5 缓缓滑落，下声部以 E♭4 与 F4 温柔接力，在五降号黑键上展开 125 小节长叙事。',
    practiceTips: [
      '开篇右手出现 E♭4+E♭5 八度及 F4+E♭5 叠音时，突出小指上方旋律且贴紧黑键发力。',
      '全曲共 125 小节、左手持续 D♭3+A♭3 摇曳，注意长乐段切换 E♭2 低音时的踏板换净。',
    ],
  },
  'hong-chen-ke-zhan': {
    names: {
      popular: [],
      officialZh: '红尘客栈',
      officialEn: 'Mundane Inn',
      original: '红尘客栈',
      originalLang: '汉语',
      catalogOpus: '专辑《十二新作》',
    },
    year: '2012',
    eraOrStyle: '华语中国风 · 武侠江湖抒情',
    detailedIntro:
      '《红尘客栈》出自周杰伦 2012 年专辑《十二新作》，方文山再度联手铺展出一幅退隐江湖的武侠意境。\n\n右手以 G4-A4-E5 五声上扬开局又轻落 D4，左手跨度游走于 F3 与 E2 之间，全曲共 101 小节。',
    practiceTips: [
      '开头右手从 E5 突落八度至 D4 再接 E4+G4-A4-E5，提前测量掌距防止碰错邻键。',
      '左手自 F3、G3 跨向低音 F2 与 E2 时保持柔缓踏板衔接，衬出古意盎然的五声长句。',
    ],
  },
  'hua-hai': {
    names: {
      popular: [],
      officialZh: '花海',
      officialEn: 'Ocean of Flowers',
      original: '花海',
      originalLang: '汉语',
      catalogOpus: '专辑《魔杰座》',
    },
    year: '2008',
    eraOrStyle: '华语流行 · 治愈系民谣抒情',
    detailedIntro:
      '2008 年专辑《魔杰座》中的《花海》，以宽广柔和的岛屿民谣气息与绵长假音转折备受听众喜爱。\n\n开篇右手自 A4-B4-C♯5 拾级而上触及 E5，左手以 D2-A2-D3 与 E2-B2-E3 宽琶音托举出晚风般的呼吸感。',
    practiceTips: [
      '左手 D2-A2-D3 转 E2-B2-E3 的十度跨度琶音要练得平顺流畅，作为温柔的拍子底盘。',
      '右手 E5 落回 F♯4 再上挑 C♯5-B4 时，保持指尖贴键连奏，唱出 81 小节的长句呼吸。',
    ],
  },
  'ju-hua-tai': {
    names: {
      popular: [],
      officialZh: '菊花台',
      officialEn: 'Chrysanthemum Terrace',
      original: '菊花台',
      originalLang: '汉语',
      catalogOpus: '专辑《依然范特西》/ 电影《满城尽带黄金甲》片尾曲',
    },
    year: '2006',
    eraOrStyle: '华语中国风 · 古典哀婉抒情',
    detailedIntro:
      '作为电影《满城尽带黄金甲》片尾曲并收于 2006 年《依然范特西》的《菊花台》，以哀婉古朴的五声线打动听众。\n\n右手以平稳的 C4-D4 起步接 D4+A4 叠音轻轻回落，85 小节的慢板中充满古典留白。',
    practiceTips: [
      '开篇右手从 C4-D4 展开 D4+F4 与 D4+A4，让上方 F4-A4-G4-F4 如二胡般连贯。',
      '全曲 85 小节配有 142 次踏板且整体慢板，左手跨至 F2、B2 低音时换踏板务必清澈。',
    ],
  },
  'pu-gong-ying-de-yue-ding': {
    names: {
      popular: [],
      officialZh: '蒲公英的约定',
      officialEn: "Dandelion's Promise",
      original: '蒲公英的约定',
      originalLang: '汉语',
      catalogOpus: '专辑《我很忙》',
    },
    year: '2007',
    eraOrStyle: '华语流行 · 校园回忆抒情',
    detailedIntro:
      '写于 2007 年《我很忙》的《蒲公英的约定》，取材自周杰伦与高中同窗的校园往事，旋律简单温暖。\n\n前奏右手从 E4-G4-C5-E5-F5 向上明亮开启，与左手 F2-A3-C3-F3 宽音域琶音一同带出淡淡怀旧。',
    practiceTips: [
      '前奏右手上行至 F5 后转入 E4+D5 六度双音再摸高 G5，注意下方 E4 要收轻。',
      '左手由低音 F2 跨越十度上探 A3 再折返，借助手腕自然转动完成 69 小节伴奏。',
    ],
  },
  'shuo-le-zai-jian': {
    names: {
      popular: [],
      officialZh: '说了再见',
      officialEn: 'Said Goodbye',
      original: '说了再见',
      originalLang: '汉语',
      catalogOpus: '专辑《跨时代》/ 电影《海洋天堂》主题曲',
    },
    year: '2010',
    eraOrStyle: '华语流行 · 钢琴抒情慢歌',
    detailedIntro:
      '2010 年收录于《跨时代》并为电影《海洋天堂》担纲主题曲的《说了再见》，以纯粹钢琴铺底讲述关于爱与告别的故事。\n\n开篇右手以 A4-D5-C♯5-D5 低声倾诉，左手由 G2 跨向 F♯2 的柔和伴奏持续推展至 71 小节。',
    practiceTips: [
      '开头右手围绕 D5 与 C♯5 细腻折返并轻点 B4，像人声倾诉般控制好句尾渐弱。',
      '左手 G2-D3-G3-B3 与 F♯2-C♯3 跨度较大且全曲 71 小节踏板勤，留意换和弦净度。',
    ],
  },
  'shuo-hao-de-xing-fu-ne': {
    names: {
      popular: [],
      officialZh: '说好的幸福呢',
      officialEn: 'Where Is the Promised Happiness',
      original: '说好的幸福呢',
      originalLang: '汉语',
      catalogOpus: '专辑《魔杰座》',
    },
    year: '2008',
    eraOrStyle: '华语流行 · 伤感钢琴抒情',
    detailedIntro:
      '方文山作词、周杰伦谱曲的《说好的幸福呢》出自 2008 年专辑《魔杰座》，以冷冽清晰的钢琴敲击拉开伤感序幕。\n\n前奏右手只以单音 G4 匀速重复，左手则在 F2+F3、G2+G3、E2+E3 的八度低音框架里缓慢流动。',
    practiceTips: [
      '前奏右手连续重复八个 G4 时，顺着左手 F-G-E 低音推进做出微小的音量渐变。',
      '全曲共 121 小节且后段副歌力度推至 f，注意左手跨八度低音的稳准节奏。',
    ],
  },
  'hei-se-you-mo': {
    names: {
      popular: [],
      officialZh: '黑色幽默',
      officialEn: 'Black Humor',
      original: '黑色幽默',
      originalLang: '汉语',
      catalogOpus: '专辑《Jay》',
    },
    year: '2000',
    eraOrStyle: '华语流行 · 经典 R&B 抒情',
    detailedIntro:
      '收入 2000 年首张个人专辑《Jay》的《黑色幽默》，是周杰伦早期词曲全包、展现自由转音与深沉和声张力的名作。\n\n开篇右手自 D4+B♭4+D5 柱式和弦轻巧滑落，左手在 B♭2 与 E♭2 八度低音间沉稳铺出 75 小节情绪起伏。',
    practiceTips: [
      '右手从 D4+B♭4+D5 向下落向 D4 后，再弹出 A4-B♭4-G4-B♭4，保持中音区连接不断。',
      '全曲 75 小节却设了 136 次踏板，左手在 B♭2+B♭3 与 E♭2 转换时及时换净踏板。',
    ],
  },
  'long-juan-feng': {
    names: {
      popular: [],
      officialZh: '龙卷风',
      officialEn: 'Tornado',
      original: '龙卷风',
      originalLang: '汉语',
      catalogOpus: '专辑《Jay》',
    },
    year: '2000',
    eraOrStyle: '华语流行 · R&B 抒情摇滚',
    detailedIntro:
      '同样问世于 2000 年《Jay》专辑的《龙卷风》，由徐若瑄写词、周杰伦谱曲，以紧迫律动与长乐句爆发让人难忘。\n\n前奏右手在 E4 至 D5 间快步绕行并叠出 E4+B4，左手 A2+E3 与 A3 稳步推进 73 小节。',
    practiceTips: [
      '开头右手从 E4 上跳 C♯5-A4-D5-C♯5 时保持颗粒清晰，后接 E4+B4 勿生硬重压。',
      '全曲每拍音符密度逾六个且踏板超过百次，主歌说唱感段落控制住右手节奏紧致度。',
    ],
  },

  // ===== 林俊杰 JJ Lin (16 首) =====
  'yi-qian-nian-yi-hou': {
    names: {
      popular: [],
      officialZh: '一千年以后',
      officialEn: 'A Thousand Years Later',
      original: '一千年以后',
      originalLang: '汉语',
      catalogOpus: '专辑《编号89757》',
    },
    year: '2005',
    eraOrStyle: '华语流行 · 科幻抒情慢歌',
    detailedIntro:
      '作为林俊杰 2005 年专辑《编号89757》的压轴之作，《一千年以后》以科幻视角唱出跨越时光的温柔守候。\n\n开篇右手自明亮的 D6 陡落 D5 再挑起 F♯4+F♯5 八度，在 58 小节内层层推升情绪。',
    practiceTips: [
      '前奏右手开篇由 D6 直落八度至 D5，再跨 F♯4+F♯5 八度上摸 B5，注意指距转换流畅。',
      '全曲 58 小节配 119 次踏板，高潮段由 pp 推至 f 时用左手 D3-F♯2-C♯3 稳住拍底。',
    ],
  },
  'ni-yao-de-bu-shi-wo': {
    names: {
      popular: [],
      officialZh: '你要的不是我',
      officialEn: "What You Want Isn't Me",
      original: '你要的不是我',
      originalLang: '汉语',
      catalogOpus: '专辑《曹操》',
    },
    year: '2006',
    eraOrStyle: '华语流行 · 伤感抒情慢歌',
    detailedIntro:
      '林俊杰 2006 年专辑《曹操》中收录的《你要的不是我》，由林怡凤填词，在克制低回的钢琴声里刻画清醒成全的痛楚。\n\n前奏右手以双音与三度交替轻叹，左手稳健走过 A2 与 F♯2 分解和弦，贯穿 67 小节。',
    practiceTips: [
      '右手开篇在 A4+B4 与 E4+C♯5 间柔和换指，保持上方 C♯5-B4-C♯5-E5 歌唱连贯。',
      '全曲共 67 小节且几乎每小节换一次踏板，左手 A2-E3-A3-B3 转 F♯2-C♯3 时保持轻柔呼吸。',
    ],
  },
  'xiu-lian-ai-qing': {
    names: {
      popular: [],
      officialZh: '修炼爱情',
      officialEn: 'Practice Love',
      original: '修炼爱情',
      originalLang: '汉语',
      catalogOpus: '专辑《因你而在 Stories Untold》',
    },
    year: '2013',
    eraOrStyle: '华语流行 · 史诗级钢琴抒情',
    detailedIntro:
      '出自林俊杰 2013 年十周年专辑《因你而在》的《修炼爱情》，以庄重深沉的抒情钢琴语言悼念一段未能告别的青春记忆。\n\n右手自 G4-A♭4-G4 轻声回绕落入 D4+F4 与 D4+G4，左手以 E♭2-G3-B♭2 宽音域伴奏推进 80 小节。',
    practiceTips: [
      '开头右手由 G4-A♭4 落至 D4+F4 后接同音 D4，下方 D4 要轻以突出 F4-D4-G4 线条。',
      '左手自 E♭2 跨十度摸向 G3 再接 B♭2，全曲 80 小节每小节踏板一次，保持庄重稳健呼吸。',
    ],
  },
  'dong-jie': {
    names: {
      popular: [],
      officialZh: '冻结',
      officialEn: 'Freeze',
      original: '冻结',
      originalLang: '汉语',
      catalogOpus: '专辑《乐行者》',
    },
    year: '2003',
    eraOrStyle: '华语流行 · R&B 抒情慢歌',
    detailedIntro:
      '林俊杰 2003 年首张专辑《乐行者》中的《冻结》，由张思尔作词，记录了希望留住初遇一瞬的青涩愿望。\n\n前奏右手从 E4-G4 跃向 D5 与 E5 亮起清甜轮廓，左手则有 C3-G3 至 A♯2+A♯3 灵巧和声色彩变化。',
    practiceTips: [
      '右手跨过 D4+C5 七度双音往 E5 伸展时保持手腕松活，突出高音 C5-E5 清亮音色。',
      '左手由 C3-G3-B2-A3 突接 A♯2+A♯3 降音八度时提前移位，144 小节中注意轻巧切换。',
    ],
  },
  'xue-bu-hui': {
    names: {
      popular: [],
      officialZh: '学不会',
      officialEn: 'Never Learn',
      original: '学不会',
      originalLang: '汉语',
      catalogOpus: '专辑《学不会 Lost N Found》',
    },
    year: '2011',
    eraOrStyle: '华语流行 · 交响钢琴抒情',
    detailedIntro:
      '2011 年加盟新东家并赴布拉格录制的《学不会》，是林俊杰同名专辑《学不会 Lost N Found》中极具交响气魄的慢板名曲。\n\n前奏右手以孤寂的三音下行动机 B♭4-G♭4-E♭4 重复吟唱，伴随左手贴合黑键的宽阔琶音推进 58 小节。',
    practiceTips: [
      '前奏右手反复下行 B♭4-G♭4-E♭4 需借助黑键天然弧度柔和触键，切忌生硬重落。',
      '全曲共 58 小节、副歌宽幅大跳可达 B♭7，高潮处提前看准高音区落指并稳住踏板换音。',
    ],
  },
  'dang-ni': {
    names: {
      popular: [],
      officialZh: '当你',
      officialEn: 'When You',
      original: '当你',
      originalLang: '汉语',
      catalogOpus: '专辑《她说 概念自选辑》（2003 年王心凌首唱）',
    },
    year: '2010（首唱 2003）',
    eraOrStyle: '华语流行 · 清新甜蜜情歌',
    detailedIntro:
      '由林俊杰创作、王心凌于 2003 年首唱并由作者在 2010 年《她说 概念自选辑》亲自重绎的《当你》，是一首清新甜蜜的抒情小品。\n\n开篇右手自 E4 挑出 E4+C5 六度双音，在左手朴实暖和的 C3+G3 伴奏中唱出日常幸福。',
    practiceTips: [
      '开头右手在 E4+C5 与 C4+E4 间穿梭时突出上方 C5-E4-F4-E4 歌唱线条，内声部要轻。',
      '左手自 C3+G3 转往 D3+F3 再低探 E2 与 F2，全曲 69 小节保持明快柔和的踏板切换。',
    ],
  },
  'wo-hai-xiang-ta': {
    names: {
      popular: [],
      officialZh: '我还想她',
      officialEn: 'I Still Miss Her',
      original: '我还想她',
      originalLang: '汉语',
      catalogOpus: '专辑《JJ 陆》',
    },
    year: '2008',
    eraOrStyle: '华语流行 · 校园回忆抒情',
    detailedIntro:
      '收入 2008 年专辑《JJ 陆》的《我还想她》，由林俊杰谱曲、邢增华填词，以干净吉他风前奏写尽失恋后的执拗思念。\n\n右手前奏从 C♯4 跃跨九度至 E5、F♯5 后缓缓折返，左手在 F♯2 与 F♯3 间织出深沉铺垫。',
    practiceTips: [
      '前奏右手由 C♯4 跨大跳上 E5-F♯5 后接 F♯4+C♯5 双音下行，注意大跳落点轻柔不砸。',
      '全曲共 60 小节配有 112 次踏板，左手在 F♯2-F♯3-A3 交替时保持均匀流畅脉冲。',
    ],
  },
  'cao-cao': {
    names: {
      popular: [],
      officialZh: '曹操',
      officialEn: 'Cao Cao',
      original: '曹操',
      originalLang: '汉语',
      catalogOpus: '专辑《曹操》',
    },
    year: '2006',
    eraOrStyle: '华语中国风 · 史诗流行摇滚',
    detailedIntro:
      '2006 年同名专辑主打《曹操》由林俊杰创作，将三国豪情与硬朗摇滚节奏熔炼成极具戏剧张力的代表作。\n\n前奏右手在高音区 E6-G6-F♯6-A6 锐利切入并骤然下探 E4，左手同步以 E2-C3-D3-E3 八度五度铿锵回应。',
    practiceTips: [
      '前奏右手在高处点出 E6-G6-F♯6-A6 后立刻下跳两个八度接 E4 再返 E6，提前备好移位。',
      '全曲共 72 小节且每拍音符超过七个，快节奏跑动时靠左手 E2-C3-D3 稳住果断拍点。',
    ],
  },
  'ai-xiao-de-yan-jing': {
    names: {
      popular: [],
      officialZh: '爱笑的眼睛',
      officialEn: 'Smiling Eyes',
      original: '爱笑的眼睛',
      originalLang: '汉语',
      catalogOpus: '专辑《她说 概念自选辑》（2005 年徐若瑄首唱）',
    },
    year: '2010（首唱 2005）',
    eraOrStyle: '华语流行 · 治愈系抒情慢歌',
    detailedIntro:
      '《爱笑的眼睛》由林俊杰作曲、瑞业作词，2005 年交由徐若瑄首唱后，于 2010 年由作者本人收录进《她说 概念自选辑》。\n\n开篇右手从 D♭5-A♭4 温柔跨下八度至 D♭4 再回升 F4+C5，68 小节里流露释然与温暖。',
    practiceTips: [
      '右手开篇在 D♭5 与 D♭4 间阔步跨跃后接 F4+C5 五度叠音，手腕放松顺势带过。',
      '左手频繁重复 A♭3 伴奏音时保持指尖轻贴，由 D♭3 转 C3 根音变化时清晰切换踏板。',
    ],
  },
  'ai-yao-zen-me-shuo-chu-kou': {
    names: {
      popular: [],
      officialZh: '爱要怎么说出口',
      officialEn: 'How to Say I Love You',
      original: '爱要怎么说出口',
      originalLang: '汉语',
      catalogOpus: '原唱赵传 1993 年《约定》（词曲：李宗盛；JJ《梦想的声音》翻唱）',
    },
    year: '1993（JJ 翻唱 2017 年播出）',
    eraOrStyle: '华语经典 · 深情摇滚抒情',
    detailedIntro:
      '《爱要怎么说出口》最早由赵传在1993年收录于专辑《约定》，词曲出自李宗盛。\n\n林俊杰后来在《梦想的声音》中翻唱了这首歌。钢琴版共59小节，右手音域C4到C6，力度从mp一路推到ff。',
    practiceTips: [
      '开头右手从C6落到C4再起G4，先单练这个大跳，再合上左手C3、G3的根音。',
      '力度从mp到ff共四档，先找出最响的乐句，把它之前的乐句压低，高潮才有对比。',
    ],
  },
  'sheng-sheng': {
    names: {
      popular: [],
      officialZh: '生生',
      officialEn: 'Sheng Sheng',
      original: '生生',
      originalLang: '汉语',
      catalogOpus: '专辑《新地球 GENESIS》',
    },
    year: '2014',
    eraOrStyle: '华语流行 · 哲思系钢琴抒情',
    detailedIntro:
      '林俊杰创作并演唱的《生生》，收录于专辑《新地球 GENESIS》。\n\n钢琴版共62小节，速度很慢，每拍平均有五个多音符。右手最高到C7，左手从D♭2的低音起步，音域跨度很大。',
    practiceTips: [
      '左手开头的低音沿B♭、A♭、G♭一路下行，先单练这条低音线，再让右手F4起步的旋律叠上去。',
      '右手最高到C7，先把C5以上的乐句单独挑出来，用很轻的力度反复弹，免得压过左手。',
    ],
  },
  'chi-bang': {
    names: {
      popular: [],
      officialZh: '翅膀',
      officialEn: 'Wings',
      original: '翅膀',
      originalLang: '汉语',
      catalogOpus: '专辑《乐行者》',
    },
    year: '2003',
    eraOrStyle: '华语流行 · 温暖抒情慢歌',
    detailedIntro:
      '《翅膀》是林俊杰2003年专辑《乐行者》里的一首慢歌。\n\n钢琴版右手从F♯4起步，第二个音位就是D♯4加B4的双音；左手以B1的深低音开场，再跳到B3，音域从B1一直铺到C♯7。',
    practiceTips: [
      '右手开头F♯4之后接D♯4加B4的双音，再上行到C♯5、D♯5，先把这条上行线唱出来再弹。',
      '左手开头B1、B3、B2是连续的八度大跳，先单练左手，用手臂带动，不要只靠手指去够。',
    ],
  },
  'bei-dui-bei-yong-bao': {
    names: {
      popular: [],
      officialZh: '背对背拥抱',
      officialEn: 'Back to Back Hug',
      original: '背对背拥抱',
      originalLang: '汉语',
      catalogOpus: '专辑《100天》',
    },
    year: '2009',
    eraOrStyle: '华语流行 · 钢琴抒情慢歌',
    detailedIntro:
      '林俊杰演唱的《背对背拥抱》，收录于2009年专辑《100天》。\n\n钢琴版右手开头反复敲E♭4与E♭5的八度，像钟摆一样铺开；左手从C2和G2的深低音出发。全曲63小节，音域从B♭1到A♭6。',
    practiceTips: [
      '开头右手连续四次E♭，后三次带E♭5的八度，先练到力度均匀，再接D5、C5的下行。',
      '左手C2、G2的低音很深，先按每小节换一次踏板来弹，听低音是否混浊，再微调换踏板的位置。',
    ],
  },
  'ji-de': {
    names: {
      popular: [],
      officialZh: '记得',
      officialEn: 'Remember',
      original: '记得',
      originalLang: '汉语',
      catalogOpus: '专辑《她说 概念自选辑》（2001 年张惠妹首唱）',
    },
    year: '2010（首唱 2001）',
    eraOrStyle: '华语流行 · 经典钢琴情歌',
    detailedIntro:
      '《记得》最早由张惠妹在2001年唱红，林俊杰2010年的演绎收录于《她说 概念自选辑》。\n\n钢琴版右手从G4起步，先在E4、F♯4之间绕行，再升到A4；左手从E2跳到B3，跨度很宽。全曲71小节，将近五分钟。',
    practiceTips: [
      '开头G4、E4、F♯4、G4、A4像一句唱词，先唱后弹，到A4处稍作停留再往下走。',
      '左手开头从E2跳到B3，跨度超过一个八度，先单手慢练，让踏板与每个低音同时更换。',
    ],
  },
  'dou-jiang-you-tiao': {
    names: {
      popular: [],
      officialZh: '豆浆油条',
      officialEn: 'Soy Milk & Youtiao',
      original: '豆浆油条',
      originalLang: '汉语',
      catalogOpus: '专辑《第二天堂》（内地版名《江南》）',
    },
    year: '2004',
    eraOrStyle: '华语流行 · 轻快生活甜歌',
    detailedIntro:
      '《豆浆油条》收录于林俊杰2004年的专辑《第二天堂》，内地版专辑名为《江南》。\n\n钢琴版右手开头在D4与D5之间八度跳进，再落到B4、A4；左手从D2、E2的低音出发。全曲91小节，力度最弱到pp。',
    practiceTips: [
      '开头右手D4跳到D5后连续重复D5，先慢速练到四个音力度相同，再接B4、A4。',
      '力度从pp到f，先找出最轻的pp段落，单独练到音量稳定，再接回前后的乐句。',
    ],
  },
  'na-xie-ni-hen-mao-xian-de-meng': {
    names: {
      popular: [],
      officialZh: '那些你很冒险的梦',
      officialEn: 'Those Were the Days',
      original: '那些你很冒险的梦',
      originalLang: '汉语',
      catalogOpus: '专辑《学不会 Lost N Found》',
    },
    year: '2011',
    eraOrStyle: '华语流行 · 恢弘抒情慢歌',
    detailedIntro:
      '林俊杰演唱的《那些你很冒险的梦》，收录于2011年专辑《学不会 Lost N Found》。\n\n钢琴版右手开头是两个B4，随后落到D4，再跳到F♯5，起伏很大；左手从G2出发，经D3到G3，再转向F♯2、C♯3，低音线不断改变方向。',
    practiceTips: [
      '先只练D4到F♯5这个超过一个八度的大跳，练到不看键盘也能落准，再放回整句。',
      '力度从p到f，全曲66小节；先定好最响的乐句，再倒着安排前面的渐强，别在前半段用光力气。',
    ],
  },
  'bu-yao-shuo-hua': {
    names: {
      popular: [],
      officialZh: '不要说话',
      officialEn: "Don't Want to Talk",
      original: '不要说话',
      originalLang: '汉语',
      catalogOpus: '专辑《不想放手》（小柯词曲）',
    },
    year: '2008',
    eraOrStyle: '华语流行 · 内敛深情抒情慢歌',
    detailedIntro:
      '陈奕迅的《不要说话》收录于2008年专辑《不想放手》，词曲出自小柯。\n\n钢琴版开头很特别：右手在D♯3上连续敲击八次，左手也在B2上反复，像压低声音的低语。全曲77小节，音域从F♯1到E6。',
    practiceTips: [
      '开头八次D♯3的同音重复，先压到p、保持力度均匀，听它像钟摆一样平稳，再加左手B2。',
      '音域最低到F♯1，先分小段换踏板，听低音有没有盖住右手，再决定换踏板的位置。',
    ],
  },
  'shi-nian': {
    names: {
      popular: ['明年今日（粤语原版）'],
      officialZh: '十年',
      officialEn: 'Ten Years',
      original: '明年今日',
      originalLang: '汉语（粤语原版《明年今日》）',
      catalogOpus: '专辑《黑·白·灰》（陈小霞作曲、林夕作词）',
    },
    year: '2003（粤语原版 2002）',
    eraOrStyle: '华语流行 · 国民级钢琴抒情经典',
    detailedIntro:
      '《十年》是陈奕迅2003年专辑《黑·白·灰》中的一首，由陈小霞作曲、林夕作词。\n\n它改编自2002年的粤语原版《明年今日》。钢琴版右手开头从E♭4出发，沿A♭3、C4、F3起伏；全曲102小节，每拍约三个半音符，不算密。',
    practiceTips: [
      '开头右手E♭4、E♭4、A♭3、C4、F3是一句下行的乐句，先弹成一口气，再加左手A♭2、E♭3。',
      '全曲102小节，每拍平均只有三个多音符，空隙较多，让每个长音保持满值再进入下一个音。',
    ],
  },
  'wu-tiao-jian': {
    names: {
      popular: [],
      officialZh: '无条件',
      officialEn: 'Unconditional',
      original: '無條件',
      originalLang: '粤语',
      catalogOpus: '专辑《准备中》（Eric Kwok 作曲、袁两半作词）',
    },
    year: '2015',
    eraOrStyle: '粤语流行 · 治愈系钢琴慢歌',
    detailedIntro:
      '《无条件》是陈奕迅2015年粤语专辑《准备中》里的一首歌，由Eric Kwok作曲、袁两半作词。\n\n钢琴版右手以C5、B4、C5开头，随后进入E4与C4的双音；左手在C3、G3、C4之间来回。全曲61小节，音域从C2到G6。',
    practiceTips: [
      '开头C5、B4、C5先用p单独弹，让音量略微递减，再接E4加C5的双音。',
      '左手开头C3、G3、C4、G3之后走向C3、B3、A2，先单练，听低音如何从C走向A。',
    ],
  },
  'ai-qing-zhuan-yi': {
    names: {
      popular: ['富士山下（粤语原版）'],
      officialZh: '爱情转移',
      officialEn: 'Love Transfer',
      original: '富士山下',
      originalLang: '汉语（粤语原版《富士山下》）',
      catalogOpus: '专辑《认了吧》（Christopher Chak 作曲、林夕作词）',
    },
    year: '2007（粤语原版 2006）',
    eraOrStyle: '华语流行 · 叙事性长乐句抒情',
    detailedIntro:
      '《爱情转移》是陈奕迅2007年专辑《认了吧》里的国语歌，由Christopher Chak作曲、林夕作词。\n\n它是2006年粤语歌《富士山下》的国语版。钢琴版右手从F6、F7起步，一路下行到C5，左手从D2展开宽阔的分解和弦。全曲108小节，音域超过五个八度。',
    practiceTips: [
      '开头右手从F7经E7落到F5、E5、D5、C5，落差大，先分两段练，F6、F7用轻触键。',
      '左手以D2、A2、D3、A3的分解和弦打底，先在慢速下数清每个音的时值，再叠右手。',
    ],
  },
  'yin-tian-kuai-le': {
    names: {
      popular: [],
      officialZh: '阴天快乐',
      officialEn: 'Cloudy Day Happiness',
      original: '阴天快乐',
      originalLang: '汉语',
      catalogOpus: '专辑《米·闪》（林俊杰作曲、易家扬作词）',
    },
    year: '2014',
    eraOrStyle: '华语流行 · 爵士感治愈钢琴慢歌',
    detailedIntro:
      '《阴天快乐》由林俊杰作曲、易家扬作词，陈奕迅演唱，收录于2014年专辑《米·闪》。\n\n钢琴版每拍平均约七个音符，织体偏密：右手开头就是G♭4加B♭4的双音，左手用G♭2低音配B♭3。全曲69小节。',
    practiceTips: [
      '开头右手是上下叠置的双音，先把上声部和下声部分别弹一遍，再合在一起。',
      '每拍约七个音符容易发糊，先用慢速把左手G♭2、B♭3的循环弹稳，再让右手双音落在它的拍点上。',
    ],
  },
  'ke-yi-le': {
    names: {
      popular: [],
      officialZh: '可以了',
      officialEn: "It's Okay",
      original: '可以了',
      originalLang: '汉语',
      catalogOpus: '专辑《米·闪》（林俊杰作曲、林怡凤作词）',
    },
    year: '2014',
    eraOrStyle: '华语流行 · 恢弘情感疗伤慢歌',
    detailedIntro:
      '陈奕迅演唱的《可以了》，由林俊杰作曲、林怡凤作词，收录于2014年专辑《米·闪》。\n\n钢琴版全曲76小节，每拍约六个半音符，写得很满。右手开头是C4加A4的双音与单音C4交替，左手以F2加F3的八度起步，在F与C之间来回。',
    practiceTips: [
      '左手F2加F3的八度接C3、F3，先单练这个F到C的来回，两个八度音要同时按下。',
      '右手总是回到C4，把反复出现的C4压轻，让A4、G4这些上方的音走出来。',
    ],
  },
};

export const SONG_DETAILS_MAP: Record<string, SongDetailedMeta> = {
  ...BEGINNER_DETAILS,
  ...CLASSICAL_DETAILS,
  ...POP_DETAILS,
};

function inferFallbackEra(category?: SongCatalogEntry['category']): string {
  switch (category) {
    case 'pop':
      return '华语流行 · 钢琴改编';
    case 'classical':
      return '古典音乐 · 经典作品';
    default:
      return '钢琴启蒙 · 精选练习';
  }
}

export function getSongDetails(song: SongSummaryForDetails): SongDetailedMeta {
  const curated = SONG_DETAILS_MAP[song.id];
  if (curated) return curated;

  return {
    names: {
      officialZh: song.titleZh,
      officialEn: song.titleEn,
      original: song.titleEn,
    },
    eraOrStyle: inferFallbackEra(song.category),
    detailedIntro: song.description,
    practiceTips: [],
  };
}
