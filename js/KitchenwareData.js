// ═══════════════════════════════════════════════════════
//  KitchenwareData.js  —  廚具擺放系統資料定義
// ═══════════════════════════════════════════════════════

// 每種廚具提供 4 個獨立品質檔次可直接擺放（無「原地升級」機制）：
// cost[t] / effect.values[t]（t = 0~3，對應 基礎/進階/高級/頂級）為該檔次「直接擺放」的
// 絕對花費與絕對效果值。要換更好的，先移除舊的（退還 50%）再擺放更高檔次。
// effect.type 對應 GameScene._applyEquipmentEffect 支援的效果種類：
//   cookTime / price / passive / patience  → 沿用既有 cfg 效果
//   ingredientTick  → 每隔 values[tier] 毫秒免費 +1 食材
//   shopDiscount    → 食材/香料購買費用折扣（金額）
const TIER_NAMES = ['基礎', '進階', '高級', '頂級'];

const KITCHENWARE_CONFIG = {
    stove2: {
        label: '專業爐具', icon: '🔥',
        desc: '加大火力炒鍋，縮短烹飪時間',
        cost: [200, 650, 1450, 2850], maxLv: 4,
        effect: { type: 'cookTime', values: [0.95, 0.88, 0.80, 0.68] },
    },
    fridge2: {
        label: '大型冷藏庫', icon: '❄️',
        desc: '定期自動補充食材，省下採購時間',
        cost: [220, 700, 1550, 3050], maxLv: 4,
        effect: { type: 'ingredientTick', values: [60000, 45000, 30000, 20000] },
    },
    knife: {
        label: '主廚刀具組', icon: '🔪',
        desc: '刀工更精細，提升菜品單價',
        cost: [180, 580, 1280, 2480], maxLv: 4,
        effect: { type: 'price', values: [5, 13, 25, 43] },
    },
    hood: {
        label: '抽油煙機', icon: '💨',
        desc: '廚房效率提升，增加外賣被動收入',
        cost: [190, 610, 1360, 2660], maxLv: 4,
        effect: { type: 'passive', values: [5, 15, 33, 63] },
    },
    shelf: {
        label: '儲藏層架', icon: '📦',
        desc: '妥善保存食材與香料，購買更划算',
        cost: [150, 500, 1100, 2100], maxLv: 4,
        effect: { type: 'shopDiscount', values: [10, 30, 60, 100] },
    },
    sink: {
        label: '洗滌消毒槽', icon: '🧼',
        desc: '廚房衛生升級，客人用餐更安心',
        cost: [170, 550, 1230, 2380], maxLv: 4,
        effect: { type: 'patience', values: [0.97, 0.92, 0.85, 0.75] },
    },
    mixer: {
        label: '萬用攪拌機', icon: '🥣',
        desc: '備料更快速，縮短烹飪時間',
        cost: [160, 520, 1170, 2270], maxLv: 4,
        effect: { type: 'cookTime', values: [0.97, 0.92, 0.85, 0.75] },
    },
};

const KITCHENWARE_KEYS = Object.keys(KITCHENWARE_CONFIG);

// 廚房可擺放空格（col, row）— 已排除爐具(col2,row1-3)／冰箱(col1,row1-2)／
// 廚師站位(1,3)(2,4)(1,5)／北牆(row0)／西牆(col0)／隔牆(col4)
const KITCHEN_PLACEABLE_CELLS = [
    [1, 4], [1, 6], [1, 7],
    [2, 5], [2, 6], [2, 7],
    [3, 1], [3, 2], [3, 3], [3, 4], [3, 5], [3, 6], [3, 7],
];

// 效果說明文字（配合 SKILL_EFFECT_LABELS 風格）
const KITCHENWARE_EFFECT_LABELS = {
    cookTime:       (v) => `烹飪時間 ×${v}`,
    price:          (v) => `菜價 +$${v}`,
    passive:        (v) => `外賣收入 +$${v}/30秒`,
    patience:       (v) => `客人耐心 ×${v}`,
    ingredientTick: (v) => `每 ${Math.round(v / 1000)} 秒 +1 食材`,
    shopDiscount:   (v) => `採購折扣 -$${v}`,
};
