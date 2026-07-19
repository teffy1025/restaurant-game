// ═══════════════════════════════════════════════════════
//  StaffData.js  —  人事系統資料定義
// ═══════════════════════════════════════════════════════

const STAFF_CONFIG = {
    chef: {
        label: '廚師', icon: '👨‍🍳',
        color: 0xf39c12, textColor: '#f39c12', dimColor: '#7a5000',
        hireCost: 300, salary: 60, maxCount: 3,
        skills: [
            { key: 'knife',  name: '刀工', icon: '🔪', effectDesc: '烹飪速度↑',   maxLv: 3 },
            { key: 'flavor', name: '調味', icon: '🧂', effectDesc: '顧客滿意度↑', maxLv: 3 },
            { key: 'heat',   name: '火候', icon: '🔥', effectDesc: '菜品單價↑',   maxLv: 3 },
        ],
        // 每升一級套用的效果（索引 0=Lv0→1, 1=Lv1→2, 2=Lv2→3）
        effects: {
            knife:  [{ type:'cookTime',  mul:0.93 }, { type:'cookTime',  mul:0.93 }, { type:'cookTime',  mul:0.93 }],
            flavor: [{ type:'patience',  mul:0.96 }, { type:'patience',  mul:0.96 }, { type:'patience',  mul:0.96 }],
            heat:   [{ type:'price',     add:6    }, { type:'price',     add:9    }, { type:'price',     add:12   }],
        },
        hasSpecialty: true,
    },
    waiter: {
        label: '服務員', icon: '🧑',
        color: 0x3498db, textColor: '#3498db', dimColor: '#123a5a',
        hireCost: 250, salary: 50, maxCount: 3,
        skills: [
            { key: 'speed',    name: '速度',   icon: '⚡', effectDesc: '上菜速度↑',   maxLv: 3 },
            { key: 'charm',    name: '親和力', icon: '😊', effectDesc: '客流量↑',     maxLv: 3 },
            { key: 'accuracy', name: '正確性', icon: '✅', effectDesc: '顧客滿意度↑', maxLv: 3 },
        ],
        effects: {
            speed:    [{ type:'walkSpeed', mul:0.92 }, { type:'walkSpeed', mul:0.92 }, { type:'walkSpeed', mul:0.92 }],
            charm:    [{ type:'spawn',     mul:0.90 }, { type:'spawn',     mul:0.90 }, { type:'spawn',     mul:0.90 }],
            accuracy: [{ type:'patience',  mul:0.96 }, { type:'patience',  mul:0.96 }, { type:'patience',  mul:0.96 }],
        },
        hasSpecialty: false,
    },
    cashier: {
        label: '櫃台', icon: '💁',
        color: 0x9b59b6, textColor: '#ce93d8', dimColor: '#3a1555',
        hireCost: 200, salary: 40, maxCount: 2,
        skills: [
            { key: 'calc',     name: '計算',   icon: '🧮', effectDesc: '結算費用↑',     maxLv: 3 },
            { key: 'charm',    name: '親和力', icon: '😊', effectDesc: '特殊顧客機率↑', maxLv: 3 },
            { key: 'accuracy', name: '正確性', icon: '✅', effectDesc: '顧客滿意度↑',   maxLv: 3 },
        ],
        effects: {
            calc:     [{ type:'price',     add:4    }, { type:'price',     add:6    }, { type:'price',     add:9    }],
            charm:    [{ type:'vipChance', add:0.05 }, { type:'vipChance', add:0.07 }, { type:'vipChance', add:0.10 }],
            accuracy: [{ type:'patience',  mul:0.96 }, { type:'patience',  mul:0.96 }, { type:'patience',  mul:0.96 }],
        },
        hasSpecialty: false,
    },
};

// 技能升級費用（Lv0→1, Lv1→2, Lv2→3）
const SKILL_UPGRADE_COSTS = [200, 400, 700];

// 廚師擅長菜色
const SPECIALTY_COST  = 80;  // 每項
const SPECIALTY_BONUS = 4;   // 菜品單價 +$4

// 員工名字庫
const STAFF_NAMES = {
    chef:    ['小王', '阿傑', '老張', '師傅陳', '大廚李', '阿輝'],
    waiter:  ['小美', '阿明', '小花', '小強', '阿珍', '小林'],
    cashier: ['小芸', '阿文', '小茹', '老闆娘'],
};

const STAFF_TYPE_KEYS = ['chef', 'waiter', 'cashier'];

// 技能效果說明（升一級時顯示）
const SKILL_EFFECT_LABELS = {
    cookTime:  (mul) => `烹飪時間 ×${mul}`,
    patience:  (mul) => `客人耐心 ×${mul}`,
    price:     (add) => `菜價 +$${add}`,
    walkSpeed: (mul) => `移動速度 ×${mul}`,
    spawn:     (mul) => `顧客間隔 ×${mul}`,
    vipChance: (add) => `特殊顧客 +${(add*100).toFixed(0)}%`,
};
