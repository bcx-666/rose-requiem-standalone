(function (root, factory) {
  'use strict';
  const common = typeof module === 'object' && module.exports;
  const api = factory();
  if (common) module.exports = api;
  if (root) root.RoseObservatoryData = api;
})(globalThis.window ?? null, function () {
  'use strict';

  const ASSET_ROOT = 'assets/observatory';

  const SCENES = Object.freeze({
    stageBg: `${ASSET_ROOT}/obs_stage_bg.webp`,
    scrollBg: `${ASSET_ROOT}/obs_scroll_bg.webp`,
    posterBg: `${ASSET_ROOT}/obs_poster_bg.webp`,
    armillaryLeft: `${ASSET_ROOT}/prop_obs_armillary_left.webp`,
    telescopeRight: `${ASSET_ROOT}/prop_obs_telescope_right.webp`
  });

  const WHEEL_LAYERS = Object.freeze({
    outerBezel: `${ASSET_ROOT}/wheel/wheel_outer_bezel.webp`,
    innerDial: `${ASSET_ROOT}/wheel/wheel_inner_dial.webp`,
    cardinalCompass: `${ASSET_ROOT}/wheel/wheel_cardinal_compass.webp`,
    alidadePointer: `${ASSET_ROOT}/wheel/wheel_alidade_pointer.webp`,
    centerRoseHub: `${ASSET_ROOT}/wheel/wheel_center_rose_hub.webp`
  });

  const UI_ASSETS = Object.freeze({
    panel9Slice: `${ASSET_ROOT}/ui/obs_panel_9slice.webp`,
    tileFrame: `${ASSET_ROOT}/ui/obs_tile_frame.webp`,
    archiveCardFrame: `${ASSET_ROOT}/ui/obs_archive_card_frame.webp`,
    modeCrest: `${ASSET_ROOT}/ui/obs_mode_crest.webp`,
    modeCrestActive: `${ASSET_ROOT}/ui/obs_mode_crest_active.webp`,
    badgePlaque: `${ASSET_ROOT}/ui/obs_badge_plaque.webp`,
    inputFrame: `${ASSET_ROOT}/ui/obs_input_frame.webp`,
    epigramFrame: `${ASSET_ROOT}/ui/obs_epigram_frame.webp`,
    whisperScroll: `${ASSET_ROOT}/ui/obs_whisper_scroll.webp`,
    buttonPlate: `${ASSET_ROOT}/ui/obs_button_plate.webp`,
    buttonPlateHover: `${ASSET_ROOT}/ui/obs_button_plate_hover.webp`,
    slotMedallion: `${ASSET_ROOT}/ui/obs_slot_medallion.webp`,
    dividerOrnament: `${ASSET_ROOT}/ui/obs_divider_ornament.webp`,
    cornerFiligree: `${ASSET_ROOT}/ui/obs_corner_filigree.webp`,
    waxSealBtn: `${ASSET_ROOT}/ui/obs_wax_seal_btn.webp`,
    ritualCardFrame: `${ASSET_ROOT}/ui/obs_ritual_card_frame.webp`,
    tableHeaderBar: `${ASSET_ROOT}/ui/obs_table_header_bar.webp`,
    retrogradeBadge: `${ASSET_ROOT}/ui/obs_retrograde_badge.webp`,
    chromeBtn: `${ASSET_ROOT}/ui/obs_chrome_btn.webp`,
    chromeBtnHover: `${ASSET_ROOT}/ui/obs_chrome_btn_hover.webp`,
    scrubberFrame: `${ASSET_ROOT}/ui/obs_scrubber_frame.webp`,
    scrubberBtn: `${ASSET_ROOT}/ui/obs_scrubber_btn.webp`,
    scrubberBtnActive: `${ASSET_ROOT}/ui/obs_scrubber_btn_active.webp`,
    panelTab: `${ASSET_ROOT}/ui/obs_panel_tab.webp`,
    panelTabActive: `${ASSET_ROOT}/ui/obs_panel_tab_active.webp`,
    secondaryBtn: `${ASSET_ROOT}/ui/obs_secondary_btn.webp`,
    secondaryBtnHover: `${ASSET_ROOT}/ui/obs_secondary_btn_hover.webp`,
    calloutBar: `${ASSET_ROOT}/ui/obs_callout_bar.webp`,
    sealPlaqueBtn: `${ASSET_ROOT}/ui/obs_seal_plaque_btn.webp`,
    sealPlaqueBtnHover: `${ASSET_ROOT}/ui/obs_seal_plaque_btn_hover.webp`,
    dialogFrame9Slice: `${ASSET_ROOT}/ui/obs_dialog_frame_9slice.webp`,
    memoryCapsuleFrame: `${ASSET_ROOT}/ui/obs_memory_capsule_frame.webp`,
    candleCardRose: `${ASSET_ROOT}/ui/obs_candle_card_rose.webp`,
    candleCardThorn: `${ASSET_ROOT}/ui/obs_candle_card_thorn.webp`,
    chipFrame: `${ASSET_ROOT}/ui/obs_chip_frame.webp`,
    rowFrame: `${ASSET_ROOT}/ui/obs_row_frame.webp`,
    birthDrawerFrame: `${ASSET_ROOT}/ui/obs_birth_drawer_frame.webp`
  });

  const MOON_PHASES = Object.freeze([
    {
      id: 'new',
      index: 0,
      minAngle: 337.5,
      maxAngle: 22.5,
      zhName: '新月 · 晦朔',
      enName: 'New Moon',
      asset: `${ASSET_ROOT}/moons/moon_01_new.webp`,
      ritualTitle: '暗夜立愿仪',
      classicWhisper: '月轮隐入天幕深处，恰适合把未成形的心意轻轻埋进黑土。',
      darkWhisper: '光影归零之时，所有借口一同熄灭；只留最核心的那一件意图。',
      ritualPrompts: ['写下一桩打算开启的长程契约', '熄灭多余枝节，留一盏主灯'],
      trackIndex: 0
    },
    {
      id: 'waxing_crescent',
      index: 1,
      minAngle: 22.5,
      maxAngle: 67.5,
      zhName: '峨眉月 · 生芽',
      enName: 'Waxing Crescent',
      asset: `${ASSET_ROOT}/moons/moon_02_waxing_crescent.webp`,
      ritualTitle: '细刃初生仪',
      classicWhisper: '一钩银眉贴在西窗外，新苗最怕喧哗，宜顺着微光试探第一步。',
      darkWhisper: '微光虽薄却最锋利；趁阻力尚未合拢，先把轮廓划出来。',
      ritualPrompts: ['验证一项小规模尝试', '替尚未成熟的想法留出护栏'],
      trackIndex: 1
    },
    {
      id: 'first_quarter',
      index: 2,
      minAngle: 67.5,
      maxAngle: 112.5,
      zhName: '上弦月 · 决断',
      enName: 'First Quarter',
      asset: `${ASSET_ROOT}/moons/moon_03_first_quarter.webp`,
      ritualTitle: '半弦折冲仪',
      classicWhisper: '明暗平分天幕，旧习惯与新去向正在彼此叩问，不必畏惧这一点摩擦。',
      darkWhisper: '一半光亮一半暗影——别再左右逢源，今夜必须选一边用力。',
      ritualPrompts: ['清点当前卡壳的真实阻力', '砍掉拖慢节奏的旧承诺'],
      trackIndex: 2
    },
    {
      id: 'waxing_gibbous',
      index: 3,
      minAngle: 112.5,
      maxAngle: 157.5,
      zhName: '盈凸月 · 蓄势',
      enName: 'Waxing Gibbous',
      asset: `${ASSET_ROOT}/moons/moon_04_waxing_gibbous.webp`,
      ritualTitle: '银盏微调仪',
      classicWhisper: '月色将满未满，把桌上的细节再擦亮一分，只差临门那道火候。',
      darkWhisper: '离潮峰只剩一步之遥，最后排查一轮漏洞，不要把隐患带进满月。',
      ritualPrompts: ['补齐收尾前遗漏的细部', '整理手头尚未核实的凭据'],
      trackIndex: 3
    },
    {
      id: 'full',
      index: 4,
      minAngle: 157.5,
      maxAngle: 202.5,
      zhName: '满月 · 望舒',
      enName: 'Full Moon',
      asset: `${ASSET_ROOT}/moons/moon_05_full.webp`,
      ritualTitle: '银潮满盈仪',
      classicWhisper: '银辉把庄园每一处檐角都照透了；那些藏在暗处的回响，今夜都会浮出水面。',
      darkWhisper: '一切虚饰在正圆的强光下无所遁形。迎着高潮兑现结果，或当场认账。',
      ritualPrompts: ['清点近期努力显露出的实果', '在强光下直视自己一直回避的一句真话'],
      trackIndex: 3
    },
    {
      id: 'waning_gibbous',
      index: 5,
      minAngle: 202.5,
      maxAngle: 247.5,
      zhName: '亏凸月 · 回甘',
      enName: 'Waning Gibbous',
      asset: `${ASSET_ROOT}/moons/moon_06_waning_gibbous.webp`,
      ritualTitle: '分盏赠余仪',
      classicWhisper: '潮水既退，把满溢的心绪收拢成几句平实的分享，赠予同样在等雨停的人。',
      darkWhisper: '峰顶已过，把刚才打出的战果封存归档，别在退潮时恋战。',
      ritualPrompts: ['整理复盘笔记并写入书卷', '向值得信任的同路人递出真实反馈'],
      trackIndex: 2
    },
    {
      id: 'last_quarter',
      index: 6,
      minAngle: 247.5,
      maxAngle: 292.5,
      zhName: '下弦月 · 断舍',
      enName: 'Last Quarter',
      asset: `${ASSET_ROOT}/moons/moon_07_last_quarter.webp`,
      ritualTitle: '剪枝落锁仪',
      classicWhisper: '半面月色转身朝向夜深处，是时候替那些已尽其用的执念轻轻合上书页。',
      darkWhisper: '清算账目的时候到了：不再产生回报的关系与耗神事，今晚一并剪断。',
      ritualPrompts: ['放手一件已经完成使命的旧事', '收回分散在外的不必要关注'],
      trackIndex: 1
    },
    {
      id: 'waning_crescent',
      index: 7,
      minAngle: 292.5,
      maxAngle: 337.5,
      zhName: '残月 · 静蛰',
      enName: 'Waning Crescent',
      asset: `${ASSET_ROOT}/moons/moon_08_waning_crescent.webp`,
      ritualTitle: '灰烬安眠仪',
      classicWhisper: '月轮将尽，只留一丝余温伴着钟摆；别急着追赶天亮，先让自己在雾里歇息。',
      darkWhisper: '彻底静默的窗口期，保留体力、拒绝无效社交，等下一轮新月再落子。',
      ritualPrompts: ['开启一段无打扰的晚安聆听', '把未决的疑问留给梦境沉淀'],
      trackIndex: 0
    }
  ]);

  const PLANETS = Object.freeze([
    {
      id: 'sun', body: 'Sun', zhName: '太阳', enName: 'Sun', glyph: '☉', classical: true,
      asset: `${ASSET_ROOT}/planets/planet_sun.webp`, domain: '意志与核心光芒',
      classicNote: '照见你立身的主轴与无可替代的生命热忱。',
      darkNote: '剥去外围装饰后，你真正肯拿性命去担保的核心立场。'
    },
    {
      id: 'moon', body: 'Moon', zhName: '月亮', enName: 'Moon', glyph: '☽', classical: true,
      asset: `${ASSET_ROOT}/planets/planet_moon.webp`, domain: '情绪潮汐与潜意识记忆',
      classicNote: '安放日常习惯、安全感与夜深人静时最先泛起的心事。',
      darkNote: '不受理智管辖的应激本能，以及你最舍不得交出的软肋。'
    },
    {
      id: 'mercury', body: 'Mercury', zhName: '水星', enName: 'Mercury', glyph: '☿', classical: true,
      asset: `${ASSET_ROOT}/planets/planet_mercury.webp`, domain: '言辞、信札与思维枢纽',
      classicNote: '掌管笔端流转、字句分寸以及日常往来的默契。',
      darkNote: '拆穿逻辑破绽的利刃；逆行时则把未说透的误会翻回桌面。'
    },
    {
      id: 'venus', body: 'Venus', zhName: '金星', enName: 'Venus', glyph: '♀', classical: true,
      asset: `${ASSET_ROOT}/planets/planet_venus.webp`, domain: '爱欲、审美与亲密契约',
      classicNote: '决定你为何心动、如何取悦自己，又如何守护珍爱之物。',
      darkNote: '权衡代价与价值的秤；揭开玫瑰香气背后真正的占有欲。'
    },
    {
      id: 'mars', body: 'Mars', zhName: '火星', enName: 'Mars', glyph: '♂', classical: true,
      asset: `${ASSET_ROOT}/planets/planet_mars.webp`, domain: '锋芒、行动力与边界防卫',
      classicNote: '赋予你破局的勇气、温度与不被轻易越界的骨气。',
      darkNote: '冲突与切开僵局的刀；压抑太久就会转身灼伤自己。'
    },
    {
      id: 'jupiter', body: 'Jupiter', zhName: '木星', enName: 'Jupiter', glyph: '♃', classical: true,
      asset: `${ASSET_ROOT}/planets/planet_jupiter.webp`, domain: '愿景、厚馈与远行尺度',
      classicNote: '在逼仄处为你推开一扇天窗，带来信任与长远的机缘。',
      darkNote: '扩张与放大的透镜——连你的骄傲和盲区也会一并放大。'
    },
    {
      id: 'saturn', body: 'Saturn', zhName: '土星', enName: 'Saturn', glyph: '♄', classical: true,
      asset: `${ASSET_ROOT}/planets/planet_saturn.webp`, domain: '时间、秩序与时间代价',
      classicNote: '严厉却守信的工匠，用年岁替你打磨真正留得下的骨架。',
      darkNote: '冰冷的现实账本；所有偷过的懒和拖延，最终都会在这里连本带利结算。'
    },
    {
      id: 'uranus', body: 'Uranus', zhName: '天王星', enName: 'Uranus', glyph: '♅', classical: false,
      asset: `${ASSET_ROOT}/planets/planet_uranus.webp`, domain: '突变、觉醒与破笼闪电',
      classicNote: '一阵突如其来的夜风，吹散陈旧规矩，召来意料之外的转向。',
      darkNote: '掀翻牌桌的电击；越想死守不变的格局，越容易被它一夜改写。'
    },
    {
      id: 'neptune', body: 'Neptune', zhName: '海王星', enName: 'Neptune', glyph: '♆', classical: false,
      asset: `${ASSET_ROOT}/planets/planet_neptune.webp`, domain: '迷雾、梦境与艺术融解',
      classicNote: '为坚硬的尘世披上一层温柔纱雾，滋养灵感与超越性的共情。',
      darkNote: '最甜美的幻觉与自欺；若不核对边界，很容易在滤镜里溺水。'
    },
    {
      id: 'pluto', body: 'Pluto', zhName: '冥王星', enName: 'Pluto', glyph: '♇', classical: false,
      asset: `${ASSET_ROOT}/planets/planet_pluto.webp`, domain: '深渊、蜕变与执念再生',
      classicNote: '带走已经腐朽的外壳，好让真正的火种从灰烬里重燃。',
      darkNote: '权力的地下室与彻底的不可逆——要么亲自焚毁旧我，要么被旧物反噬。'
    }
  ]);

  const ZODIAC_SIGNS = Object.freeze([
    {
      id: 'aries', index: 0, zhName: '白羊座', enName: 'Aries', glyph: '♈',
      element: 'fire', elementZh: '火象', modality: 'cardinal', modalityZh: '开创', ruler: 'mars',
      asset: `${ASSET_ROOT}/zodiac/zodiac_01_aries.webp`,
      classicTone: '赤诚如初春篝火，抢在犹豫之前先点燃第一程。',
      darkTone: '直刺要害的锋芒，容不得拖泥带水。'
    },
    {
      id: 'taurus', index: 1, zhName: '金牛座', enName: 'Taurus', glyph: '♉',
      element: 'earth', elementZh: '土象', modality: 'fixed', modalityZh: '固定', ruler: 'venus',
      asset: `${ASSET_ROOT}/zodiac/zodiac_02_taurus.webp`,
      classicTone: '信奉触手可及的温厚质感，一砖一瓦皆须经得起时间。',
      darkTone: '极度的固守与占重，凡认定的领地寸步不让。'
    },
    {
      id: 'gemini', index: 2, zhName: '双子座', enName: 'Gemini', glyph: '♊',
      element: 'air', elementZh: '风象', modality: 'mutable', modalityZh: '变动', ruler: 'mercury',
      asset: `${ASSET_ROOT}/zodiac/zodiac_03_gemini.webp`,
      classicTone: '机敏轻灵如穿堂风，在千丝万缕的讯息里穿梭比照。',
      darkTone: '把一切拆成双面镜像，用游移与机智躲避沉重定论。'
    },
    {
      id: 'cancer', index: 3, zhName: '巨蟹座', enName: 'Cancer', glyph: '♋',
      element: 'water', elementZh: '水象', modality: 'cardinal', modalityZh: '开创', ruler: 'moon',
      asset: `${ASSET_ROOT}/zodiac/zodiac_04_cancer.webp`,
      classicTone: '以月光与屋檐护住心头所珍重的人事，柔中自有韧性。',
      darkTone: '把所有旧账收进坚硬甲壳底下，记仇与深情同样长久。'
    },
    {
      id: 'leo', index: 4, zhName: '狮子座', enName: 'Leo', glyph: '♌',
      element: 'fire', elementZh: '火象', modality: 'fixed', modalityZh: '固定', ruler: 'sun',
      asset: `${ASSET_ROOT}/zodiac/zodiac_05_leo.webp`,
      classicTone: '赤金烛台般坦荡炽热，既照亮自己，也慷慨荫庇他人。',
      darkTone: '骄傲不允许草率退场，宁可高烧燃烧也不甘沦为背景。'
    },
    {
      id: 'virgo', index: 5, zhName: '处女座', enName: 'Virgo', glyph: '♍',
      element: 'earth', elementZh: '土象', modality: 'mutable', modalityZh: '变动', ruler: 'mercury',
      asset: `${ASSET_ROOT}/zodiac/zodiac_06_virgo.webp`,
      classicTone: '于细微处见真章，以冷静修剪将杂乱归整出秩序之美。',
      darkTone: '苛刻的显微镜，任何一毫虚妄与粗糙都休想蒙混过关。'
    },
    {
      id: 'libra', index: 6, zhName: '天秤座', enName: 'Libra', glyph: '♎',
      element: 'air', elementZh: '风象', modality: 'cardinal', modalityZh: '开创', ruler: 'venus',
      asset: `${ASSET_ROOT}/zodiac/zodiac_07_libra.webp`,
      classicTone: '在对称与克制里寻找和解之道，令对峙双方各自保有体面。',
      darkTone: '看似端平的黄铜天平，实则最怕在必须得罪人时表态。'
    },
    {
      id: 'scorpio', index: 7, zhName: '天蝎座', enName: 'Scorpio', glyph: '♏',
      element: 'water', elementZh: '水象', modality: 'fixed', modalityZh: '固定', ruler: 'pluto',
      asset: `${ASSET_ROOT}/zodiac/zodiac_08_scorpio.webp`,
      classicTone: '潜入深水底下辨认真正不变的誓言，从不满足于表面寒暄。',
      darkTone: '剥皮见骨的洞察与极端执念，要么全盘交付，要么彻底清零。'
    },
    {
      id: 'sagittarius', index: 8, zhName: '射手座', enName: 'Sagittarius', glyph: '♐',
      element: 'fire', elementZh: '火象', modality: 'mutable', modalityZh: '变动', ruler: 'jupiter',
      asset: `${ASSET_ROOT}/zodiac/zodiac_09_sagittarius.webp`,
      classicTone: '目光越过庄园高墙望向地平线，替沉闷日常留出远方坐标。',
      darkTone: '对束缚天生过敏，一旦觉得困在原地便随时准备抽身。'
    },
    {
      id: 'capricorn', index: 9, zhName: '摩羯座', enName: 'Capricorn', glyph: '♑',
      element: 'earth', elementZh: '土象', modality: 'cardinal', modalityZh: '开创', ruler: 'saturn',
      asset: `${ASSET_ROOT}/zodiac/zodiac_10_capricorn.webp`,
      classicTone: '如冬季石阶般沉稳耐寒，每一分收成皆靠时间亲手夯实。',
      darkTone: '冷峻的实用主义，把柔软藏进铠甲里换取长久筹码。'
    },
    {
      id: 'aquarius', index: 10, zhName: '水瓶座', enName: 'Aquarius', glyph: '♒',
      element: 'air', elementZh: '风象', modality: 'fixed', modalityZh: '固定', ruler: 'uranus',
      asset: `${ASSET_ROOT}/zodiac/zodiac_11_aquarius.webp`,
      classicTone: '抽离半步俯瞰人群与惯例，替明日留存清醒独立的火种。',
      darkTone: '疏离而反叛的旁观者，绝不为讨好群情而交出判断权。'
    },
    {
      id: 'pisces', index: 11, zhName: '双鱼座', enName: 'Pisces', glyph: '♓',
      element: 'water', elementZh: '水象', modality: 'mutable', modalityZh: '变动', ruler: 'neptune',
      asset: `${ASSET_ROOT}/zodiac/zodiac_12_pisces.webp`,
      classicTone: '如夜潮吞没边界，把零碎的疼痛与慈悲温柔化作诗意。',
      darkTone: '最擅长在迷雾里逃避硬碰硬的决断，务必当心自我感动。'
    }
  ]);

  const ASPECTS = Object.freeze([
    {
      id: 'conjunction', angle: 0, orb: 8, glyph: '☌', zhName: '合相', enName: 'Conjunction',
      nature: 'fusion', color: '#f2ce94', dash: '',
      classicMean: '两股星力重叠汇聚，彼此放大声势与分量。',
      darkMean: '躲不开的正面捆绑，好坏力量被拧成同一根绳索。'
    },
    {
      id: 'sextile', angle: 60, orb: 5, glyph: '⚹', zhName: '六合', enName: 'Sextile',
      nature: 'harmonic', color: '#7db8a6', dash: '4 4',
      classicMean: '轻轻递出一把钥匙，只要主动伸手便能顺势借力。',
      darkMean: '并非白送的捷径，不行动就会错过的微小窗口。'
    },
    {
      id: 'square', angle: 90, orb: 7, glyph: '□', zhName: '刑相', enName: 'Square',
      nature: 'tense', color: '#d4586f', dash: '',
      classicMean: '直角折冲带来推力，迫使沉睡的局面真正动起来。',
      darkMean: '无法调和的内耗与撞墙，不打破旧习惯就会持续磨损。'
    },
    {
      id: 'trine', angle: 120, orb: 7, glyph: '△', zhName: '拱相', enName: 'Trine',
      nature: 'harmonic', color: '#78b4cf', dash: '',
      classicMean: '水到渠成的默契流动，省力却依然舒展自如。',
      darkMean: '太过顺手而易生懈怠，别把天赋当成停步的理由。'
    },
    {
      id: 'opposition', angle: 180, orb: 8, glyph: '☍', zhName: '冲相', enName: 'Opposition',
      nature: 'tense', color: '#e07a60', dash: '7 4',
      classicMean: '隔着长桌彼此映照的镜子，借外部张力看清自身盲区。',
      darkMean: '非此即彼的拉扯战，回避另一端只会让矛盾在他人身上爆发。'
    }
  ]);

  const HOUSES = Object.freeze([
    { number: 1, numeral: 'I', zhName: '第一宫 · 命宫', domain: '自我表象与入场姿态' },
    { number: 2, numeral: 'II', zhName: '第二宫 · 财帛宫', domain: '资粮、器物与自我定价' },
    { number: 3, numeral: 'III', zhName: '第三宫 · 兄弟宫', domain: '言语、短途往来与手札' },
    { number: 4, numeral: 'IV', zhName: '第四宫 · 田宅宫', domain: '根基、家宅与深夜归处' },
    { number: 5, numeral: 'V', zhName: '第五宫 · 子女宫', domain: '创造、欢愉与倾心热爱' },
    { number: 6, numeral: 'VI', zhName: '第六宫 · 奴仆宫', domain: '日课、劳作与身心秩序' },
    { number: 7, numeral: 'VII', zhName: '第七宫 · 夫妻宫', domain: '盟约、伴侣与对镜之人' },
    { number: 8, numeral: 'VIII', zhName: '第八宫 · 疾厄宫', domain: '深契、共担与暗处蜕变' },
    { number: 9, numeral: 'IX', zhName: '第九宫 · 迁移宫', domain: '远游、信念与高阁求索' },
    { number: 10, numeral: 'X', zhName: '第十宫 · 官禄宫', domain: '声名、志业与天顶立足处' },
    { number: 11, numeral: 'XI', zhName: '第十一宫 · 福德宫', domain: '同道、沙龙与长远愿景' },
    { number: 12, numeral: 'XII', zhName: '第十二宫 · 玄秘宫', domain: '隐退、梦境与未言宿缘' }
  ]);

  const MODES = Object.freeze([
    { id: 'transit', zhName: '今夜天象', enName: 'Transit Sky', desc: '观照当下或任意时刻的实算行运与八阶月相' },
    { id: 'natal', zhName: '本命星盘', enName: 'Natal Chart', desc: '依生辰经纬定立整宫命盘，锚定长期星象底色' },
    { id: 'biwheel', zhName: '流日合盘', enName: 'Bi-Wheel', desc: '内环本命与外环流日叠合，检视天象对命盘的触发' }
  ]);

  const CITIES = Object.freeze([
    { id: 'beijing', name: '北京', region: '中国', lat: 39.9042, lon: 116.4074, tzOffset: 8, tz: 'Asia/Shanghai' },
    { id: 'shanghai', name: '上海', region: '中国', lat: 31.2304, lon: 121.4737, tzOffset: 8, tz: 'Asia/Shanghai' },
    { id: 'guangzhou', name: '广州', region: '中国', lat: 23.1291, lon: 113.2644, tzOffset: 8, tz: 'Asia/Shanghai' },
    { id: 'shenzhen', name: '深圳', region: '中国', lat: 22.5431, lon: 114.0579, tzOffset: 8, tz: 'Asia/Shanghai' },
    { id: 'chengdu', name: '成都', region: '中国', lat: 30.5728, lon: 104.0668, tzOffset: 8, tz: 'Asia/Shanghai' },
    { id: 'chongqing', name: '重庆', region: '中国', lat: 29.563, lon: 106.5516, tzOffset: 8, tz: 'Asia/Shanghai' },
    { id: 'hangzhou', name: '杭州', region: '中国', lat: 30.2741, lon: 120.1551, tzOffset: 8, tz: 'Asia/Shanghai' },
    { id: 'nanjing', name: '南京', region: '中国', lat: 32.0603, lon: 118.7969, tzOffset: 8, tz: 'Asia/Shanghai' },
    { id: 'wuhan', name: '武汉', region: '中国', lat: 30.5928, lon: 114.3055, tzOffset: 8, tz: 'Asia/Shanghai' },
    { id: 'xian', name: '西安', region: '中国', lat: 34.3416, lon: 108.9398, tzOffset: 8, tz: 'Asia/Shanghai' },
    { id: 'suzhou', name: '苏州', region: '中国', lat: 31.2989, lon: 120.5853, tzOffset: 8, tz: 'Asia/Shanghai' },
    { id: 'tianjin', name: '天津', region: '中国', lat: 39.3434, lon: 117.3616, tzOffset: 8, tz: 'Asia/Shanghai' },
    { id: 'changsha', name: '长沙', region: '中国', lat: 28.2282, lon: 112.9388, tzOffset: 8, tz: 'Asia/Shanghai' },
    { id: 'zhengzhou', name: '郑州', region: '中国', lat: 34.7466, lon: 113.6253, tzOffset: 8, tz: 'Asia/Shanghai' },
    { id: 'jinan', name: '济南', region: '中国', lat: 36.6512, lon: 117.1201, tzOffset: 8, tz: 'Asia/Shanghai' },
    { id: 'qingdao', name: '青岛', region: '中国', lat: 36.0671, lon: 120.3826, tzOffset: 8, tz: 'Asia/Shanghai' },
    { id: 'shenyang', name: '沈阳', region: '中国', lat: 41.8057, lon: 123.4315, tzOffset: 8, tz: 'Asia/Shanghai' },
    { id: 'harbin', name: '哈尔滨', region: '中国', lat: 45.8038, lon: 126.535, tzOffset: 8, tz: 'Asia/Shanghai' },
    { id: 'changchun', name: '长春', region: '中国', lat: 43.8171, lon: 125.3235, tzOffset: 8, tz: 'Asia/Shanghai' },
    { id: 'dalian', name: '大连', region: '中国', lat: 38.914, lon: 121.6147, tzOffset: 8, tz: 'Asia/Shanghai' },
    { id: 'xiamen', name: '厦门', region: '中国', lat: 24.4798, lon: 118.0894, tzOffset: 8, tz: 'Asia/Shanghai' },
    { id: 'fuzhou', name: '福州', region: '中国', lat: 26.0745, lon: 119.2965, tzOffset: 8, tz: 'Asia/Shanghai' },
    { id: 'kunming', name: '昆明', region: '中国', lat: 25.0406, lon: 102.7123, tzOffset: 8, tz: 'Asia/Shanghai' },
    { id: 'hefei', name: '合肥', region: '中国', lat: 31.8206, lon: 117.2272, tzOffset: 8, tz: 'Asia/Shanghai' },
    { id: 'nanchang', name: '南昌', region: '中国', lat: 28.682, lon: 115.8579, tzOffset: 8, tz: 'Asia/Shanghai' },
    { id: 'nanning', name: '南宁', region: '中国', lat: 22.817, lon: 108.3665, tzOffset: 8, tz: 'Asia/Shanghai' },
    { id: 'guiyang', name: '贵阳', region: '中国', lat: 26.647, lon: 106.6302, tzOffset: 8, tz: 'Asia/Shanghai' },
    { id: 'taiyuan', name: '太原', region: '中国', lat: 37.8706, lon: 112.5489, tzOffset: 8, tz: 'Asia/Shanghai' },
    { id: 'shijiazhuang', name: '石家庄', region: '中国', lat: 38.0428, lon: 114.5149, tzOffset: 8, tz: 'Asia/Shanghai' },
    { id: 'lanzhou', name: '兰州', region: '中国', lat: 36.0611, lon: 103.8343, tzOffset: 8, tz: 'Asia/Shanghai' },
    { id: 'urumqi', name: '乌鲁木齐', region: '中国', lat: 43.8256, lon: 87.6168, tzOffset: 8, tz: 'Asia/Shanghai' },
    { id: 'lhasa', name: '拉萨', region: '中国', lat: 29.65, lon: 91.1, tzOffset: 8, tz: 'Asia/Shanghai' },
    { id: 'hongkong', name: '香港', region: '中国', lat: 22.3193, lon: 114.1694, tzOffset: 8, tz: 'Asia/Hong_Kong' },
    { id: 'taipei', name: '台北', region: '中国', lat: 25.033, lon: 121.5654, tzOffset: 8, tz: 'Asia/Taipei' },
    { id: 'macau', name: '澳门', region: '中国', lat: 22.1987, lon: 113.5439, tzOffset: 8, tz: 'Asia/Macau' },
    { id: 'london', name: '伦敦 · Greenwich', region: '欧洲', lat: 51.5072, lon: -0.1276, tzOffset: 0, tz: 'Europe/London' },
    { id: 'paris', name: '巴黎', region: '欧洲', lat: 48.8566, lon: 2.3522, tzOffset: 1, tz: 'Europe/Paris' },
    { id: 'vienna', name: '维也纳', region: '欧洲', lat: 48.2082, lon: 16.3738, tzOffset: 1, tz: 'Europe/Vienna' },
    { id: 'rome', name: '罗马', region: '欧洲', lat: 41.9028, lon: 12.4964, tzOffset: 1, tz: 'Europe/Rome' },
    { id: 'tokyo', name: '东京', region: '亚洲', lat: 35.6762, lon: 139.6503, tzOffset: 9, tz: 'Asia/Tokyo' },
    { id: 'seoul', name: '首尔', region: '亚洲', lat: 37.5665, lon: 126.978, tzOffset: 9, tz: 'Asia/Seoul' },
    { id: 'singapore', name: '新加坡', region: '亚洲', lat: 1.3521, lon: 103.8198, tzOffset: 8, tz: 'Asia/Singapore' },
    { id: 'newyork', name: '纽约', region: '北美', lat: 40.7128, lon: -74.006, tzOffset: -5, tz: 'America/New_York' },
    { id: 'losangeles', name: '洛杉矶', region: '北美', lat: 34.0522, lon: -118.2437, tzOffset: -8, tz: 'America/Los_Angeles' },
    { id: 'sydney', name: '悉尼', region: '大洋洲', lat: -33.8688, lon: 151.2093, tzOffset: 10, tz: 'Australia/Sydney' }
  ]);

  return {
    ASSET_ROOT,
    SCENES,
    WHEEL_LAYERS,
    UI_ASSETS,
    MOON_PHASES,
    PLANETS,
    ZODIAC_SIGNS,
    ASPECTS,
    HOUSES,
    MODES,
    CITIES
  };
});
