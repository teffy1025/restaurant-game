// ═══════════════════════════════════════════════════════
//  DishData.js  —  菜品研究系統資料定義
// ═══════════════════════════════════════════════════════

// ── 品質等級 ────────────────────────────────────────────
const TIER_INFO = [
    { name: '試吃品',   color: '#9e9e9e', bgColor: 0x2a2a2a, accent: 0x555555 },
    { name: '一般水準', color: '#66bb6a', bgColor: 0x0d2b10, accent: 0x388e3c },
    { name: '美食',     color: '#42a5f5', bgColor: 0x0a2040, accent: 0x1565c0 },
    { name: '獨特口感', color: '#ce93d8', bgColor: 0x2a0a40, accent: 0x7b1fa2 },
    { name: '畢生難忘', color: '#ffd700', bgColor: 0x3a2800, accent: 0xf57f17 },
];

// ── 升級費用 ─────────────────────────────────────────────
// common: 3 tiers (0→1, 1→2)   — 金錢即可
// signature: 4 tiers (0→1, 1→2, 2→3)
// special: 5 tiers (0→1, 1→2, 2→3, 3→4)
const UPGRADE_COSTS = {
    common: [
        { money:  80, ingredients: 0, spices: 0 },   // 試吃品 → 一般水準
        { money: 200, ingredients: 0, spices: 0 },   // 一般水準 → 美食
    ],
    signature: [
        { money: 120, ingredients: 0, spices: 0 },   // 試吃品 → 一般水準
        { money: 350, ingredients: 1, spices: 0 },   // 一般水準 → 美食
        { money: 600, ingredients: 2, spices: 0 },   // 美食 → 獨特口感
    ],
    special: [
        { money:  200, ingredients: 0, spices: 0 },  // 試吃品 → 一般水準
        { money:  500, ingredients: 1, spices: 0 },  // 一般水準 → 美食
        { money:  900, ingredients: 2, spices: 0 },  // 美食 → 獨特口感
        { money: 1500, ingredients: 2, spices: 2 },  // 獨特口感 → 畢生難忘
    ],
};

// 各等級的最高 tier 索引
const MAX_TIER = { common: 2, signature: 3, special: 4 };

// ── 升級遊戲效果（逐步套用，每次升一級觸發一次）──────────
const UPGRADE_EFFECTS = {
    appetizer: {   // 前菜 → 提升客人耐心 (patienceMod 越小越好)
        common:    [{ type:'patience', mul:0.985 }, { type:'patience', mul:0.975 }],
        signature: [{ type:'patience', mul:0.985 }, { type:'patience', mul:0.97  }, { type:'patience', mul:0.955 }],
        special:   [{ type:'patience', mul:0.975 }, { type:'patience', mul:0.96  }, { type:'patience', mul:0.94  }, { type:'patience', mul:0.90 }],
    },
    soup: {        // 湯品 → 提高菜價
        common:    [{ type:'price', add:4  }, { type:'price', add:6  }],
        signature: [{ type:'price', add:6  }, { type:'price', add:10 }, { type:'price', add:15 }],
        special:   [{ type:'price', add:10 }, { type:'price', add:20 }, { type:'price', add:35 }, { type:'price', add:55 }],
    },
    main: {        // 主食 → 縮短烹飪時間
        common:    [{ type:'cookTime', mul:0.985 }, { type:'cookTime', mul:0.975 }],
        signature: [{ type:'cookTime', mul:0.985 }, { type:'cookTime', mul:0.97  }, { type:'cookTime', mul:0.955 }],
        special:   [{ type:'cookTime', mul:0.975 }, { type:'cookTime', mul:0.96  }, { type:'cookTime', mul:0.94  }, { type:'cookTime', mul:0.90 }],
    },
    dessert: {     // 甜點 → 增加外賣被動收入
        common:    [{ type:'passive', add:3  }, { type:'passive', add:5  }],
        signature: [{ type:'passive', add:5  }, { type:'passive', add:8  }, { type:'passive', add:12 }],
        special:   [{ type:'passive', add:8  }, { type:'passive', add:18 }, { type:'passive', add:30 }, { type:'passive', add:50 }],
    },
    drink: {       // 飲料 → 縮短用餐時間（加快翻桌）
        common:    [{ type:'eatTime', mul:0.985 }, { type:'eatTime', mul:0.975 }],
        signature: [{ type:'eatTime', mul:0.985 }, { type:'eatTime', mul:0.97  }, { type:'eatTime', mul:0.955 }],
        special:   [{ type:'eatTime', mul:0.975 }, { type:'eatTime', mul:0.96  }, { type:'eatTime', mul:0.94  }, { type:'eatTime', mul:0.90 }],
    },
};

// ── 全部菜品名稱 ──────────────────────────────────────────
const DISHES = {
    appetizer: {
        label: '前菜', icon: '🥗',
        color: 0x2e7d32, textColor: '#66bb6a', dimColor: '#1b5e20',
        common: [
            '凱薩沙拉','番茄沙拉','蒜香麵包','炸春捲','炸薯條',
            '生菜沙拉','鮪魚沙拉','水果拼盤','起司球','烤時蔬',
        ],
        signature: [
            '松露沙拉','鵝肝吐司','煙燻鮭魚','生蠔拼盤','蟹肉凍',
            '和牛薄片','鮑魚冷盤','龍蝦凍','魚子醬托盤','主廚精選前菜',
        ],
        special: ['極品前菜拼盤','黑松露前菜塔','御廚開胃盛宴'],
    },
    soup: {
        label: '湯品', icon: '🍜',
        color: 0xe65100, textColor: '#ffa726', dimColor: '#bf360c',
        common: [
            '番茄濃湯','玉米濃湯','南瓜濃湯','法式洋蔥湯','蘑菇湯',
            '雞高湯','蔬菜清湯','豆腐湯','青菜湯','味噌湯',
        ],
        signature: [
            '奶油龍蝦湯','鮑魚湯','燕窩羹','海鮮濃湯','黑松露湯',
            '和牛骨高湯','法式魚湯','百合蓮子羹','冬瓜排骨湯','主廚秘製湯',
        ],
        special: ['佛跳牆','極品燕窩羹','御廚藥膳湯'],
    },
    main: {
        label: '主食', icon: '🍱',
        color: 0xb71c1c, textColor: '#ef5350', dimColor: '#7f0000',
        common: [
            '炒飯','義大利麵','漢堡','烤雞','炸魚',
            '炒麵','咖哩飯','焗烤飯','三明治','披薩',
        ],
        signature: [
            '和牛牛排','龍蝦義大利麵','鮑魚炒飯','烤乳豬','松露燉飯',
            '刺身拼盤','法式鴨胸','西班牙海鮮飯','北京烤鴨','主廚料理',
        ],
        special: ['和牛威靈頓','帝王蟹全餐','主廚發表作品'],
    },
    dessert: {
        label: '甜點', icon: '🍰',
        color: 0x880e4f, textColor: '#f48fb1', dimColor: '#4a0030',
        common: [
            '冰淇淋','蛋糕','布丁','提拉米蘇','鬆餅',
            '巧克力慕斯','水果塔','馬卡龍','可麗餅','紅豆湯圓',
        ],
        signature: [
            '熔岩巧克力','草莓千層','抹茶聖代','法式可麗露','薰衣草冰淇淋',
            '榛果芭菲','黑森林蛋糕','焦糖布蕾','松露巧克力','主廚甜點',
        ],
        special: ['黃金巧克力球','究極下午茶','主廚發表甜點'],
    },
    drink: {
        label: '飲料', icon: '🧋',
        color: 0x0d47a1, textColor: '#64b5f6', dimColor: '#002171',
        common: [
            '紅茶','綠茶','美式咖啡','柳橙汁','可樂',
            '氣泡水','牛奶','奶茶','檸檬水','薑汁汽水',
        ],
        signature: [
            '特調雞尾酒','精品咖啡','手工氣泡飲','藍山咖啡','玫瑰花茶',
            '薰衣草拿鐵','氣泡清酒','頂級紅酒','日本清酒','主廚特調',
        ],
        special: ['傳世珍釀','極品香檳塔','主廚秘傳養生飲'],
    },
};

const CATEGORY_KEYS = ['appetizer', 'soup', 'main', 'dessert', 'drink'];

// ── 各菜品對應 emoji 圖示 ─────────────────────────────────
const DISH_EMOJIS = {
    appetizer: {
        common:    ['🥗','🍅','🥖','🥟','🍟','🌿','🐟','🍓','🧀','🫑'],
        signature: ['🍄','🦢','🐠','🦪','🦀','🥩','🐚','🦞','⚫','👨‍🍳'],
        special:   ['🍽️','🍄','👑'],
    },
    soup: {
        common:    ['🍅','🌽','🎃','🧅','🍄','🍗','🥦','🫘','🥬','🍜'],
        signature: ['🦞','🐚','🪺','🦐','🍄','🐄','🐟','🌸','🥒','👨‍🍳'],
        special:   ['🏺','🪺','👑'],
    },
    main: {
        common:    ['🍳','🍝','🍔','🍗','🐟','🍜','🍛','🫕','🥪','🍕'],
        signature: ['🥩','🦞','🐚','🐷','🍄','🐟','🦆','🥘','🍽️','👨‍🍳'],
        special:   ['🥩','🦀','👑'],
    },
    dessert: {
        common:    ['🍦','🎂','🍮','🍰','🧇','🍫','🫐','🌈','🥞','🍡'],
        signature: ['🫕','🍓','🍵','🥐','💜','🌰','🎂','🍯','🍫','👨‍🍳'],
        special:   ['🟡','☕','👑'],
    },
    drink: {
        common:    ['🍵','🌿','☕','🍊','🥤','💧','🥛','🧋','🍋','🔥'],
        signature: ['🍹','☕','🫧','☕','🌹','💜','🫧','🍷','🍶','👨‍🍳'],
        special:   ['🍷','🥂','🌿'],
    },
};

// 效果說明文字
const EFFECT_DESC = {
    appetizer: '客人耐心',
    soup:      '菜單定價',
    main:      '烹飪速度',
    dessert:   '被動收入',
    drink:     '翻桌速度',
};
