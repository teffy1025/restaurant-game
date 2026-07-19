// ═══════════════════════════════════════════════════════
//  FurnitureData.js  —  傢具擺放系統資料定義
// ═══════════════════════════════════════════════════════

// 每種傢具提供 4 個獨立品質檔次可直接擺放（無「原地升級」機制）：
// cost[t] / effect.values[t] / prosperityWeight[t]（t = 0~3，對應 基礎/進階/高級/頂級）
// 皆為該檔次「直接擺放」的絕對數值。要換更好的，先移除舊的（退還 50%）再擺放更高檔次。
// mount: 'wall'（壁掛/懸吊，畫面深度固定在客人之後）｜ 'floor'（落地，深度略高於桌子）
// prosperityWeight：該檔次提供的繁榮度貢獻
const FURNITURE_CONFIG = {
    chandelier: {
        label: '水晶吊燈', icon: '💡', mount: 'wall',
        desc: '華麗燈飾營造高級氛圍，客人更有耐心',
        cost: [250, 800, 1750, 3350], maxLv: 4, prosperityWeight: [6, 12, 18, 24],
        effect: { type: 'patience', values: [0.96, 0.89, 0.80, 0.68] },
    },
    planter: {
        label: '綠植擺飾', icon: '🪴', mount: 'floor',
        desc: '清新綠意舒緩用餐情緒',
        cost: [120, 400, 900, 1750], maxLv: 4, prosperityWeight: [3, 6, 9, 12],
        effect: { type: 'patience', values: [0.98, 0.94, 0.88, 0.80] },
    },
    rug: {
        label: '高級地毯', icon: '🟪', mount: 'floor',
        desc: '柔軟觸感提升用餐體驗',
        cost: [140, 460, 1020, 1970], maxLv: 4, prosperityWeight: [3, 6, 9, 12],
        effect: { type: 'patience', values: [0.98, 0.93, 0.86, 0.75] },
    },
    painting: {
        label: '藝術掛畫', icon: '🖼️', mount: 'wall',
        desc: '藝術氣息提升餐廳格調，菜價可以更高',
        cost: [200, 650, 1430, 2730], maxLv: 4, prosperityWeight: [5, 10, 15, 20],
        effect: { type: 'price', values: [6, 16, 31, 53] },
    },
    speaker: {
        label: '環繞音響', icon: '🔊', mount: 'wall',
        desc: '悅耳音樂吸引更多客人上門',
        cost: [230, 730, 1610, 3110], maxLv: 4, prosperityWeight: [5, 10, 15, 20],
        effect: { type: 'spawn', values: [0.95, 0.87, 0.77, 0.64] },
    },
    aquarium: {
        label: '觀賞魚缸', icon: '🐠', mount: 'floor',
        desc: '奢華造景，大幅提升客人耐心',
        cost: [400, 1250, 2650, 4950], maxLv: 4, prosperityWeight: [10, 20, 30, 40],
        effect: { type: 'patience', values: [0.94, 0.85, 0.73, 0.58] },
    },
    loungeSofa: {
        label: '高級沙發座', icon: '🛋️', mount: 'floor',
        desc: '舒適座椅讓翻桌節奏更順暢',
        cost: [300, 950, 2050, 3900], maxLv: 4, prosperityWeight: [7, 14, 21, 28],
        effect: { type: 'eatTime', values: [0.96, 0.89, 0.80, 0.68] },
    },
    hostStand: {
        label: '迎賓臺', icon: '🛎️', mount: 'floor',
        desc: '專業迎賓帶來更多客流',
        cost: [260, 820, 1790, 3440], maxLv: 4, prosperityWeight: [6, 12, 18, 24],
        effect: { type: 'spawn', values: [0.96, 0.89, 0.79, 0.67] },
    },
};

const FURNITURE_KEYS = Object.keys(FURNITURE_CONFIG);

// ── 餐桌（也是一種傢具，佔用大廳擺放格，但會建立實際可運作的桌位）──
// seats：座位人數，決定該桌每次結帳的營收倍率（seats / 2）
const TABLE_CONFIG = {
    table2: {
        label: '雙人桌', icon: '🪑', mount: 'floor', isTable: true, seats: 2,
        desc: '適合小家庭或情侶的雙人座位',
        cost: [100, 320, 700, 1320], maxLv: 4, prosperityWeight: [1, 2, 3, 4],
        effect: { type: 'price', values: [3, 8, 15, 25] },
    },
    table4: {
        label: '四人桌', icon: '🍱', mount: 'floor', isTable: true, seats: 4,
        desc: '標準四人座位，適合朋友聚餐',
        cost: [220, 680, 1460, 2710], maxLv: 4, prosperityWeight: [3, 6, 9, 12],
        effect: { type: 'price', values: [5, 13, 25, 42] },
    },
    table6: {
        label: '六人桌', icon: '🍽️', mount: 'floor', isTable: true, seats: 6,
        desc: '大型宴會桌，適合家庭聚會與團體客人',
        cost: [380, 1140, 2390, 4340], maxLv: 4, prosperityWeight: [6, 12, 18, 24],
        effect: { type: 'price', values: [7, 18, 34, 58] },
    },
};

const TABLE_KEYS = Object.keys(TABLE_CONFIG);

// 大廳可擺放空格（col, row）— col5-10、row1-7，
// 已排除服務生待機格 (10,7)(9,7)，並整個排除 col11（入口通道/東牆/服務生待機）與 col4（隔牆）。
// 傢具與餐桌共用同一批格子（每格只能放一件，不論是傢具還是餐桌）。
const HALL_PLACEABLE_CELLS = [
    [5, 1], [5, 2], [5, 3], [5, 4], [5, 5], [5, 6], [5, 7],
    [6, 1], [6, 2], [6, 3], [6, 4], [6, 5], [6, 6], [6, 7],
    [7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6], [7, 7],
    [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 6], [8, 7],
    [9, 1], [9, 2], [9, 3], [9, 4], [9, 5], [9, 6],
    [10, 1], [10, 2], [10, 3], [10, 4], [10, 5], [10, 6],
];

// 效果說明文字
const FURNITURE_EFFECT_LABELS = {
    patience: (v) => `客人耐心 ×${v}`,
    price:    (v) => `菜價 +$${v}`,
    spawn:    (v) => `客流間隔 ×${v}`,
    eatTime:  (v) => `用餐時間 ×${v}`,
};
