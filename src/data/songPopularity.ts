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
  'jingle-bells': 95,
  'two-tigers': 94,
  'happy-new-year': 90,
  'twinkle-variations': 95,
  greensleeves: 91,
  'carol-of-the-bells': 85,
  'bella-ciao': 83,

  // Classical iconic masterpieces
  'fur-elise': 100,
  'canon-george-winston': 100,
  'canon-in-d': 99,
  'mariage-damour': 99,
  'mariage-damour-george-davidson': 98,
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
  'qing-tian': 100, // 晴天
  'bu-neng-shuo-de-mi-mi': 99, // 不能说的秘密
  'shi-nian': 99, // 十年
  'ye-qu': 98, // 夜曲
  'xiu-lian-ai-qing': 97, // 修炼爱情
  'dong-feng-po': 96, // 东风破
  'fa-ru-xue': 96, // 发如雪
  'jian-dan-ai': 96, // 简单爱
  'ai-qing-zhuan-yi': 96, // 爱情转移
  'hua-hai': 95, // 花海
  'ju-hua-tai': 94, // 菊花台
  'yi-qian-nian-yi-hou': 94, // 一千年以后
  'bei-dui-bei-yong-bao': 93, // 背对背拥抱
  'na-xie-ni-hen-mao-xian-de-meng': 92, // 那些你很冒险的梦
  'ji-de': 91, // 记得
  'dang-ni': 91, // 当你
  'ge-qian': 90, // 搁浅
  'zui-chang-de-dian-ying': 90, // 最长的电影
  'shuo-hao-de-xing-fu-ne': 90, // 说好的幸福呢
  'pu-gong-ying-de-yue-ding': 89, // 蒲公英的约定
  'cao-cao': 89, // 曹操
  'hong-chen-ke-zhan': 88, // 红尘客栈
  'ai-xiao-de-yan-jing': 88, // 爱笑的眼睛
  'xue-bu-hui': 87, // 学不会
  'long-juan-feng': 87, // 龙卷风
  'ai-zai-xi-yuan-qian': 86, // 爱在西元前
  'kai-bu-liao-kou': 86, // 开不了口
  'ban-dao-tie-he': 85, // 半岛铁盒
  'ming-ming-jiu': 85, // 明明就
  'shuo-le-zai-jian': 84, // 说了再见
  'hei-se-you-mo': 83, // 黑色幽默
  'tian-tian-de': 82, // 甜甜的
  'suan-shen-me-nan-ren': 81, // 算什么男人
  'bu-yao-shuo-hua': 89, // 不要说话
  'wu-tiao-jian': 85, // 无条件
  'yin-tian-kuai-le': 84, // 阴天快乐
  'ke-yi-le': 80, // 可以了
  'dong-jie': 82, // 冻结
  'wo-hai-xiang-ta': 82, // 我还想她
  'ni-yao-de-bu-shi-wo': 78, // 你要的不是我
  'dou-jiang-you-tiao': 77, // 豆浆油条
  'sheng-sheng': 74, // 生生
  'chi-bang': 73, // 翅膀
  'ai-yao-zen-me-shuo-chu-kou': 72, // 爱要怎么说出口
  'hong-mei-gui-diamond-zhang': 92, // 红玫瑰 (张碧晨 / 原唱陈奕迅)
  'shi-jie-mo-ri': 52, // 世界末日 — niche early track, keep clearly below mega-hits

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

  // Wave 8 Iconic Pop Hits (+53)
  'pop-famous-jay-gaobai-qiqiu': 99,
  'pop-famous-jay-qinghuaci': 99,
  'pop-famous-jay-daoxiang': 98,
  'pop-famous-jay-qilixiang': 98,
  'pop-famous-jay-lantingxu': 97,
  'pop-famous-jay-yilu-xiangbei': 96,
  'pop-famous-jay-yanhua-yileng': 96,
  'pop-famous-jay-shanhuhai': 95,
  'pop-famous-jay-feng': 95,
  'pop-famous-jay-anjing': 95,
  'pop-famous-jay-caihong': 94,
  'pop-famous-jay-ting-mama': 95,
  'pop-famous-jj-jiangnan': 97,
  'pop-famous-jj-kexi-meiruguo': 96,
  'pop-famous-jj-buwei-shui': 95,
  'pop-famous-jj-tashuo': 95,
  'pop-famous-jj-zuichibi': 94,
  'pop-famous-jj-xiaojiuwo': 94,
  'pop-famous-jj-guanjianci': 92,
  'pop-famous-beyond-haikuo-tiankong': 99,
  'pop-famous-beyond-guanghui-suiyue': 97,
  'pop-famous-beyond-xihuanni': 96,
  'pop-famous-teresa-yueliang': 98,
  'pop-famous-teresa-manbu': 93,
  'pop-famous-gem-paomo': 96,
  'pop-famous-gem-guangnian': 95,
  'pop-famous-gem-duoyuan': 93,
  'pop-famous-zhoushen-dayu': 96,
  'pop-famous-qifengle': 96,
  'pop-famous-huxia-naxienian': 95,
  'pop-famous-pushu-pingfan': 95,
  'pop-famous-rene-houlai': 96,
  'pop-famous-guangliang-tonghua': 95,
  'pop-famous-yuwenwen-timian': 93,
  'pop-famous-fish-kexi-bushi-ni': 94,
  'pop-famous-hacken-yueban': 94,
  'pop-famous-yoyo-zhuiguangzhe': 93,
  'pop-famous-li-nianshao-youwei': 93,
  'pop-famous-joker-yanyuan': 94,
  'pop-famous-joker-renzhen-xue': 93,
  'pop-famous-angela-yinxing': 93,
  'pop-famous-escape-yekong': 94,
  'pop-famous-priscilla-qianqian': 94,
  'pop-famous-sandy-zhishao': 94,
  'pop-famous-chang-dahai': 93,
  'pop-famous-sodagreen-xiaoqingge': 93,
  'pop-famous-leslie-feng-jixu-chui': 94,
  'pop-famous-leslie-dang-ai': 94,
  'pop-famous-mayday-zhizu': 93,
  'pop-famous-mayday-juejiang': 94,
  'pop-famous-mayday-wenrou': 93,
  'pop-famous-stefanie-tianheihei': 94,
  'pop-famous-fiona-proud-of-you': 92,

  // Wave 6 Mandopop & Western Pop Classics (+54)
  'pop-famous-jacky-wenbie': 98, // 吻别
  'pop-famous-jacky-yiqian-shaxin': 96, // 一千个伤心的理由
  'pop-famous-jacky-tala-ting': 95,
  'pop-famous-jacky-zhufu': 94,
  'pop-famous-jay-shuohao-buku': 97, // 说好不哭
  'pop-famous-jay-xingqing': 96, // 星晴
  'pop-famous-jay-tuihou': 95,
  'pop-famous-jay-guiji': 95,
  'pop-famous-jay-jiekou': 95,
  'pop-famous-jay-geiwo-yishouge': 95,
  'pop-famous-jay-dengni-xiake': 95,
  'pop-famous-stefanie-wohuainian': 97, // 我怀念的
  'pop-famous-andy-bingyu': 95, // 冰雨
  'pop-famous-fish-fenshou-kuaile': 95,
  'pop-famous-fish-manleng': 93,
  'pop-famous-hebe-jimo-jimo': 94,
  'pop-famous-joker-gangganghao': 94,
  'pop-famous-li-libai': 95,
  'pop-famous-li-mote': 94,
  'pop-famous-vae-duanqiao-canxue': 95,
  'pop-famous-hua-yanhuo-chenai': 94,
  'pop-famous-eric-yihou-biezuo': 94,
  'pop-famous-eric-ni-haobuhao': 94,
  'pop-famous-accusefive-airen': 94,
  'pop-famous-angela-ouluola': 94,
  'pop-famous-chenli-xiaoban': 93,
  'pop-famous-chenli-qimiao': 93,
  'pop-famous-song-anheqiao': 94,
  'pop-famous-karen-shengxia': 94,
  'pop-famous-karen-zheshijie': 95,
  'pop-famous-tanya-hongse': 94,
  'pop-famous-david-ai-henjiandan': 95,
  'pop-famous-david-putong': 93,
  'pop-famous-leehom-dacheng': 94,
  'pop-famous-gem-tiantang-mogui': 94,
  'pop-famous-adele-someone-like-you': 98, // Someone Like You
  'pop-famous-adele-rolling-deep': 96,
  'pop-famous-coldplay-viva': 97, // Viva La Vida
  'pop-famous-coldplay-fix-you': 95,
  'pop-famous-queen-bohemian': 98, // Bohemian Rhapsody
  'pop-famous-beatles-hey-jude': 97, // Hey Jude
  'pop-famous-ed-perfect': 96,
  'pop-famous-ed-shape-of-you': 95,
  'pop-famous-john-all-of-me': 96,
  'pop-famous-taylor-love-story': 96,
  'pop-famous-bruno-when-i-was': 95,
  'pop-famous-bruno-just-the-way': 94,
  'pop-famous-westlife-raise-me-up': 95,
  'pop-famous-richard-right-here': 94,
  'pop-famous-carpenters-yesterday-once-more': 96,
  'pop-famous-lennon-imagine': 96,
  'pop-famous-alan-faded': 95,
  'pop-famous-gaga-shallow': 95,
  'pop-famous-christina-thousand-years': 95,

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

  // Wave 8 Beginner expansion (+53)
  'beg-little-star': 97,
  'beg-fireflies': 94,
  'beg-edelweiss': 94,
  'beg-farewell': 95,
  'beg-jasmine': 95,
  'beg-silent-night': 94,
  'beg-do-re-mi': 93,
  'beg-schubert-lullaby': 93,
  'beg-brahms-lullaby': 93,
  'beg-only-mom': 92,
  'beg-row-oars': 92,
  'beg-penghu-bay': 92,
  'beg-count-ducks': 91,
  'beg-london-bridge': 91,
  'beg-kangding': 91,
  'beg-lupin-flower': 91,
  'beg-snail-oriole': 90,
  'beg-mushroom-girl': 90,
  'beg-where-spring': 90,
  'beg-painter': 89,
  'beg-little-bee': 89,
  'beg-doll-bear': 89,
  'beg-orchid-grass': 89,
  'beg-conch-shell': 89,
  'beg-three-bears': 89,
  'beg-find-friends': 88,
  'beg-newspaper-boy': 88,
  'beg-country-road': 88,
  'beg-youth-dance': 88,
  'beg-half-moon': 88,
  'beg-little-boat': 87,
  'beg-song-smile': 87,
  'beg-go-to-school': 87,
  'beg-clap-hands': 87,
  'beg-one-penny': 86,
  'beg-handkerchief': 86,
  'beg-pull-turnip': 86,
  'beg-plant-sun': 86,
  'beg-wahaha': 86,
  'beg-red-riding-hood': 86,
  'beg-mud-doll': 85,
  'beg-work-glory': 85,
  'beg-brave-knight': 85,
  'beg-little-grass': 85,
  'beg-cuckoo': 84,
  'beg-ten-indians': 84,
  'beg-loach': 84,
  'beg-step-waves': 84,
  'beg-windmill': 84,
  'beg-red-flower': 84,
  'beg-little-frog': 83,
  'beg-little-duck': 83,
  'beg-counting-frogs': 83,

  // Round 3 Etude catalog
  'etude-burg-op100-1': 94, // 纯真
  'etude-burg-op100-2': 95, // 阿拉伯风格曲
  'etude-burg-op100-9': 86, // 打猎
  'etude-burg-op100-15': 92, // 叙事曲
  'etude-hanon-1': 100,
  'etude-hanon-2': 93,
  'etude-hanon-3': 86,
  'etude-hanon-4': 84,
  'etude-hanon-5': 82,
  'etude-czerny-599-11': 96,
  'etude-czerny-599-100': 92,
  'etude-czerny-599-1': 99,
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
  'etude-czerny-599-28': 86,
  'etude-czerny-599-36': 87,
  'etude-czerny-599-23': 85,
  'etude-czerny-599-24': 85,
  'etude-czerny-599-25': 85,
  'etude-czerny-599-26': 85,
  'etude-czerny-599-27': 85,
  'etude-czerny-599-29': 85,
  'etude-czerny-599-30': 85,
  'etude-czerny-599-31': 85,
  'etude-czerny-599-32': 85,
  'etude-czerny-599-33': 85,
  'etude-czerny-599-34': 85,
  'etude-czerny-599-35': 85,
  'etude-czerny-599-37': 85,
  'etude-czerny-599-38': 85,
  'etude-czerny-599-39': 85,
  'etude-czerny-599-40': 85,
  'etude-czerny-599-41': 84,
  'etude-czerny-599-42': 84,
  'etude-czerny-599-43': 84,
  'etude-czerny-599-44': 84,
  'etude-czerny-599-45': 84,
  'etude-czerny-599-46': 84,
  'etude-czerny-599-47': 84,
  'etude-czerny-599-48': 84,
  'etude-czerny-599-49': 84,
  'etude-czerny-599-50': 84,
  'etude-czerny-599-51': 84,
  'etude-czerny-599-52': 84,
  'etude-czerny-599-53': 84,
  'etude-czerny-599-54': 84,
  'etude-czerny-599-55': 84,
  'etude-czerny-599-56': 84,
  'etude-czerny-599-57': 84,
  'etude-czerny-599-58': 84,
  'etude-czerny-599-59': 84,
  'etude-czerny-599-60': 84,
  'etude-czerny-599-61': 84,
  'etude-czerny-599-62': 84,
  'etude-czerny-599-63': 84,
  'etude-czerny-599-64': 84,
  'etude-czerny-599-65': 84,
  'etude-czerny-599-66': 84,
  'etude-czerny-599-67': 84,
  'etude-czerny-599-68': 84,
  'etude-czerny-599-69': 84,
  'etude-czerny-599-70': 84,
  'etude-czerny-599-71': 83,
  'etude-czerny-599-72': 83,
  'etude-czerny-599-73': 83,
  'etude-czerny-599-74': 83,
  'etude-czerny-599-75': 83,
  'etude-czerny-599-76': 83,
  'etude-czerny-599-77': 83,
  'etude-czerny-599-78': 83,
  'etude-czerny-599-79': 83,
  'etude-czerny-599-80': 83,
  'etude-czerny-599-81': 83,
  'etude-czerny-599-82': 83,
  'etude-czerny-599-83': 83,
  'etude-czerny-599-84': 83,
  'etude-czerny-599-85': 83,
  'etude-czerny-599-86': 83,
  'etude-czerny-599-87': 83,
  'etude-czerny-599-88': 83,
  'etude-czerny-599-89': 83,
  'etude-czerny-599-90': 83,
  'etude-czerny-599-91': 83,
  'etude-czerny-599-92': 83,
  'etude-czerny-599-93': 83,
  'etude-czerny-599-94': 83,
  'etude-czerny-599-95': 83,
  'etude-czerny-599-96': 83,
  'etude-czerny-599-97': 83,
  'etude-czerny-599-98': 83,
  'etude-czerny-599-99': 83,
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
  'etude-beyer-101-43': 80,
  'etude-beyer-101-47': 80,
  'etude-beyer-101-51': 81,
  'etude-beyer-101-54': 81,
  'etude-beyer-101-58': 81,
  'etude-beyer-101-62': 81,
  'etude-beyer-101-69': 80,
  'etude-beyer-101-72': 81,
  'etude-beyer-101-76': 82,
  'etude-beyer-101-81': 82,
  'etude-beyer-101-86': 82,
  'etude-beyer-101-91': 82,
  'etude-beyer-101-96': 83,
  'etude-beyer-101-101': 84,

  // Wave 8 Etude expansion (+69)
  'etude-burg-op100-3': 87,
  'etude-burg-op100-4': 86,
  'etude-burg-op100-5': 87,
  'etude-burg-op100-6': 86,
  'etude-burg-op100-7': 88,
  'etude-burg-op100-8': 87,
  'etude-burg-op100-10': 88,
  'etude-burg-op100-17': 86,
  'etude-bach-inv-1': 97,
  'etude-bach-inv-4': 91,
  'etude-bach-inv-8': 94,
  'etude-bach-inv-13': 93,
  'etude-bach-bwv924a': 86,
  'etude-bach-bwv926': 86,
  'etude-bach-bwv928': 86,

  // Wave 6 Etude expansion (+68)
  'etude-burg-op100-11': 86,
  'etude-burg-op100-12': 88,
  'etude-burg-op100-13': 87,
  'etude-burg-op100-16': 86,
  'etude-burg-op100-18': 87,
  'etude-amb-anh113': 86,
  'etude-amb-anh117a': 85,
  'etude-amb-anh118': 85,
  'etude-amb-anh119': 85,
  'etude-amb-anh120': 86,
  'etude-amb-anh121': 85,
  'etude-bach-bwv994': 84,
  'etude-bach-anh127': 85,
  'etude-bach-anh128': 84,
  'etude-clem-method-1': 83,
  'etude-clem-method-2': 83,
  'etude-czerny-821-12': 80,
  'etude-czerny-821-17': 80,
  'etude-hanon-21': 80,
  'etude-hanon-22': 80,
  'etude-hanon-23': 80,
  'etude-hanon-24': 80,
  'etude-hanon-25': 80,
  'etude-hanon-26': 80,
  'etude-hanon-27': 80,
  'etude-hanon-28': 80,
  'etude-hanon-29': 80,
  'etude-hanon-30': 80,
  'etude-hanon-31': 83,
  'etude-beyer-101-8': 98,
  'etude-beyer-101-9': 80,
  'etude-beyer-101-10': 80,
  'etude-beyer-101-11': 80,
  'etude-beyer-101-12': 81,
  'etude-beyer-101-13': 80,
  'etude-beyer-101-14': 80,
  'etude-beyer-101-15': 80,
  'etude-beyer-101-16': 80,
  'etude-beyer-101-17': 80,
  'etude-beyer-101-18': 80,
  'etude-beyer-101-19': 80,
  'etude-beyer-101-20': 80,
  'etude-beyer-101-21': 80,
  'etude-beyer-101-22': 80,
  'etude-beyer-101-23': 80,
  'etude-beyer-101-24': 80,
  'etude-beyer-101-25': 80,
  'etude-beyer-101-26': 80,
  'etude-beyer-101-27': 80,
  'etude-beyer-101-28': 80,
  'etude-beyer-101-29': 80,
  'etude-beyer-101-30': 80,
  'etude-beyer-101-31': 81,
  'etude-beyer-101-45': 80,
  'etude-beyer-101-49': 80,
  'etude-beyer-101-53': 80,
  'etude-beyer-101-56': 80,
  'etude-beyer-101-57': 80,
  'etude-beyer-101-59': 80,
  'etude-beyer-101-61': 80,
  'etude-beyer-101-63': 80,
  'etude-beyer-101-64': 81,
  'etude-beyer-101-67': 80,
  'etude-beyer-101-71': 80,
  'etude-beyer-101-73': 81,
  'etude-beyer-101-75': 81,
  'etude-beyer-101-77': 81,
  'etude-beyer-101-79': 81,
  'etude-kuhlau-20-1-1': 92,
  'etude-kuhlau-20-1-2': 85,
  'etude-kuhlau-20-1-3': 87,
  'etude-clem-36-6-1': 86,
  'etude-clem-36-6-2': 84,
  'etude-clem-36-5-3': 85,
  'etude-clem-36-4-3': 84,
  'etude-clem-36-3-3': 85,
  'etude-clem-36-2-3': 84,
  'etude-clem-36-5-2': 83,
  'etude-clem-36-4-2': 83,
  'etude-clem-36-3-2': 83,
  'etude-clem-36-2-2': 83,
  'etude-handel-hwv585': 84,
  'etude-hanon-6': 83,
  'etude-hanon-7': 82,
  'etude-hanon-8': 82,
  'etude-hanon-9': 82,
  'etude-hanon-10': 82,
  'etude-hanon-11': 81,
  'etude-hanon-12': 81,
  'etude-hanon-13': 81,
  'etude-hanon-14': 81,
  'etude-hanon-15': 81,
  'etude-hanon-16': 80,
  'etude-hanon-17': 80,
  'etude-hanon-18': 80,
  'etude-hanon-19': 80,
  'etude-hanon-20': 82,
  'etude-czerny-821-6': 80,
  'etude-czerny-821-7': 80,
  'etude-czerny-821-8': 80,
  'etude-czerny-821-9': 81,
  'etude-czerny-821-10': 81,
  'etude-czerny-840-3': 82,
  'etude-czerny-840-4': 82,
  'etude-czerny-840-5': 82,
  'etude-czerny-840-6': 83,
  'etude-czerny-840-7': 83,
  'etude-czerny-840-8': 83,
  'etude-czerny-821-1': 90,
  'etude-czerny-821-2': 84,
  'etude-czerny-821-3': 82,
  'etude-czerny-821-4': 80,
  'etude-czerny-821-5': 79,
  'etude-czerny-840-1': 91,
  'etude-czerny-840-2': 81,
  'etude-beyer-kinderlied': 98,
  'etude-beyer-abendlied': 85,
  'etude-beyer-op101-66': 87,
  'etude-clem-36-1-2': 96,
  'etude-clem-36-1-3': 96,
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
  'cls-br-rhap': 86, // 降 E 大调狂想曲 Op.119 No.4

  // Wave 8 Classical expansion (+34)
  'cls-strauss-blue-danube': 97, // 蓝色多瑙河
  'cls-chpn-minute-waltz': 95, // 小狗圆舞曲
  'cls-chpn-op10-e03': 94, // 离别练习曲
  'cls-strauss-radetzky': 94, // 拉德斯基进行曲
  'cls-bizet-habanera': 94, // 哈巴涅拉
  'cls-saint-saens-swan': 93, // 天鹅
  'cls-bach-jesu-joy': 93, // 耶稣，世人仰望的喜悦
  'cls-bach-goldberg': 92, // 哥德堡变奏曲：咏叹调
  'cls-balakirev-islamei': 89, // 伊斯拉美
  'cls-rav-scarbo': 89, // 斯卡波
  'cls-liz-rhap15': 89, // 拉科齐进行曲
  'cls-liz-rhap12': 88, // 匈牙利狂想曲第十二号
  'cls-liz-et-trans8': 87, // 狩猎
  'cls-beet-hammerklavier-1': 88, // 槌子键琴
  'cls-beet-les-adieux-1': 87, // 告别奏鸣曲
  'cls-chpn-p24': 87,
  'cls-chpn-op25-e2': 86,
  'cls-chpn-op25-e3': 86,
  'cls-chpn-p20': 86,
  'cls-mz-545-3': 85,
  'cls-mz-332-1': 86,
  'cls-mz-311-1': 85,
  'cls-beet-appass-2': 85,
  'cls-beet-opus10-1': 85,
  'cls-schub-d760-1': 86,
  'cls-schub-d935-3': 85,
  'cls-rac-op23-2': 86,
  'cls-rac-op23-3': 84,
  'cls-deb-menu': 84,
  'cls-deb-pass': 84,
  'cls-chpn-op33-2': 83,
  'cls-chpn-p6': 83,
  'cls-grieg-kobold': 83,
  'cls-alb-esp1': 82,

  // Wave 6 Classical expansion (+45)
  'cls-mendel-wedding-march': 96, // 婚礼进行曲
  'cls-wagner-bridal-chorus': 94, // 婚礼合唱
  'cls-mendel-spring-song': 93, // 春之歌 Op.62 No.6
  'cls-schub-trout': 92, // 鳟鱼
  'cls-offenbach-barcarolle': 91, // 船歌（霍夫曼的故事）
  'cls-alb-se5': 91, // 阿斯图里亚斯
  'cls-chpn-op35-1': 88,
  'cls-chpn-op35-2': 87,
  'cls-chpn-op35-4': 87,
  'cls-liz-et1': 88,
  'cls-liz-et2': 89,
  'cls-liz-et4': 88,
  'cls-liz-et5': 89,
  'cls-liz-et6': 90,
  'cls-liz-rhap10': 87,
  'cls-br-im2': 88,
  'cls-br-117-2': 87,
  'cls-rac-op23-7': 86,
  'cls-rac-op32-13': 87,
  'cls-schub-d960-1': 89,
  'cls-schub-d935-2': 88,
  'cls-beet-les-adieux-3': 86,
  'cls-beet-opus10-3': 85,
  'cls-beet-opus90-1': 85,
  'cls-beet-opus22-1': 84,
  'cls-mz-330-3': 85,
  'cls-mz-333-1': 86,
  'cls-mz-570-1': 84,
  'cls-haydn-33-1': 84,
  'cls-haydn-35-1': 84,
  'cls-chpn-p1': 85,
  'cls-chpn-p3': 84,
  'cls-chpn-p16': 86,
  'cls-chpn-p22': 84,
  'cls-chpn-op25-e4': 85,
  'cls-chpn-op7-1': 85,
  'cls-alb-se1': 86,
  'cls-alb-se3': 84,
  'cls-scn15-4': 83,
  'cls-scn15-12': 83,
  'cls-scn68-12': 84,
  'cls-debussy-cc-3': 85,
  'cls-mendel-op19-3': 85,
  'cls-mendel-op62-4': 84,
  'cls-rav-miroirs-1': 87,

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

  // Wave 8 OST / Modern Piano expansion (+51)
  'ost-croatian-rhapsody': 99,
  'ost-my-heart-will-go-on': 98,
  'ost-hes-a-pirate': 97,
  'ost-lyphard-melodie': 96, // 星空
  'ost-wind-dwelling-street': 96, // 风居住的街道
  'ost-secret-garden': 95,
  'ost-senbonzakura': 95,
  'ost-lemon': 95,
  'ost-uchiage-hanabi': 94,
  'ost-city-of-stars': 94,
  'ost-lalaland-mia-sebastian': 96,
  'ost-lalaland-someone-in-the-crowd': 93,
  'ost-lalaland-another-day-of-sun': 92,
  'ost-screwbot-factory-world-scales': 93,
  'ost-moon-river': 94,
  'ost-cinema-paradiso': 93,
  'ost-schindlers-list': 93,
  'ost-blue-bird': 93,
  'ost-cruel-angel': 93,
  'ost-conan-theme': 93,
  'ost-gurenge': 92,
  'ost-until-worlds-end': 92,
  'ost-secret-base': 92,
  'ost-torinouta': 92,
  'ost-across-time': 92,
  'ost-exodus': 92,
  'ost-the-dawn': 92,
  'ost-nausicaa': 91,
  'ost-mononoke': 91,
  'ost-wind-rises': 91,
  'ost-promise-of-the-world': 91,
  'ost-forbidden-colours': 91,
  'ost-annies-wonderland': 90,
  'ost-first-snowflakes': 90,
  'ost-romeo-juliet-clayderman': 90,
  'ost-dango-daikazoku': 90,
  'ost-shionari': 89,
  'ost-kikujiro-mother': 89,
  'ost-ponyo-sunflower': 88,
  'ost-opus': 88,
  'ost-andata': 87,
  'ost-solitude': 87,
  'ost-ping-pong-love': 87,
  'ost-motn-1': 90,
  'ost-motn-3': 87,
  'ost-motn-7': 86,
  'ost-motn-8': 86,
  'ost-motn-9': 86,
  'ost-motn-10': 85,
  'ost-motn-11': 85,
  'ost-motn-12': 85,
  'ost-motn-13': 86,
  'ost-motn-14': 85,
  'ost-motn-15': 85,
  'ost-motn-31': 86,

  // Wave 6 OST / Film / TV / Game expansion (+48)
  'ost-film-let-it-go': 98, // 随它吧
  'ost-film-hedwigs-theme': 97, // 海德薇变奏曲
  'ost-tv-liangliang': 96, // 凉凉
  'ost-tv-qiannian-deng-yihui': 96, // 千年等一回
  'ost-tv-yungong-xunyin': 96, // 云宫迅音
  'ost-tv-tiexue-danxin': 95, // 铁血丹心
  'ost-game-super-mario': 96, // 超级马里奥主题曲
  'ost-game-megalovania': 96, // Megalovania
  'ost-game-pvz-grasswalk': 95, // 植物大战僵尸
  'ost-game-tetris': 95, // 俄罗斯方块
  'ost-game-zelda-theme': 95, // 塞尔达传说
  'ost-game-to-zanarkand': 94, // 扎纳尔坎德
  'ost-game-bad-apple': 94, // Bad Apple!!
  'ost-film-married-life': 95, // 飞屋环游记
  'ost-film-forrest-gump': 94, // 阿甘正传
  'ost-film-remember-me': 94, // 请记住我
  'ost-film-godfather-waltz': 94, // 教父圆舞曲
  'ost-film-jurassic-park': 93, // 侏罗纪公园
  'ost-film-meili-shenhua': 94, // 美丽的神话
  'ost-film-lu-xiaoyu': 94, // 路小雨
  'ost-anime-zenzenzense': 94, // 前前前世
  'ost-anime-nandemonaiya': 94, // 没什么大不了
  'ost-anime-yumetourou': 92, // 梦灯笼
  'ost-tv-wuji': 94, // 无羁 / 忘羡
  'ost-tv-liuyue': 94, // 六月的雨
  'ost-tv-yizhi-anjing': 94, // 一直很安静
  'ost-tv-sancun-tiantang': 93, // 三寸天堂
  'ost-tv-yudie': 93, // 雨蝶
  'ost-tv-qingfeideyi': 93, // 情非得已
  'ost-tv-qiannv-youhun': 93, // 倩女幽魂
  'ost-tv-ganwen-lu': 93, // 敢问路在何方
  'ost-tv-hongyanjie': 92, // 红颜劫
  'ost-tv-fenghuang-yufei': 91, // 凤凰于飞
  'ost-tv-xiaoyaotan': 92, // 逍遥叹
  'ost-film-bellas-lullaby': 93, // 贝拉的摇篮曲
  'ost-film-concerning-hobbits': 92, // 霍比特人的故乡
  'ost-film-httyd-test-drive': 92, // 试飞（驯龙高手）
  'ost-film-godfather-speak': 92, // 温柔的倾诉
  'ost-film-now-we-are-free': 91,
  'ost-film-got-light-seven': 91,
  'ost-film-lotr-may-it-be': 90,
  'ost-film-davy-jones': 90,
  'ost-game-zelda-lost-woods': 92,
  'ost-game-minecraft': 93,
  'ost-game-dearly-beloved': 91,
  'ost-game-dire-dire-docks': 90,
  'ost-game-chrono-far-away': 90,
  'ost-game-castle-sky-bg': 89,

  // Vivaldi and Tchaikovsky · The Seasons
  'cls-vivaldi-spring': 97, // 维瓦尔第《四季》：春（第一乐章）
  'cls-vivaldi-summer': 96, // 维瓦尔第《四季》：夏（第三乐章 急板）
  'cls-vivaldi-autumn': 87, // 维瓦尔第《四季》：秋（第一乐章）
  'cls-vivaldi-winter': 94, // 维瓦尔第《四季》：冬（第二乐章 广板）
  'cls-ty-january': 85, // 一月：炉边
  'cls-ty-february': 82, // 二月：狂欢节
  'cls-ty-march': 84, // 三月：云雀之歌
  'cls-ty-may': 86, // 五月：白夜
  'cls-ty-july': 79, // 七月：刈麦人之歌
  'cls-ty-august': 81, // 八月：收获
  'cls-ty-september': 82, // 九月：狩猎
  'cls-ty-december': 88, // 十二月：圣诞节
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
  梦中的婚礼理查德克莱德曼版: 99,
  梦中的婚礼: 99,
  梦中的婚礼乔治戴维森版: 98,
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
  const display = cjkMatch && cjkMatch[1] ? cjkMatch[1].trim() : trimmed;
  if (display.includes('/')) {
    const primary = display.split('/')[0].trim();
    if (primary) return primary;
  }
  return display;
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
