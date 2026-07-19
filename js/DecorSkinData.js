// ═══════════════════════════════════════════════════════
//  DecorSkinData.js  —  地板／壁紙樣式資料定義
// ═══════════════════════════════════════════════════════
// 這一類「裝潢樣式」跟廚具/傢具/餐桌不同：不佔擺放格、不用選格子擺放，
// 而是「買下後可自由切換套用」到整個廚房或大廳的地板／牆壁。
// 每個分類（floorKitchen / floorHall / wallKitchen / wallHall）的第一項
// 為預設樣式，cost:0、一開始就擁有，對應遊戲原本的配色。

const FLOOR_STYLES = {
    kitchen: {
        concrete_grey: {
            label: '水泥灰', icon: '🔘',
            colors: [0xb0b2c8, 0xa8aac0], lineColor: 0x8888a4,
            cost: 0, prosperityWeight: 0,
        },
        tile_white: {
            label: '白瓷磚', icon: '⬜',
            colors: [0xe8e8f0, 0xdedee8], lineColor: 0xb8b8c8,
            cost: 300, prosperityWeight: 2,
        },
        checker_black: {
            label: '黑白棋盤磚', icon: '♟️',
            colors: [0x2c2c34, 0xe8e8f0], lineColor: 0x1c1c22,
            cost: 600, prosperityWeight: 4,
        },
        marble_blue: {
            label: '藍灰大理石', icon: '🔷',
            colors: [0x8ea0b8, 0x8494a8], lineColor: 0x6a7c90,
            cost: 900, prosperityWeight: 6,
        },
    },
    hall: {
        wood_warm: {
            label: '原木色', icon: '🟫',
            colors: [0xc8906a, 0xbe8460], lineColor: 0x9a6a40,
            cost: 0, prosperityWeight: 0,
        },
        wood_dark: {
            label: '胡桃深木', icon: '🟤',
            colors: [0x8a5a3c, 0x805030], lineColor: 0x5c3a22,
            cost: 350, prosperityWeight: 3,
        },
        marble_white: {
            label: '白色大理石', icon: '⬜',
            colors: [0xe8e4dc, 0xdcd6ca], lineColor: 0xbcb4a4,
            cost: 700, prosperityWeight: 6,
        },
        terrazzo_gold: {
            label: '金色水磨石', icon: '🟡',
            colors: [0xd8c890, 0xccb87c], lineColor: 0xa8945c,
            cost: 1100, prosperityWeight: 9,
        },
    },
};

const WALL_STYLES = {
    kitchen: {
        plaster_grey: {
            label: '灰石膏牆', icon: '⬜',
            colors: [0xa2a4bc, 0x7a7c94, 0x6a6c84],
            cost: 0, prosperityWeight: 0,
        },
        tile_steel: {
            label: '不鏽鋼牆板', icon: '🔩',
            colors: [0xc8ccd8, 0x9ea2b0, 0x888c98],
            cost: 400, prosperityWeight: 3,
        },
        brick_industrial: {
            label: '工業風磚牆', icon: '🧱',
            colors: [0x8a7868, 0x685848, 0x584838],
            cost: 650, prosperityWeight: 5,
        },
        navy_pro: {
            label: '深藍專業牆', icon: '🔵',
            colors: [0x384868, 0x283850, 0x1e2c40],
            cost: 950, prosperityWeight: 7,
        },
    },
    hall: {
        plaster_wood: {
            label: '暖木色牆', icon: '🟫',
            colors: [0x9e8868, 0x7c6848, 0x6c5838],
            cost: 0, prosperityWeight: 0,
        },
        brick_red: {
            label: '紅磚牆', icon: '🧱',
            colors: [0xb06858, 0x8a4c40, 0x783c32],
            cost: 400, prosperityWeight: 3,
        },
        wood_panel_dark: {
            label: '深色木壁板', icon: '🪵',
            colors: [0x6a4c34, 0x503824, 0x40281a],
            cost: 700, prosperityWeight: 6,
        },
        elegant_navy: {
            label: '典雅深藍牆', icon: '🔷',
            colors: [0x384868, 0x283850, 0x1e2c40],
            cost: 1000, prosperityWeight: 9,
        },
    },
};

// 各分類的預設（起始擁有、免費）樣式 key
const DEFAULT_SKIN = {
    floorKitchen: 'concrete_grey',
    floorHall:    'wood_warm',
    wallKitchen:  'plaster_grey',
    wallHall:     'plaster_wood',
};

// 分類顯示名稱
const SKIN_CATEGORY_LABELS = {
    floorKitchen: '🍳 廚房地板',
    floorHall:    '🍽️ 大廳地板',
    wallKitchen:  '🍳 廚房壁紙',
    wallHall:     '🍽️ 大廳壁紙',
};

const SKIN_CATEGORY_KEYS = ['floorKitchen', 'floorHall', 'wallKitchen', 'wallHall'];

function skinCatalogFor(category) {
    if (category === 'floorKitchen') return FLOOR_STYLES.kitchen;
    if (category === 'floorHall')    return FLOOR_STYLES.hall;
    if (category === 'wallKitchen')  return WALL_STYLES.kitchen;
    if (category === 'wallHall')     return WALL_STYLES.hall;
    return {};
}
