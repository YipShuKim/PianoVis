import type { SongCatalogEntry } from '../types/piano';

/**
 * Curated popularity scores (0–100) keyed by exact catalog ID.
 * Ensures universally iconic works sit cleanly at the top of each section
 * instead of falling back to arbitrary dataset import order.
 */
const POPULARITY_BY_ID: Readonly<Record<string, number>> = {
  // Beginner iconic tunes
  'ode-to-joy': 96,
  'happy-birthday': 95,
  'jingle-bells': 94,
  'two-tigers': 92,
  'happy-new-year': 90,
  'twinkle-variations': 95,
  greensleeves: 91,
  'carol-of-the-bells': 85,
  'bella-ciao': 83,

  // Classical iconic masterpieces
  'fur-elise': 100,
  'canon-in-d': 99,
  'mariage-damour': 98,
  'turkish-march': 97,
  'moonlight-sonata': 96,
  'chopin-nocturne': 96,
  'clair-de-lune': 95,
  'pathetique-2nd': 93,
  'la-campanella': 93,
  'liebestraum-no-3': 92,
  'swan-lake': 92,
  'minuet-in-g': 91,
  'moonlight-sonata-3rd': 90,
  'bach-prelude-1': 90,
  'flight-of-the-bumblebee': 89,
  'hungarian-dance-5': 89,
  'waltz-of-the-flowers': 88,
  'chopin-ballade-1': 88,
  'chopin-waltz-op64-2': 87,
  'chopin-nocturne-20': 87,
  'gymnopedie-no-1': 86,
  'ave-maria': 86,
  'schubert-serenade': 86,
  'beethoven-symphony-5': 88,
  'mozart-sonata-16': 85,
  'air-on-the-g-string': 85,
  'arabesque-no-1': 84,
  'toccata-and-fugue': 84,
  'sugar-plum-fairy': 83,
  'the-entertainer': 82,
  'chopin-waltz-a-minor': 82,
  'chopin-prelude-4': 81,
  'maple-leaf-rag': 80,
  lacrimosa: 84,
  passacaglia: 80,
  'gnossienne-no-1': 79,
  'bach-prelude-2': 78,
  'chopin-nocturne-op9-1': 77,
  'bach-g-minor': 76,
  'hungarian-sonata': 75,
  'danse-villageoise': 64,

  // Existing Pop catalog (round 1)
  'pop-516': 100, // 晴天
  'pop-063': 99, // 不能说的秘密
  'pop-220': 99, // 十年
  'pop-292': 98, // 夜曲
  'pop-149': 97, // 修炼爱情
  'pop-074': 96, // 东风破
  'pop-236': 96, // 发如雪
  'pop-702': 96, // 简单爱
  'pop-609': 96, // 爱情转移
  'pop-751': 95, // 花海
  'pop-757': 94, // 菊花台
  'pop-019': 94, // 一千年以后
  'pop-739': 93, // 背对背拥抱
  'pop-822': 92, // 那些你很冒险的梦
  'pop-773': 91, // 记得
  'pop-359': 91, // 当你
  'pop-473': 90, // 搁浅
  'pop-194': 90, // 最长的电影
  'pop-779': 90, // 说好的幸福呢
  'pop-761': 89, // 蒲公英的约定
  'pop-520': 89, // 曹操
  'pop-710': 88, // 红尘客栈
  'pop-620': 88, // 爱笑的眼睛
  'pop-315': 87, // 学不会
  'pop-891': 87, // 龙卷风
  'pop-605': 86, // 爱在西元前
  'pop-353': 86, // 开不了口
  'pop-224': 85, // 半岛铁盒
  'pop-499': 85, // 明明就
  'pop-776': 84, // 说了再见
  'pop-889': 83, // 黑色幽默
  'pop-639': 82, // 甜甜的
  'pop-704': 81, // 算什么男人
  'pop-067': 89, // 不要说话
  'pop-494': 85, // 无条件
  'pop-844': 84, // 阴天快乐
  'pop-896': 80, // 可以了
  'pop-197': 82, // 冻结
  'pop-463': 82, // 我还想她
  'pop-147': 78, // 你要的不是我
  'pop-790': 77, // 豆浆油条
  'pop-643': 74, // 生生
  'pop-731': 73, // 翅膀
  'pop-621': 72, // 爱要怎么说出口
  'pop-712': 92, // 红玫瑰 (张碧晨 / 原唱陈奕迅)
  'pop-071': 52, // 世界末日 — niche early track, keep clearly below mega-hits

  // Eason Chan expansion (18 authentic full-length EOP arrangements)
  'pop-eason-fushishanxia': 99, // 富士山下
  'pop-eason-k-song-king': 98, // K歌之王
  'pop-eason-fukua': 98, // 浮夸
  'pop-eason-guyongzhe': 97, // 孤勇者
  'pop-eason-long-time-no-see': 96, // 好久不见
  'pop-eason-elimination': 95, // 淘汰
  'pop-eason-best-friend': 95, // 最佳损友
  'pop-eason-your-backpack': 94, // 你的背包
  'pop-eason-steady-happiness': 94, // 稳稳的幸福
  'pop-eason-red-rose': 94, // 红玫瑰（陈奕迅原唱）
  'pop-eason-bike': 93, // 单车
  'pop-eason-companion': 93, // 陪你度过漫长岁月
  'pop-eason-stay-with-me': 92, // 让我留在你身边
  'pop-eason-people-come-and-go': 92, // 人来人往
  'pop-eason-christmas': 91, // 圣诞结
  'pop-eason-us': 91, // 我们
  'pop-eason-unattached': 90, // 一丝不挂
  'pop-eason-bitter-melon': 89, // 苦瓜
  'pop-eason-qingcheng': 92, // 倾城
  'pop-eason-suiyueruge': 92, // 岁月如歌
  'pop-eason-nigeiwotinghao': 91, // 你给我听好
  'pop-eason-lonely-christmas': 90, // Lonely Christmas
  'pop-eason-hunlidezhufu': 90, // 婚礼的祝福
  'pop-eason-xiongmei': 90, // 兄妹
  'pop-fiona-a-little-love': 94, // A Little Love (冯曦妤)

  // Round 3 Beginner expansion
  'beg-rabbit': 93,
  'beg-donkey': 91,
  'beg-swallow': 91,
  'beg-good-mom': 90,
  'beg-white-dragon': 89,
  'beg-calabash': 92,
  'beg-smurfs': 89,
  'beg-motherland': 84,
  'beg-auld-lang-syne': 94,
  'beg-amazing-grace': 93,
  'beg-oh-susanna': 88,
  'beg-row-your-boat': 87,
  'beg-minuet-gm': 90,
  'beg-musette-d': 86,
  'beg-schumann-melodie': 85,
  'beg-soldiers-march': 84,

  // Round 3 Etude catalog
  'etude-burg-op100-1': 95, // 纯真
  'etude-burg-op100-2': 96, // 阿拉伯风格曲
  'etude-burg-op100-9': 86, // 打猎
  'etude-burg-op100-15': 88, // 叙事曲
  'etude-hanon-1': 94,
  'etude-hanon-2': 89,
  'etude-hanon-3': 86,
  'etude-hanon-4': 84,
  'etude-hanon-5': 82,
  'etude-czerny-599-11': 91,
  'etude-czerny-599-100': 92,
  'etude-czerny-599-1': 89,
  'etude-czerny-599-2': 87,
  'etude-czerny-599-3': 86,
  'etude-czerny-599-4': 85,
  'etude-czerny-599-5': 85,
  'etude-czerny-599-6': 84,
  'etude-czerny-599-7': 83,
  'etude-czerny-599-8': 83,
  'etude-czerny-599-9': 83,
  'etude-czerny-599-10': 84,
  'etude-czerny-599-12': 84,
  'etude-czerny-599-13': 84,
  'etude-czerny-599-14': 84,
  'etude-czerny-599-15': 85,
  'etude-czerny-599-16': 83,
  'etude-czerny-599-17': 83,
  'etude-czerny-599-18': 86,
  'etude-czerny-599-19': 84,
  'etude-czerny-599-20': 85,
  'etude-czerny-599-21': 86,
  'etude-czerny-599-22': 86,
  'etude-czerny-599-36': 87,
  'etude-beyer-101-106': 88,
  'etude-beyer-101-100': 86,
  'etude-beyer-101-104': 84,
  'etude-beyer-101-102': 83,
  'etude-beyer-101-98': 83,
  'etude-beyer-101-95': 82,
  'etude-beyer-101-92': 82,
  'etude-beyer-101-90': 83,
  'etude-beyer-101-88': 83,
  'etude-beyer-101-85': 81,
  'etude-beyer-101-82': 81,
  'etude-beyer-101-80': 82,
  'etude-beyer-101-78': 82,
  'etude-beyer-101-74': 82,
  'etude-beyer-101-70': 80,
  'etude-beyer-101-68': 80,
  'etude-beyer-101-65': 81,
  'etude-beyer-101-60': 81,
  'etude-beyer-101-55': 82,
  'etude-beyer-101-52': 81,
  'etude-beyer-101-50': 81,
  'etude-beyer-101-48': 80,
  'etude-beyer-101-44': 81,
  'etude-beyer-101-42': 80,
  'etude-czerny-821-1': 87,
  'etude-czerny-821-2': 84,
  'etude-czerny-821-3': 82,
  'etude-czerny-821-4': 80,
  'etude-czerny-821-5': 79,
  'etude-czerny-840-1': 83,
  'etude-czerny-840-2': 81,
  'etude-beyer-kinderlied': 90,
  'etude-beyer-abendlied': 85,
  'etude-beyer-op101-66': 87,
  'etude-clem-36-1-2': 85,
  'etude-clem-36-1-3': 86,
  'etude-clem-36-2-1': 84,
  'etude-clem-36-3-1': 88,
  'etude-clem-36-4-1': 83,
  'etude-clem-36-5-1': 82,
  'etude-burg-perlen': 84,
  'etude-burg-quelle': 82,
  'etude-burg-agitato': 83,
  'etude-burg-geschwindigkeit': 81,
  'etude-burg-erwachen': 79,
  'etude-burg-gewitter': 85,
  'etude-burg-sylphen': 82,
  'etude-burg-trennung': 78,
  'etude-burg-spinnerlied': 83,

  // Round 3 Classical expansion
  'cls-ty-juni': 90, // 六月：船歌
  'cls-ty-oktober': 89, // 十月：秋之歌
  'cls-ty-november': 85, // 十一月：雪橇
  'cls-ty-april': 83, // 四月：松雪草
  'cls-mond-2': 86, // 月光奏鸣曲 第二乐章
  'cls-appass-3': 89, // 热情奏鸣曲 第三乐章
  'cls-waldstein-3': 88, // 华尔斯坦 第三乐章
  'cls-mz-331-1': 91, // K.331 第一乐章
  'cls-mz-330-1': 86, // K.330 第一乐章
  'cls-mz-545-2': 84, // K.545 第二乐章
  'cls-chpn-op10-e01': 91, // 瀑布练习曲
  'cls-chpn-op25-e1': 90, // 竖琴练习曲
  'cls-chpn-op25-e12': 92, // 大海练习曲
  'cls-chpn-op27-1': 86, // 升 c 小调夜曲 Op.27 No.1
  'cls-chp-op31': 91, // 第二谐谑曲 Op.31
  'cls-chpn-p7': 87, // A 大调前奏曲 Op.28 No.7
  'cls-bach-850': 82, // BWV 850
  'cls-grieg-butterfly': 86, // 蝴蝶
  'cls-grieg-elfentanz': 84, // 小精灵之舞
  'cls-liz-et-trans4': 88, // 马捷帕
  'cls-schuim-1': 84, // 即兴曲 Op.90 No.1
  'cls-schuim-4': 88, // 即兴曲 Op.90 No.4
  'cls-debussy-cc-1': 87, // 梯度博士练习曲
  'cls-rav-ondi': 89, // 水妖
  'cls-br-rhap': 86, // g 小调狂想曲 Op.79 No.2

  // Round 4 Modern Piano / Film & Anime OST
  'ost-merry-christmas-mr-lawrence': 100,
  'ost-river-flows': 99,
  'ost-always-with-me': 98,
  'ost-summer': 98,
  'ost-flower-dance': 97,
  'ost-melody-of-the-night': 95,
  'ost-melody-of-the-night-5': 99, // 夜的钢琴曲五
  'ost-melody-of-the-night-6': 91, // 夜的钢琴曲六
  'ost-melody-of-the-night-4': 89, // 夜的钢琴曲四
  'ost-melody-of-the-night-2': 88, // 夜的钢琴曲二
  'ost-luv-letter': 99, // Luv Letter（情书）
  'ost-castle-in-the-sky': 100, // 天空之城
  'ost-energy-flow': 96, // Energy Flow
  'ost-aqua': 94, // Aqua
  'ost-merry-go-round': 96,
  'ost-kiss-the-rain': 96,
  'ost-one-summers-day': 95,
  'ost-adeline': 95, // 水边的阿狄丽娜
  'ost-a-comme-amour': 94, // 秋日私语
  'ost-cornfield-chase': 94, // 星际穿越：玉米地追逐
  'ost-comptine': 93, // 另一个夏天的童谣
  'ost-nuvole-bianche': 93, // 白云
  'ost-experience': 92,
  'ost-totoro': 92,
  'ost-souvenir-denfance': 91, // 童年的回忆
  'ost-ocean-view': 91, // 看得见海的街道
  'ost-butterfly-lovers': 91, // 梁祝
  'ost-suzume': 90,
  'ost-sparkle': 90,
  'ost-unravel': 90,
  'ost-sadness-sorrow': 89, // 哀与悲
  'ost-amelie': 89,
  'ost-orange': 88,
  'ost-ashitaka': 88,
  'ost-name-of-life': 87,
  'ost-love-is-blue': 87,
  'ost-maybe': 86,
  'ost-shi-jin-smile': 85,
};

/**
 * Popularity scores keyed by normalized Chinese title (spaces/punctuation stripped),
 * so newly expanded pop & classical songs automatically land in the right tier.
 */
const POPULARITY_BY_TITLE: Readonly<Record<string, number>> = {
  // Pop mega-hits
  晴天: 100,
  不能说的秘密: 99,
  十年: 99,
  夜曲: 98,
  红豆: 98,
  修炼爱情: 97,
  七里香: 97,
  稻香: 97,
  青花瓷: 97,
  东风破: 96,
  发如雪: 96,
  简单爱: 96,
  爱情转移: 96,
  富士山下: 99,
  k歌之王: 98,
  浮夸: 98,
  孤勇者: 97,
  好久不见: 96,
  淘汰: 95,
  最佳损友: 95,
  你的背包: 94,
  稳稳的幸福: 94,
  单车: 93,
  陪你度过漫长岁月: 93,
  让我留在你身边: 92,
  人来人往: 92,
  圣诞结: 91,
  我们: 91,
  一丝不挂: 90,
  苦瓜: 89,
  倾城: 92,
  岁月如歌: 92,
  你给我听好: 91,
  lonelychristmas: 90,
  婚礼的祝福: 90,
  兄妹: 90,
  alittlelove: 94,
  花海: 95,
  小幸运: 95,
  突然好想你: 95,
  勇气: 95,
  甜蜜蜜: 95,
  菊花台: 94,
  我只在乎你: 94,
  传奇: 94,
  贝加尔湖畔: 94,
  江南: 94,
  一千年以后: 94,
  说谎: 93,
  丑八怪: 93,
  清明雨上: 93,
  你不知道的事: 93,
  消愁: 93,
  背对背拥抱: 93,
  演员: 93,
  红玫瑰: 92,
  开始懂了: 92,
  会呼吸的痛: 92,
  那些你很冒险的梦: 92,
  我愿意: 92,
  匆匆那年: 92,
  千言万语: 92,
  但愿人长久: 92,
  月亮代表我的心: 95,
  后来: 94,
  记得: 91,
  当你: 91,
  暖暖: 91,
  绅士: 91,
  喜剧之王: 91,
  搁浅: 90,
  最长的电影: 90,
  说好的幸福呢: 90,
  体面: 90,
  小情歌: 90,
  蒲公英的约定: 89,
  曹操: 89,
  不要说话: 89,
  红尘客栈: 88,
  爱笑的眼睛: 88,
  温柔: 88,
  知足: 88,
  倔强: 88,
  画心: 88,
  如果这就是爱情: 88,
  吻别: 89,
  一千个伤心的理由: 87,
  听海: 87,
  我可以抱你吗: 87,
  学不会: 87,
  龙卷风: 87,
  爱在西元前: 86,
  开不了口: 86,
  半岛铁盒: 85,
  明明就: 85,
  无条件: 85,
  小酒窝: 85,
  她说: 85,
  可惜没如果: 86,
  断桥残雪: 87,
  素颜: 87,
  有何不可: 88,
  庐州月: 86,
  玫瑰花的葬礼: 86,
  说了再见: 84,
  阴天快乐: 84,
  黑色幽默: 83,
  宁夏: 86,
  可惜不是你: 89,
  分手快乐: 86,
  暖心: 80,
  甜甜的: 82,
  算什么男人: 81,
  世界末日: 52,

  // Classical iconic masterpieces
  夜的钢琴曲五: 99,
  夜的钢琴曲5: 99,
  夜的钢琴曲六: 91,
  夜的钢琴曲四: 89,
  夜的钢琴曲二: 88,
  luvletter: 99,
  天空之城: 100,
  energyflow: 96,
  aqua: 94,
  致爱丽丝: 100,
  d大调卡农: 99,
  梦中的婚礼: 98,
  土耳其进行曲: 97,
  月光奏鸣曲第一乐章: 96,
  降e大调夜曲op9no2: 96,
  月光德彪西: 95,
  月光: 95,
  幻想即兴曲: 95,
  小星星十二段变奏曲: 95,
  欢乐颂: 96,
  梦幻曲: 94,
  梦幻曲op15no7: 94,
  革命练习曲: 94,
  革命: 94,
  悲怆奏鸣曲第二乐章: 93,
  悲怆第一乐章: 92,
  悲怆奏鸣曲第一乐章: 92,
  悲怆第三乐章: 91,
  悲怆奏鸣曲第三乐章: 91,
  钟: 93,
  钟帕格尼尼大练习曲no3: 93,
  爱之梦第三号: 92,
  爱之梦: 92,
  天鹅湖: 92,
  g大调小步舞曲: 91,
  匈牙利狂想曲第二号: 91,
  雨滴前奏曲: 91,
  雨滴前奏曲op28no15: 91,
  黑键练习曲: 90,
  冬风练习曲: 90,
  华丽大圆舞曲: 90,
  月光奏鸣曲第三乐章: 90,
  c大调前奏曲bwv846: 90,
  水之嬉戏: 89,
  英雄波兰舞曲: 89,
  野蜂飞舞: 89,
  匈牙利舞曲第五号: 89,
  花之圆舞曲: 88,
  命运交响曲第一乐章: 88,
  g小调第一叙事曲op23: 88,
  升c小调前奏曲op3no2: 87,
  升c小调圆舞曲op64no2: 87,
  升c小调夜曲no20遗作: 87,
  降d大调夜曲op27no2: 87,
  热情第一乐章: 87,
  热情奏鸣曲第一乐章: 87,
  华尔斯坦第一乐章: 86,
  黎明第一乐章: 86,
  华尔斯坦黎明第一乐章: 86,
  裸体歌舞第一首: 86,
  圣母颂: 86,
  圣母颂d839: 86,
  小夜曲舒伯特李斯特: 86,
  葬礼进行曲: 85,
  葬礼进行曲op35no3: 85,
  g小调前奏曲op23no5: 85,
  c大调钢琴奏鸣曲k545: 85,
  g弦上的咏叹调: 85,
  快乐的农夫: 84,
  快乐的农夫op68no10: 84,
  降e大调即兴曲op90no2: 84,
  降g大调即兴曲op90no3: 84,
  f小调音乐瞬间op94no3: 83,
  致春天: 83,
  致春天op43no6: 83,
  特罗尔德豪根的婚礼日: 82,
  黑娃娃的步态舞: 82,
  威尼斯船歌op62no5: 81,
  威尼斯船歌: 81,
  克莱门蒂c大调小奏鸣曲op36no1: 81,
  图画展览会漫步: 80,
  春之歌: 80,
  春之歌op32no3: 80,
  探戈: 80,
  探戈op165no2: 80,
  降e大调间奏曲op117no1: 79,
  鬼火: 79,
  异国与异国人民: 78,
  甜蜜的回忆: 78,
  贝加摩组曲前奏曲: 79,
};

/** Artist tier bonus used only when a song has no explicit curated score. */
const ARTIST_FALLBACK_BASE: Readonly<Record<string, number>> = {
  周杰伦: 68,
  陈奕迅: 66,
  林俊杰: 66,
  邓丽君: 65,
  王菲: 65,
  五月天: 65,
  梁静茹: 63,
  张学友: 64,
  李健: 63,
  薛之谦: 63,
  王力宏: 62,
  孙燕姿: 64,
  陶喆: 62,
  毛不易: 62,
  张惠妹: 62,
  蔡依林: 61,
  许嵩: 62,
  林宥嘉: 61,
  刘若英: 62,
  田馥甄: 61,
  李荣浩: 61,
  张信哲: 60,
  刘德华: 60,
  张靓颖: 59,
  张宇: 59,
  张杰: 58,
  张碧晨: 60,
  肖邦: 72,
  贝多芬: 72,
  莫扎特: 71,
  李斯特: 70,
  德彪西: 69,
  巴赫: 69,
  拉赫玛尼诺夫: 69,
  舒伯特: 68,
  舒曼: 68,
  拉威尔: 67,
  柴可夫斯基: 67,
  勃拉姆斯: 66,
  格里格: 65,
  布格缪勒: 70,
  车尔尼: 68,
  哈农: 67,
  拜厄: 66,
  克莱门蒂: 67,
  坂本龙一: 76,
  久石让: 76,
  石进: 74,
  'DJ Okawari': 74,
  李闰珉: 74,
  '理查德·克莱德曼': 73,
  '汉斯·季默': 73,
  '鲁多维科·艾奥迪': 72,
  '扬·提尔森': 71,
  门德尔松: 65,
};

function normalizeTitleKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[\s·.,，。()（）\-—_/:：'"]/g, '')
    .trim();
}

/**
 * Extracts a clean Chinese display artist/composer name from a bilingual string.
 * e.g. `'周杰伦 Jay Chou'` -> `'周杰伦'`, `'肖邦 Frédéric Chopin'` -> `'肖邦'`.
 */
export function extractDisplayArtist(composer: string): string {
  const trimmed = composer.trim();
  if (!trimmed) return '未知';
  const cjkMatch = trimmed.match(/^([\u4e00-\u9fff][\u4e00-\u9fff·/\s-]*?)\s+[A-Za-zÀ-ÿ]/);
  if (cjkMatch && cjkMatch[1]) {
    return cjkMatch[1].trim();
  }
  return trimmed;
}

/**
 * Returns a deterministic popularity score (0–100) for sorting the repertoire.
 */
export function getSongPopularity(entry: SongCatalogEntry): number {
  const byId = POPULARITY_BY_ID[entry.id];
  if (byId !== undefined) return byId;

  const fullKey = normalizeTitleKey(entry.titleZh);
  const byTitle = POPULARITY_BY_TITLE[fullKey];
  if (byTitle !== undefined) return byTitle;

  const baseTitle = normalizeTitleKey(entry.titleZh.replace(/[（(].*?[)）]/g, ''));
  const byBaseTitle = POPULARITY_BY_TITLE[baseTitle];
  if (byBaseTitle !== undefined) return byBaseTitle;

  // Fallback for prefix matches such as "幻想即兴曲 Op.66"
  for (const [k, score] of Object.entries(POPULARITY_BY_TITLE)) {
    if (k.length >= 2 && (fullKey.startsWith(k) || baseTitle === k)) {
      return Math.max(0, score - 1);
    }
  }

  const artist = extractDisplayArtist(entry.composer);
  const artistBase =
    ARTIST_FALLBACK_BASE[artist] ??
    (entry.category === 'classical'
      ? 62
      : entry.category === 'etude'
        ? 64
        : entry.category === 'ost'
          ? 68
          : 56);

  // Subtle deterministic spread by note count so ordering within the same artist feels rich
  const lengthBonus = Math.min(5, Math.floor(entry.noteCount / 400));
  return Math.max(30, Math.min(76, artistBase + lengthBonus));
}
