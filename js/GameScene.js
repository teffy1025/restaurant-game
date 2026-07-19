// ── 等級 / 經驗值門檻 ─────────────────────────────────────
// 累積經驗門檻，index = level-1（Lv1~Lv11）；Lv12 以後用公式遞增
const LEVEL_XP_REQ = [0, 150, 350, 600, 900, 1300, 1750, 2300, 2950, 3700, 4550];

function xpReqForLevel(level) {
    if (level <= 1) return 0;
    if (level - 1 < LEVEL_XP_REQ.length) return LEVEL_XP_REQ[level - 1];
    let req = LEVEL_XP_REQ[LEVEL_XP_REQ.length - 1];
    for (let lv = LEVEL_XP_REQ.length + 1; lv <= level; lv++) {
        req += 1000 + (lv - 11) * 300;
    }
    return req;
}

// Lv10 以後，每再升一級需要的最低繁榮度
function prosperityReqForLevel(level) {
    return Math.max(0, (level - 9) * 40);
}

// ── 店面擴建階段（隨餐廳等級解鎖，格局越來越大）──────────
// cols/rows 為整體格局大小；廚房固定 col 0-3，用餐區 col 4 以右
const EXPANSION_STAGES = [
    { minLevel: 1, cols: 9,  rows: 6, name: '溫馨小店' },
    { minLevel: 3, cols: 12, rows: 6, name: '標準店面' },
    { minLevel: 6, cols: 12, rows: 8, name: '旗艦大店' },
];

function expansionStageForLevel(level) {
    let idx = 0;
    EXPANSION_STAGES.forEach((s, i) => { if (level >= s.minLevel) idx = i; });
    return idx;
}

// 特殊貴賓（美食評論家）出現所需的最低繁榮度
const SPECIAL_GUEST_PROSPERITY_REQ = 30;
// 「特色」菜品第 2 / 3 格所需的最低繁榮度
const SPECIAL_SLOT_PROSPERITY_REQ = [0, 40, 100];

class GameScene extends Phaser.Scene {
    constructor() {
        super({ key: 'GameScene' });
    }

    // ─────────────────────────────────────────────────
    //  3D 等角座標系統
    //  toIso(col, row) → 螢幕像素座標
    //  格局 12×8 格：廚房 col 0-3，用餐區 col 4-11
    // ─────────────────────────────────────────────────

    toIso(col, row) {
        return {
            x: 370 + (col - row) * 40,
            y: 72  + (col + row) * 20,
        };
    }

    // 畫等角地磚（菱形頂面）
    _isoTile(g, col, row, color, alpha = 1) {
        const { x, y } = this.toIso(col, row);
        g.fillStyle(color, alpha);
        g.fillPoints([
            { x,      y       },
            { x: x+40, y: y+20 },
            { x,      y: y+40  },
            { x: x-40, y: y+20 },
        ], true);
    }

    // 畫等角 3D 方塊（頂面＋左面＋右面）
    _isoBlock(g, col, row, bh, topC, leftC, rightC, topAlpha = 1) {
        const { x, y } = this.toIso(col, row);

        // 右面（東南）
        g.fillStyle(rightC);
        g.fillPoints([
            { x,      y: y+40-bh },
            { x: x+40, y: y+20-bh },
            { x: x+40, y: y+20    },
            { x,      y: y+40     },
        ], true);

        // 左面（西南）
        g.fillStyle(leftC);
        g.fillPoints([
            { x: x-40, y: y+20-bh },
            { x,       y: y+40-bh },
            { x,       y: y+40    },
            { x: x-40, y: y+20    },
        ], true);

        // 頂面
        g.fillStyle(topC, topAlpha);
        g.fillPoints([
            { x,      y: y-bh    },
            { x: x+40, y: y+20-bh },
            { x,      y: y+40-bh },
            { x: x-40, y: y+20-bh },
        ], true);
    }

    // ─────────────────────────────────────────────────
    //  初始化
    // ─────────────────────────────────────────────────

    init(data) {
        // ── 城市 & 店型資料（從 WorldMapScene / ShopSelectScene 傳入）──
        this.cityData  = data?.city     || null;
        this.shopType  = data?.shopType || null;
        this.plotIdx   = data?.plotIdx ?? null;   // 街景地號（每塊地獨立進度）

        // 此店鋪允許的菜品類別
        this.allowedCategories = this.shopType
            ? this.shopType.categories
            : ['appetizer','soup','main','dessert','drink'];

        // 預設第一個允許的類別作為菜單初始頁籤
        this._dishPanelState = {
            category: this.allowedCategories[0] || 'appetizer',
            section:  'common',
        };

        this.money          = 500;
        this.revenue        = 0;
        this.totalRevenue   = 0;
        this.customersServed = 0;
        this.totalServed    = 0;
        this.day            = 1;
        this.dayDuration    = 180000;
        this.dayTimeLeft    = this.dayDuration;
        this.dayEnded       = false;
        this.customerIdCounter = 0;

        // 城市特性修正值
        const cityMods = this.cityData
            ? TIER_CONFIG[this.cityData.tier]
            : { spawnInterval:12000, patienceMod:1.0, priceBonus:0 };

        this.cfg = {
            cookTime:      8000,
            eatTime:       12000,
            spawnInterval: cityMods.spawnInterval,
            dishPrice:     80 + cityMods.priceBonus,
            tableCount:    4,
            waiterCount:   1,
            chefCount:     1,
            patienceMod:   cityMods.patienceMod,
            walkSpeedMult: 3.0,
            passiveIncome: 0,
            vipEnabled:    false,
            vipChance:     0.2,
        };

        this.WAITER_SALARY = 50;
        this.CHEF_SALARY   = 60;

        // 人事系統
        this.staff = { chef: [], waiter: [], cashier: [] };
        this._staffIdCounter = 0;
        this._staffPanelState = { type: 'chef' };

        this.upgrades = {
            ac: false, music: false, training: false,
            premium: false, delivery: false, vip: false,
        };

        // 菜品研究：每道菜的等級，0 = 試吃品
        this.dishTiers = {
            appetizer: { common: Array(10).fill(0), signature: Array(10).fill(0), special: Array(3).fill(0) },
            soup:      { common: Array(10).fill(0), signature: Array(10).fill(0), special: Array(3).fill(0) },
            main:      { common: Array(10).fill(0), signature: Array(10).fill(0), special: Array(3).fill(0) },
            dessert:   { common: Array(10).fill(0), signature: Array(10).fill(0), special: Array(3).fill(0) },
            drink:     { common: Array(10).fill(0), signature: Array(10).fill(0), special: Array(3).fill(0) },
        };
        this.ingredients = 0;
        this.spices      = 0;

        // 經驗值 / 餐廳等級
        this.level = 1;
        this.exp   = 0;

        // 繁榮度（由大廳傢具等級累積）
        this.prosperity = 0;

        // 等級解鎖狀態
        this.unlockedTiers = { signature: false, special: false };

        // 等級帶來的動態上限加成
        this._staffCapBonus = { chef: 0, waiter: 0, cashier: 0 };
        this._kitchenSlotCap = 3;
        // 大廳格數上限包含桌位：基礎 7 格 = 4 張起始桌位 + 3 格傢具/加開桌位餘裕
        this._hallSlotCap    = 7;

        // 廚具／傢具／餐桌擺放系統
        this.placedItems = { kitchen: [], hall: [] };
        this._itemIdCounter  = 0;
        this._tableIdCounter = 0;
        this._shopDiscount   = 0;

        // 地板／壁紙樣式（買下後可自由切換套用，不佔擺放格）
        this.decorSkin = {
            current: { ...DEFAULT_SKIN },
            owned: {
                floorKitchen: [DEFAULT_SKIN.floorKitchen],
                floorHall:    [DEFAULT_SKIN.floorHall],
                wallKitchen:  [DEFAULT_SKIN.wallKitchen],
                wallHall:     [DEFAULT_SKIN.wallHall],
            },
        };

        this.tables     = [];
        this.waiters    = [];
        this.chefs      = [];
        this.customers  = [];
        this.orderQueue  = [];
        this.readyOrders = [];

        this._loadGame();

        // 店面擴建階段（由等級推導，存檔已含等級故不需另存）
        this._stageIdx = expansionStageForLevel(this.level);
        const stage = EXPANSION_STAGES[this._stageIdx];
        this.GRID = { cols: stage.cols, rows: stage.rows };
    }

    // ── 依目前格局推導的關鍵位置 ──────────────────────────
    _entryPoint()  { return this.toIso(this.GRID.cols - 1, this.GRID.rows - 2); }
    _waiterHomes() {
        const C = this.GRID.cols, R = this.GRID.rows;
        return [this.toIso(C - 2, R - 1), this.toIso(C - 1, R - 1), this.toIso(C - 3, R - 1)];
    }

    // ─────────────────────────────────────────────────
    //  建立場景
    // ─────────────────────────────────────────────────

    create() {
        // 傳菜台座標（廚房/用餐分隔牆開口）
        const ctr = this.toIso(4, 4);
        this.COUNTER_X = ctr.x;
        this.COUNTER_Y = ctr.y;

        this.drawBackground();
        this._migrateOutOfBoundsItems();
        this._seedStarterTables();
        this.initWaiters();
        this.initChefs();
        this.drawHUD();
        this.drawUpgradePanel();
        this.initDayTimer();
        this.initPassiveIncomeTimer();
        this.initIngredientTickTimer();
        this._renderAllPlacedItems();

        this.dishPanel  = new DishMenuPanel(this);
        this.staffPanel = new StaffPanel(this);
        this.decorPanel = new DecorPanel(this);
        this._syncStaffWithCfg();

        this.time.delayedCall(3000, this.trySpawnCustomer, [], this);
        this.spawnTimer = this.time.addEvent({
            delay: this.cfg.spawnInterval,
            callback: this.trySpawnCustomer,
            callbackScope: this,
            loop: true,
        });
    }

    update(time, delta) {
        if (this.dayEnded) return;
        this.updateWaiters();
        this.updateChefs(delta);
        this.updatePatience(delta);
        this.updateHUD();
    }

    // ─────────────────────────────────────────────────
    //  背景佈局
    // ─────────────────────────────────────────────────

    drawBackground() {
        // 場景底色：深藍漸層 + 餐廳地面暖色光暈（只畫一次）
        const amb = this.add.graphics().setDepth(-2);
        amb.fillGradientStyle(0x14243e, 0x14243e, 0x080f1c, 0x080f1c, 1);
        amb.fillRect(0, 0, 900, 640);
        for (let i = 4; i >= 1; i--) {
            amb.fillStyle(0xf5d9a8, 0.018 * i);
            amb.fillEllipse(460, 300, 900 - i * 90, 560 - i * 60);
        }

        this._drawFloorAndWalls();
        this._drawKitchenAppliances();
        this._drawZoneLabels();
    }

    // 目前套用中的樣式資料（找不到時退回預設樣式，避免壞資料造成例外）
    _currentSkin(category) {
        const catalog = skinCatalogFor(category);
        const key = this.decorSkin.current[category];
        return catalog[key] || catalog[DEFAULT_SKIN[category]];
    }

    // 地板／牆壁（依目前選用的樣式與擴建階段繪製，切換樣式/擴建時重繪）
    _drawFloorAndWalls() {
        if (this.bgGraphics) this.bgGraphics.destroy();
        const g = this.add.graphics().setDepth(0);
        this.bgGraphics = g;

        const C = this.GRID.cols, R = this.GRID.rows;
        const floorK = this._currentSkin('floorKitchen');
        const floorH = this._currentSkin('floorHall');
        const wallK  = this._currentSkin('wallKitchen');
        const wallH  = this._currentSkin('wallHall');

        // ── 0. 未擴建區域預告（最大格局內、目前格局外的淡格）──
        this._drawLockedPreview(g);

        // ── 1. 地板磚（由後往前逐列繪製）─────────────────
        for (let row = 0; row < R; row++) {
            for (let col = 0; col < C; col++) {
                if (col < 4) {
                    const c = (col + row) % 2 === 0 ? floorK.colors[0] : floorK.colors[1];
                    this._isoTile(g, col, row, c);
                    const { x, y } = this.toIso(col, row);
                    g.lineStyle(1, floorK.lineColor, 0.55);
                    g.beginPath();
                    g.moveTo(x, y);       g.lineTo(x + 40, y + 20);
                    g.moveTo(x, y);       g.lineTo(x - 40, y + 20);
                    g.strokePath();
                } else {
                    const c = (col + row) % 2 === 0 ? floorH.colors[0] : floorH.colors[1];
                    this._isoTile(g, col, row, c);
                    const { x, y } = this.toIso(col, row);
                    g.lineStyle(1, floorH.lineColor, 0.38);
                    g.beginPath();
                    g.moveTo(x + 40, y + 20); g.lineTo(x, y + 40);
                    g.moveTo(x, y);           g.lineTo(x - 40, y + 20);
                    g.strokePath();
                }
            }
        }

        // ── 2. 北牆 (row=0, col C-1→0，由右至左) ─────────
        for (let col = C - 1; col >= 0; col--) {
            const isK = col < 4;
            const wc = isK ? wallK : wallH;
            this._isoBlock(g, col, 0, 64, wc.colors[0], wc.colors[1], wc.colors[2]);
            // 壁磚縫
            const { x, y } = this.toIso(col, 0);
            g.lineStyle(1, 0x00000022);
            g.beginPath(); g.moveTo(x, y - 64); g.lineTo(x, y + 40); g.strokePath();
        }

        // ── 3. 西牆 (col=0, row R-1→1) ───────────────────
        for (let row = R - 1; row >= 1; row--) {
            this._isoBlock(g, 0, row, 64, wallK.colors[0], wallK.colors[1], wallK.colors[2]);
        }

        // ── 4. 廚房/用餐隔牆 (col=4, row R-1→0) ─────────
        // 傳菜口固定含 row 3-4；大格局（R≥8）多開 row 5
        const gapEnd = R >= 8 ? 5 : 4;
        for (let row = R - 1; row >= 0; row--) {
            const isGap = row >= 3 && row <= gapEnd;
            if (isGap) {
                // 傳菜口：低矮的檯面（固定色，不受壁紙樣式影響）
                this._isoBlock(g, 4, row, 22, 0xc0c0d0, 0x9898a8, 0x888898);
            } else {
                this._isoBlock(g, 4, row, 64, wallH.colors[0], wallH.colors[1], wallH.colors[2]);
            }
        }

        // ── 5. 東側牆（只繪製前兩格高牆，其餘省略以免遮桌）──
        this._isoBlock(g, C - 1, 1, 64, wallH.colors[0], wallH.colors[1], wallH.colors[2]);
        this._isoBlock(g, C - 1, 2, 64, wallH.colors[0], wallH.colors[1], wallH.colors[2]);
    }

    // 未擴建區域：淡淡的地格 + 下一階段的解鎖提示
    _drawLockedPreview(g) {
        if (this._lockHint) { this._lockHint.destroy(); this._lockHint = null; }
        if (this._stageIdx >= EXPANSION_STAGES.length - 1) return;

        const C = this.GRID.cols, R = this.GRID.rows;
        const last = EXPANSION_STAGES[EXPANSION_STAGES.length - 1];
        let sumC = 0, sumR = 0, n = 0;

        for (let row = 0; row < last.rows; row++) {
            for (let col = 0; col < last.cols; col++) {
                if (col < C && row < R) continue;
                this._isoTile(g, col, row, 0x8fa8c8, 0.07);
                const { x, y } = this.toIso(col, row);
                g.lineStyle(1, 0x8fa8c8, 0.12);
                g.beginPath();
                g.moveTo(x, y); g.lineTo(x + 40, y + 20);
                g.moveTo(x, y); g.lineTo(x - 40, y + 20);
                g.strokePath();
                sumC += col; sumR += row; n++;
            }
        }

        // 解鎖提示放在鎖定區域的重心
        if (n > 0) {
            const next = EXPANSION_STAGES[this._stageIdx + 1];
            const mid = this.toIso(sumC / n, sumR / n);
            this._lockHint = this.add.text(mid.x, mid.y + 14, `🔒 Lv.${next.minLevel} 擴建`, {
                fontSize: '12px', color: '#9fb8d8', fontFamily: UI_FONT, fontStyle: 'bold',
                stroke: '#0a1524', strokeThickness: 3,
            }).setOrigin(0.5).setDepth(0.6).setAlpha(0.85);
        }
    }

    // 廚房固定設備（爐具／冷藏櫃，不受地板/壁紙樣式影響，只需畫一次）
    _drawKitchenAppliances() {
        const g = this.add.graphics().setDepth(0.5);

        // 爐具 (col=2, row 3→1)
        for (let row = 3; row >= 1; row--) {
            this._isoBlock(g, 2, row, 30, 0x505060, 0x383848, 0x282838);
            const { x, y } = this.toIso(2, row);
            g.fillStyle(0x1a1a2a);
            g.fillCircle(x,      y - 30 + 10, 7);
            g.fillCircle(x - 18, y - 30 + 16, 5);
            g.fillCircle(x + 18, y - 30 + 16, 5);
            g.lineStyle(2, 0x888890);
            g.strokeCircle(x, y - 30 + 10, 7);
        }

        // 冷藏設備 (col=1, row 1-2)
        this._isoBlock(g, 1, 2, 44, 0xd0d2e0, 0xb0b2c0, 0xa0a2b0);
        this._isoBlock(g, 1, 1, 30, 0xd8dae8, 0xb8bac8, 0xa8aab8);
        const { x, y } = this.toIso(1, 2);
        g.fillStyle(0x8888a0); g.fillRect(x - 3, y - 44 + 10, 6, 20);
    }

    // 標籤文字（只需畫一次）
    _drawZoneLabels() {
        // 擴建重繪時先清掉舊標籤
        if (this._zoneLabelObjs) {
            this._zoneLabelObjs.forEach(o => { this.tweens.killTweensOf(o); o.destroy(); });
        }
        this._zoneLabelObjs = [];

        const C = this.GRID.cols, R = this.GRID.rows;
        const lbStyle = {
            fontFamily: UI_FONT, fontStyle: 'bold',
            stroke: '#1a1208', strokeThickness: 3,
            shadow: { offsetX: 0, offsetY: 2, color: '#000', blur: 4, fill: true },
        };

        const kitchenPos = this.toIso(1.5, R - 2.5);
        this._zoneLabelObjs.push(
            this.add.text(kitchenPos.x, kitchenPos.y, '廚 房', { ...lbStyle, fontSize:'13px', color:'#d6dcf0' })
                .setOrigin(0.5).setDepth(2).setAlpha(0.85)
        );

        const diningPos = this.toIso((4 + C) / 2 - 0.5, R - 0.5);
        this._zoneLabelObjs.push(
            this.add.text(diningPos.x, diningPos.y + 10, '用 餐 區', { ...lbStyle, fontSize:'13px', color:'#f5d9a8' })
                .setOrigin(0.5).setDepth(2).setAlpha(0.85)
        );

        const counterPos = this.toIso(4, 4);
        this._zoneLabelObjs.push(
            this.add.text(counterPos.x, counterPos.y - 30, '出菜台', { ...lbStyle, fontSize:'10px', color:'#ffffff' })
                .setOrigin(0.5).setDepth(2).setAlpha(0.9)
        );

        const entryPos = this.toIso(C - 1, R - 1.5);
        const entryLbl = this.add.text(entryPos.x, entryPos.y, '🚪 入口', { ...lbStyle, fontSize:'11px', color:'#f0c890' })
            .setOrigin(0.5).setDepth(2);
        this.tweens.add({
            targets: entryLbl, alpha: 0.55, duration: 1200,
            yoyo: true, repeat: -1, ease: 'Sine.easeInOut',
        });
        this._zoneLabelObjs.push(entryLbl);
    }

    // ─────────────────────────────────────────────────
    //  桌位系統
    // ─────────────────────────────────────────────────

    // 餐桌現在由「廚具/傢具擺放系統」動態建立（見 _seedStarterTables / _renderTableItem），
    // 不再於場景啟動時以固定座標批次建立。

    createTable(id, x, y, seats = 2) {
        const g = this.add.graphics().setDepth(1);
        const bh = 22; // 桌子高度（像素）

        // 右面（深棕）
        g.fillStyle(0x6d4c41);
        g.fillPoints([
            { x,      y: y+40-bh },
            { x: x+40, y: y+20-bh },
            { x: x+40, y: y+20    },
            { x,      y: y+40     },
        ], true);

        // 左面（更深棕）
        g.fillStyle(0x5d3d32);
        g.fillPoints([
            { x: x-40, y: y+20-bh },
            { x,       y: y+40-bh },
            { x,       y: y+40    },
            { x: x-40, y: y+20    },
        ], true);

        // 頂面（桌面：木褐色）
        g.fillStyle(0xa07860);
        g.fillPoints([
            { x,      y: y-bh    },
            { x: x+40, y: y+20-bh },
            { x,      y: y+40-bh },
            { x: x-40, y: y+20-bh },
        ], true);

        // 桌面木紋線
        g.lineStyle(1, 0x8a6448, 0.5);
        g.beginPath();
        g.moveTo(x - 20, y - bh + 10); g.lineTo(x + 20, y - bh + 10);
        g.strokePath();

        // 桌墊（白色菱形小頂面）
        g.fillStyle(0xf5f0e8, 0.8);
        g.fillPoints([
            { x,      y: y - bh - 4  },
            { x: x+22, y: y+7-bh     },
            { x,      y: y+18-bh     },
            { x: x-22, y: y+7-bh     },
        ], true);

        const numText = this.add.text(x, y - bh + 10, `${seats}人`, {
            fontSize:'11px', color:'#fff', fontFamily: UI_FONT, fontStyle:'bold',
            stroke:'#000', strokeThickness:2,
        }).setOrigin(0.5).setDepth(3);

        const icon = this.add.text(x + 28, y - bh - 8, '🟢', { fontSize:'11px' })
            .setOrigin(0.5).setDepth(3);

        return { id, x, y, seats, state:'empty', customer:null, g, numText, icon };
    }

    // 桌位 id 為持久計數器（非陣列索引），一律用 find 查找
    _findTable(tableId) {
        return this.tables.find(t => t.id === tableId);
    }

    setTableState(table, state) {
        table.state = state;
        const icons = {
            empty:'🟢', arriving:'🟡', seated:'🔵', ordered:'🟠',
            cooking:'🟠', food_ready:'🍽️', eating:'🍴', leaving:'🟡',
        };
        table.icon.setText(icons[state] || '⚪');
    }

    // ─────────────────────────────────────────────────
    //  客人系統
    // ─────────────────────────────────────────────────

    trySpawnCustomer() {
        if (this.dayEnded) return;
        const emptyTable = this.tables.find(t => t.state === 'empty');
        if (!emptyTable) return;
        this.spawnCustomer(emptyTable);
    }

    spawnCustomer(table) {
        const id    = ++this.customerIdCounter;
        const isVIP = this.cfg.vipEnabled && Math.random() < this.cfg.vipChance;

        // 特殊貴賓（美食評論家）：由繁榮度解鎖，與 VIP 包廂系統各自獨立
        let isCritic = false;
        if (!isVIP && this.prosperity >= SPECIAL_GUEST_PROSPERITY_REQ) {
            const criticChance = Math.min(0.25, this.prosperity / 400);
            isCritic = Math.random() < criticChance;
        }

        const palette = [0xe74c3c,0x9b59b6,0x27ae60,0xe67e22,0xe91e63,0x00bcd4,0x3498db,0xd4ac0d];
        const color = isVIP ? 0xffd700 : (isCritic ? 0x9e9e9e : palette[id % palette.length]);

        const entry = this._entryPoint();
        const container = this.add.container(entry.x, entry.y).setDepth(5);
        const shadow = this.add.ellipse(0, 14, 24, 8, 0x000000, 0.28);
        container.add(shadow);

        const customer = {
            id, tableId: table.id, state: 'arriving',
            container, isVIP, isCritic,
            patience: 1.0,
            patienceRate: (1 / 28000) * this.cfg.patienceMod,
        };

        // 小人偶（VIP 戴皇冠、評論家戴禮帽）
        Object.assign(customer, this._makeFigure(container, {
            bodyColor: color,
            headEmoji: '😊',
            accessory: isVIP ? '👑' : (isCritic ? '🎩' : null),
        }));
        customer.face = customer.head;   // 表情沿用 head 文字物件

        // 耐心條（頭頂上方，不隨轉向鏡射）
        const pBg = this.add.rectangle(0, -36, 32, 5, 0x0a1524).setOrigin(0.5).setStrokeStyle(1, 0x000000, 0.4);
        const pFg = this.add.rectangle(-16, -36, 32, 5, 0x2ecc71).setOrigin(0, 0.5);
        container.add([pBg, pFg]);
        customer.pFg = pFg;

        // 「想點餐」氣泡（入座後顯示，點完餐收起）
        customer.bubble = this.add.text(16, -34, '🍽️', { fontSize: '11px' })
            .setOrigin(0.5).setVisible(false);
        container.add(customer.bubble);

        this.setTableState(table, 'arriving');
        table.customer = customer;
        this.customers.push(customer);

        // 走到桌位左側入座（收腿代表坐下）
        const seatX = table.x - 40, seatY = table.y + 14;
        this._moveActor(customer, seatX, seatY, () => {
            if (customer.state !== 'arriving') return;   // 中途離開就不入座
            customer.state = 'seated';
            this.setTableState(table, 'seated');
            customer.legL.setVisible(false);
            customer.legR.setVisible(false);
            customer.fig.scaleX = 1;                     // 面向餐桌
            customer.bubble.setVisible(true);
            this.tweens.add({
                targets: customer.bubble, y: { from: -34, to: -38 },
                duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut',
            });
        });
    }

    updatePatience(delta) {
        for (const c of this.customers) {
            if (c.state !== 'seated') continue;
            c.patience = Math.max(0, c.patience - c.patienceRate * delta);
            c.pFg.width = 32 * c.patience;
            if      (c.patience > 0.6) { c.pFg.fillColor = 0x2ecc71; c.face.setText('😊'); }
            else if (c.patience > 0.3) { c.pFg.fillColor = 0xf39c12; c.face.setText('😐'); }
            else                       { c.pFg.fillColor = 0xe74c3c; c.face.setText('😠'); }
            if (c.patience <= 0) this.customerLeave(c, this._findTable(c.tableId), false);
        }
    }

    customerLeave(customer, table, paid) {
        if (customer.state === 'leaving') return;
        customer.state = 'leaving';
        this.setTableState(table, 'leaving');

        this.orderQueue  = this.orderQueue.filter(t => t !== table.id);
        this.readyOrders = this.readyOrders.filter(t => t !== table.id);

        // 清掉用餐/等待狀態的視覺
        if (customer._chewTween) { customer._chewTween.stop(); customer._chewTween = null; }
        customer.face.setScale(1);
        this.tweens.killTweensOf(customer.bubble);
        customer.bubble.setVisible(false);
        if (table.plate) { table.plate.destroy(); table.plate = null; }

        // 站起來（腿放回來）+ 表情：滿意 or 生氣
        customer.legL.setVisible(true);
        customer.legR.setVisible(true);
        customer.face.setText(paid ? '😊' : '😠');

        const exit = this._entryPoint();
        this._moveActor(customer, exit.x, exit.y, () => {
            this._killActorTweens(customer);
            customer.container.destroy();
            this.customers = this.customers.filter(c => c.id !== customer.id);
            table.customer = null;
            this.setTableState(table, 'empty');

            if (paid) {
                const seatMult = (table.seats || 2) / 2;   // 2人=×1, 4人=×2, 6人=×3
                const base = this.cfg.dishPrice * seatMult;
                const earned = Math.round((customer.isVIP || customer.isCritic) ? base * 3 : base);
                this.customersServed++;
                this.totalServed++;
                this.money   += earned;
                this.revenue += earned;
                this.totalRevenue += earned;

                // 經驗值 & 等級
                this.exp += Math.max(5, Math.round(earned / 4));
                this._checkLevelUp();

                const msg = customer.isVIP ? `👑 VIP! +$${earned}`
                    : customer.isCritic ? `🎩 美食評論家! +$${earned}`
                    : `+$${earned}`;
                this.floatText(table.x, table.y - 32, msg,
                    customer.isVIP ? '#ffd700' : customer.isCritic ? '#cfd8dc' : '#2ecc71');
            } else {
                this.floatText(table.x, table.y - 32, '客人不耐等候離去…', '#e74c3c');
            }
        });
    }

    // ─────────────────────────────────────────────────
    //  服務生系統
    // ─────────────────────────────────────────────────

    initWaiters() {
        for (let i = 0; i < this.cfg.waiterCount; i++) this.waiters.push(this.createWaiter(i));
    }

    createWaiter(id) {
        // 服務生待機位置（用餐區右下角）
        const WAITER_HOMES = this._waiterHomes();
        const home = WAITER_HOMES[id] || WAITER_HOMES[WAITER_HOMES.length - 1];
        const hx = home.x, hy = home.y;
        const container = this.add.container(hx, hy).setDepth(6);
        const shadow = this.add.ellipse(0, 14, 24, 8, 0x000000, 0.28);
        container.add(shadow);

        const waiter = { id, state:'idle', container, homeX:hx, homeY:hy, targetTableId:-1 };
        Object.assign(waiter, this._makeFigure(container, {
            bodyColor: 0x1f78c8, headEmoji: '🙂', legColor: 0x14283c,
        }));

        // 托盤（送餐時舉在頭上）
        waiter.tray = this.add.container(0, -32).setVisible(false);
        const trayPlate = this.add.ellipse(0, 4, 20, 7, 0xe8e8f0, 1);
        waiter.trayDish = this.add.text(0, -4, '🍲', { fontSize: '12px' }).setOrigin(0.5);
        waiter.tray.add([trayPlate, waiter.trayDish]);
        waiter.fig.add(waiter.tray);

        const lbl = this.add.text(0, 22, `服${id+1}`, {
            fontSize:'9px', color:'#8fc6ea', fontFamily: UI_FONT, fontStyle:'bold',
            stroke:'#06131f', strokeThickness:2,
        }).setOrigin(0.5);
        container.add(lbl);
        return waiter;
    }

    updateWaiters() {
        for (const w of this.waiters) {
            if (w.state !== 'idle') continue;
            const deliverId = this.readyOrders.find(tid =>
                !this.waiters.some(ow => ow.state === 'delivering' && ow.targetTableId === tid)
            );
            if (deliverId !== undefined) { this.waiterDeliver(w, deliverId); continue; }
            const orderTable = this.tables.find(t =>
                t.state === 'seated' && !this.waiters.some(ow => ow.targetTableId === t.id)
            );
            if (orderTable) this.waiterTakeOrder(w, orderTable);
        }
    }

    waiterTakeOrder(waiter, table) {
        waiter.state = 'taking_order';
        waiter.targetTableId = table.id;
        const wx = table.x + 40, wy = table.y + 18;
        this._moveActor(waiter, wx, wy, () => {
            if (table.state !== 'seated') { this.waiterGoHome(waiter); return; }
            this.setTableState(table, 'ordered');

            // 收起客人的點餐氣泡，服務生低頭記單
            if (table.customer && table.customer.bubble) {
                this.tweens.killTweensOf(table.customer.bubble);
                table.customer.bubble.setVisible(false);
            }
            waiter.fig.scaleX = -1;   // 面向客人
            const pad = this.add.text(waiter.container.x, waiter.container.y - 36, '📝', { fontSize: '13px' })
                .setOrigin(0.5).setDepth(7);
            this.tweens.add({
                targets: pad, angle: { from: -8, to: 8 },
                duration: 160, yoyo: true, repeat: 2, ease: 'Sine.easeInOut',
            });
            this.tweens.add({
                targets: pad, y: pad.y - 8, alpha: 0,
                delay: 520, duration: 240,
                onComplete: () => pad.destroy(),
            });

            this.time.delayedCall(700, () => {
                this._moveActor(waiter, this.COUNTER_X, this.COUNTER_Y, () => {
                    this.orderQueue.push(table.id);
                    this.setTableState(table, 'cooking');
                    this.waiterGoHome(waiter);
                });
            });
        });
    }

    waiterDeliver(waiter, tableId) {
        const table = this._findTable(tableId);
        if (!table || !table.customer || table.customer.state === 'leaving') {
            this.readyOrders = this.readyOrders.filter(t => t !== tableId);
            return;
        }
        waiter.state = 'delivering';
        waiter.targetTableId = tableId;
        this.readyOrders = this.readyOrders.filter(t => t !== tableId);

        // 先到出菜台取餐，端起托盤再走到桌邊
        this._moveActor(waiter, this.COUNTER_X, this.COUNTER_Y, () => {
            this.time.delayedCall(400, () => {
                waiter.trayDish.setText(this._randomDishIcon());
                waiter.tray.setVisible(true);
                const dx = table.x + 40, dy = table.y + 18;
                this._moveActor(waiter, dx, dy, () => {
                    waiter.tray.setVisible(false);
                    if (table.customer && table.customer.state !== 'leaving') {
                        this._serveFood(table);
                    }
                    this.waiterGoHome(waiter);
                });
            });
        });
    }

    // 上菜：桌上放餐點、客人開始用餐（咀嚼動畫）
    _serveFood(table) {
        const customer = table.customer;
        this.setTableState(table, 'eating');
        customer.state = 'eating';
        customer.face.setText('😋');
        customer.pFg.width = 32;

        // 桌上的餐點（彈跳出現）
        if (table.plate) table.plate.destroy();
        table.plate = this.add.text(table.x, table.y - 26, this._randomDishIcon(), { fontSize: '15px' })
            .setOrigin(0.5).setDepth(3).setScale(0);
        this.tweens.add({
            targets: table.plate, scaleX: 1, scaleY: 1,
            duration: 260, ease: 'Back.easeOut',
        });

        // 咀嚼動畫（表情微微鼓動）
        customer._chewTween = this.tweens.add({
            targets: customer.face, scaleX: 1.15, scaleY: 0.85,
            duration: 240, yoyo: true, repeat: -1, ease: 'Sine.easeInOut',
        });

        this.time.delayedCall(this.cfg.eatTime, () => {
            if (table.customer && table.customer.state === 'eating')
                this.customerLeave(table.customer, table, true);
        });
    }

    waiterGoHome(waiter) {
        waiter.state = 'returning';
        this._moveActor(waiter, waiter.homeX, waiter.homeY, () => {
            waiter.state = 'idle';
            waiter.targetTableId = -1;
            waiter.fig.scaleX = 1;
        });
    }

    walkTime(container, tx, ty) {
        const dx = tx - container.x, dy = ty - container.y;
        return Math.max(350, Math.sqrt(dx * dx + dy * dy) * this.cfg.walkSpeedMult);
    }

    // ─────────────────────────────────────────────────
    //  小人偶系統（頭 + 身體 + 雙腿，含走路/工作動畫）
    // ─────────────────────────────────────────────────

    _actorTexture(key, w, h, draw) {
        if (!this.textures.exists(key)) {
            const g = this.make.graphics({ add: false });
            draw(g);
            g.generateTexture(key, w, h);
            g.destroy();
        }
        return key;
    }

    _bodyTexKey(color) {
        return this._actorTexture(`body_${color}`, 18, 16, (g) => {
            g.fillStyle(color, 1);
            g.fillRoundedRect(0, 0, 18, 16, 7);
            g.fillStyle(0xffffff, 0.22);
            g.fillRoundedRect(0, 0, 18, 8, { tl: 7, tr: 7, bl: 3, br: 3 });
            g.lineStyle(1, 0x000000, 0.28);
            g.strokeRoundedRect(0, 0, 18, 16, 7);
        });
    }

    _legTexKey(color) {
        return this._actorTexture(`leg_${color}`, 5, 9, (g) => {
            g.fillStyle(color, 1);
            g.fillRoundedRect(0, 0, 5, 9, 2.5);
        });
    }

    // 建立小人偶並掛進 container；回傳各部件（呼叫端 Object.assign 到 actor 上）
    _makeFigure(container, { bodyColor, headEmoji, legColor = 0x2a2a3a, accessory = null }) {
        const fig  = this.add.container(0, 0);
        const legL = this.add.image(-4, 4, this._legTexKey(legColor)).setOrigin(0.5, 0.1);
        const legR = this.add.image(4, 4, this._legTexKey(legColor)).setOrigin(0.5, 0.1);
        const body = this.add.image(0, -1, this._bodyTexKey(bodyColor));
        const head = this.add.text(0, -17, headEmoji, { fontSize: '16px' }).setOrigin(0.5);
        fig.add([legL, legR, body, head]);
        let acc = null;
        if (accessory) {
            acc = this.add.text(0, -29, accessory, { fontSize: '11px' }).setOrigin(0.5);
            fig.add(acc);
        }
        container.add(fig);
        // 呼吸感（隨機相位，讓群體不同步）
        this.tweens.add({
            targets: fig, scaleY: 1.045,
            duration: 750 + Math.random() * 500,
            yoyo: true, repeat: -1, ease: 'Sine.easeInOut',
        });
        return { fig, legL, legR, body, head, acc };
    }

    _startWalkAnim(actor) {
        if (actor._walkTweens) return;
        actor._walkTweens = [
            this.tweens.add({ targets: actor.legL, angle: { from: -24, to: 24 }, duration: 150, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }),
            this.tweens.add({ targets: actor.legR, angle: { from: 24, to: -24 }, duration: 150, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }),
            this.tweens.add({ targets: actor.body, y: { from: -1, to: -2.6 },   duration: 150, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }),
            this.tweens.add({ targets: actor.head, y: { from: -17, to: -18.6 }, duration: 150, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }),
        ];
    }

    _stopWalkAnim(actor) {
        if (!actor._walkTweens) return;
        actor._walkTweens.forEach(t => t.stop());
        actor._walkTweens = null;
        actor.legL.setAngle(0);
        actor.legR.setAngle(0);
        actor.body.y = -1;
        actor.head.y = -17;
    }

    // 帶走路動畫的移動（自動面向行進方向）
    _moveActor(actor, tx, ty, onComplete) {
        const c = actor.container;
        if (Math.abs(tx - c.x) > 4) actor.fig.scaleX = (tx < c.x ? -1 : 1);
        this._startWalkAnim(actor);
        this.tweens.add({
            targets: c, x: tx, y: ty,
            duration: this.walkTime(c, tx, ty), ease: 'Linear',
            onComplete: () => {
                this._stopWalkAnim(actor);
                if (onComplete) onComplete();
            },
        });
    }

    // 銷毀角色前清乾淨所有動畫
    _killActorTweens(actor) {
        this.tweens.killTweensOf([actor.fig, actor.legL, actor.legR, actor.body, actor.head, actor.container]);
        if (actor.acc) this.tweens.killTweensOf(actor.acc);
    }

    // ── 烹飪動畫：平底鍋翻炒 + 蒸氣 ─────────────────────
    _puffSteam(x, y) {
        for (let i = 0; i < 2; i++) {
            const s = this.add.circle(x + (Math.random() * 12 - 6), y - i * 5, 2.5 + Math.random() * 1.5, 0xffffff, 0.42).setDepth(7);
            this.tweens.add({
                targets: s, y: s.y - 24 - Math.random() * 8, alpha: 0,
                scaleX: 2, scaleY: 2,
                duration: 900 + Math.random() * 300, ease: 'Sine.easeOut',
                onComplete: () => s.destroy(),
            });
        }
    }

    _startCookAnim(chef) {
        chef.pan.setVisible(true);
        chef._panTween = this.tweens.add({
            targets: chef.pan, angle: { from: -16, to: 10 }, y: { from: -4, to: -7 },
            duration: 190, yoyo: true, repeat: -1, ease: 'Sine.easeInOut',
        });
        chef._steamEvt = this.time.addEvent({
            delay: 420, loop: true,
            callback: () => this._puffSteam(chef.container.x + 13, chef.container.y - 16),
        });
    }

    _stopCookAnim(chef) {
        if (chef._panTween) { chef._panTween.stop(); chef._panTween = null; }
        if (chef._steamEvt) { chef._steamEvt.remove(); chef._steamEvt = null; }
        chef.pan.setVisible(false).setAngle(0);
        chef.pan.y = -4;
    }

    // 依店型隨機挑一個餐點圖示（托盤/桌上餐點用）
    _randomDishIcon() {
        const pool = (this.allowedCategories || [])
            .map(c => (typeof DISHES !== 'undefined' && DISHES[c] && DISHES[c].icon) ? DISHES[c].icon : null)
            .filter(Boolean);
        const list = pool.length ? pool : ['🍜', '🍛', '🍲', '🍱', '🥘'];
        return list[Math.floor(Math.random() * list.length)];
    }

    // ─────────────────────────────────────────────────
    //  廚師系統
    // ─────────────────────────────────────────────────

    initChefs() {
        for (let i = 0; i < this.cfg.chefCount; i++) this.chefs.push(this.createChef(i));
    }

    createChef(id) {
        // 廚師站在廚房爐具旁
        const CHEF_POS = [
            this.toIso(1, 3),
            this.toIso(2, 4),
            this.toIso(1, 5),
        ];
        const pos = CHEF_POS[id] || this.toIso(1, 3 + id);
        const x = pos.x, y = pos.y - 16;
        const container = this.add.container(x, y).setDepth(6);
        const shadow = this.add.ellipse(0, 14, 24, 8, 0x000000, 0.28);
        container.add(shadow);

        const chef = { id, state:'idle', container, currentOrder:null, cookStart:0 };
        Object.assign(chef, this._makeFigure(container, {
            bodyColor: 0xf2f2f6, headEmoji: '👨‍🍳', legColor: 0x3a3a4a,
        }));

        // 平底鍋（烹飪時才顯示，隨轉向鏡射）
        chef.pan = this.add.text(12, -4, '🍳', { fontSize: '13px' })
            .setOrigin(0.5).setVisible(false);
        chef.fig.add(chef.pan);

        const lbl = this.add.text(0, 22, `廚${id+1}`, {
            fontSize:'9px', color:'#e8d8c0', fontFamily: UI_FONT, fontStyle:'bold',
            stroke:'#1a1208', strokeThickness:2,
        }).setOrigin(0.5);
        const barBg = this.add.rectangle(0, 34, 46, 7, 0x0a1524).setOrigin(0.5).setStrokeStyle(1, 0x000000, 0.4);
        const barFg = this.add.rectangle(-23, 34, 0, 7, 0xf5b840).setOrigin(0, 0.5);
        container.add([lbl, barBg, barFg]);
        chef.barFg = barFg;
        return chef;
    }

    updateChefs(delta) {
        for (const chef of this.chefs) {
            if (chef.state === 'idle' && this.orderQueue.length > 0) {
                const nextOrder = this.orderQueue.find(tid =>
                    !this.chefs.some(c => c.currentOrder === tid && c.state === 'cooking')
                );
                if (nextOrder !== undefined) {
                    this.orderQueue = this.orderQueue.filter(t => t !== nextOrder);
                    chef.state = 'cooking';
                    chef.currentOrder = nextOrder;
                    chef.cookStart = this.time.now;
                    chef.barFg.width = 0;
                    this._startCookAnim(chef);
                    this.floatText(chef.container.x, chef.container.y - 40, '開始烹飪!', '#f39c12');
                }
            }
            if (chef.state === 'cooking') {
                const progress = Math.min(1, (this.time.now - chef.cookStart) / this.cfg.cookTime);
                chef.barFg.width = 46 * progress;
                if (progress >= 1) {
                    const table = this._findTable(chef.currentOrder);
                    if (table && table.customer && table.state === 'cooking') {
                        this.readyOrders.push(chef.currentOrder);
                        this.setTableState(table, 'food_ready');
                        this.floatText(chef.container.x, chef.container.y - 40, '完成! 🍽️', '#27ae60');
                    }
                    this._stopCookAnim(chef);
                    chef.state = 'idle'; chef.currentOrder = null; chef.barFg.width = 0;
                }
            }
        }
    }

    // ─────────────────────────────────────────────────
    //  每日計時系統
    // ─────────────────────────────────────────────────

    initDayTimer() {
        this.dayTicker = this.time.addEvent({
            delay: 1000, callback: this.onDayTick, callbackScope: this, loop: true,
        });
    }

    onDayTick() {
        if (this.dayEnded) return;
        this.dayTimeLeft -= 1000;
        if (this.dayTimeLeft <= 0) { this.dayTimeLeft = 0; this.endDay(); }
    }

    endDay() {
        if (this.dayEnded) return;
        this.dayEnded = true;
        const salary = this._staffSalary();
        this.money -= salary;
        this._saveGame();
        this.time.delayedCall(600, () => {
            this.scene.launch('DayEndScene', {
                day: this.day, revenue: this.revenue, salary,
                profit: this.revenue - salary,
                customersServed: this.customersServed,
                totalServed: this.totalServed, money: this.money,
                city: this.cityData, shopType: this.shopType,
            });
        });
    }

    startNewDay() {
        this.day++;
        this.revenue = 0; this.customersServed = 0;
        this.dayTimeLeft = this.dayDuration; this.dayEnded = false;

        this.spawnTimer.remove();
        this.spawnTimer = this.time.addEvent({
            delay: this.cfg.spawnInterval, callback: this.trySpawnCustomer,
            callbackScope: this, loop: true,
        });
        this.dayTicker.remove();
        this.initDayTimer();
        this.time.delayedCall(3000, this.trySpawnCustomer, [], this);
        this._saveGame();
    }

    initPassiveIncomeTimer() {
        this.passiveTimer = this.time.addEvent({
            delay: 30000,
            callback: () => {
                if (this.cfg.passiveIncome > 0 && !this.dayEnded) {
                    this.money += this.cfg.passiveIncome;
                    this.revenue += this.cfg.passiveIncome;
                    this.floatText(260, 160, `🛵 +$${this.cfg.passiveIncome} 外賣`, '#3498db');
                }
            },
            callbackScope: this, loop: true,
        });
    }

    // ─────────────────────────────────────────────────
    //  HUD
    // ─────────────────────────────────────────────────

    drawHUD() {
        const g = this.add.graphics().setDepth(10);
        g.fillGradientStyle(0x13223c, 0x13223c, 0x0a1424, 0x0a1424, 0.97);
        g.fillRect(0, 0, 900, 68);
        g.lineStyle(1, 0x2c4a6e, 0.9);
        g.lineBetween(0, 68, 900, 68);

        // 資訊圓角小卡
        const chip = (x, y, w, h) => {
            g.fillStyle(0x0a1524, 0.85);
            g.fillRoundedRect(x, y, w, h, h / 2);
            g.lineStyle(1, 0x2c4a6e, 0.6);
            g.strokeRoundedRect(x, y, w, h, h / 2);
        };
        chip(10, 7, 160, 26);    // 金錢
        chip(178, 7, 92, 26);    // 今日客數
        chip(278, 7, 130, 26);   // 營收
        chip(416, 7, 64, 26);    // 天數
        chip(488, 7, 74, 26);    // 倒數時間

        this.moneyText = this.add.text(26, 20, '💰 $500', TXT(14, THEME.goldStr, {
            fontStyle: 'bold',
        })).setOrigin(0, 0.5).setDepth(11);

        this.servedText = this.add.text(192, 20, '今日 0 位', TXT(11.5, THEME.inkSoft)).setOrigin(0, 0.5).setDepth(11);

        this.revenueText = this.add.text(292, 20, '營收 $0', TXT(11.5, THEME.greenStr)).setOrigin(0, 0.5).setDepth(11);

        this.dayText = this.add.text(448, 20, '第 1 天', TXT(11.5, '#f0a95a', {
            fontStyle: 'bold',
        })).setOrigin(0.5).setDepth(11);

        this.timerText = this.add.text(500, 20, '⏱ 3:00', TXT(12.5, THEME.ink, {
            fontStyle: 'bold',
        })).setOrigin(0, 0.5).setDepth(11);

        // ── 第二列：等級徽章 + 經驗條 + 繁榮度 ─────────────
        g.fillStyle(0xf5b840, 1);
        g.fillRoundedRect(10, 40, 52, 20, 10);
        g.fillStyle(0xffffff, 0.2);
        g.fillRoundedRect(10, 40, 52, 9, { tl: 10, tr: 10, bl: 0, br: 0 });
        this.levelText = this.add.text(36, 50, 'Lv.1', TXT(11, '#231a05', {
            fontStyle: 'bold',
        })).setOrigin(0.5).setDepth(11);

        // 經驗值進度條
        g.fillStyle(0x0a1524, 0.85);
        g.fillRoundedRect(70, 44, 140, 12, 6);
        g.lineStyle(1, 0x2c4a6e, 0.6);
        g.strokeRoundedRect(70, 44, 140, 12, 6);
        this.expBarFg   = this.add.graphics().setDepth(11);
        this._expBarVal = -1;

        this.expText = this.add.text(218, 50, '0/150 EXP', TXT(10, THEME.inkMute)).setOrigin(0, 0.5).setDepth(11);

        this.prosperityText = this.add.text(330, 50, '🏙 繁榮度 0', TXT(11.5, '#4fc3f7', {
            fontStyle: 'bold',
        })).setOrigin(0, 0.5).setDepth(11);

        // 店鋪識別（城市 + 店型）
        if (this.cityData && this.shopType) {
            this.add.text(890, 50, `${this.cityData.flag} ${this.cityData.name} · ${this.shopType.icon} ${this.shopType.name}`,
                TXT(11, THEME.inkMute, { fontStyle: 'bold' })).setOrigin(1, 0.5).setDepth(11);
        }

        // ── 五個操作按鈕（人事 / 研究 / 裝潢 / 存檔 / 地圖）──
        const mkBtn = (cx, w, fill, label, action) => {
            const c = this.add.container(cx, 20).setDepth(11);
            const bgG = this.add.graphics();
            const draw = (col) => {
                bgG.clear();
                bgG.fillStyle(0x000000, 0.3);
                bgG.fillRoundedRect(-w/2 + 1, -13 + 2, w, 26, 9);
                bgG.fillStyle(col, 1);
                bgG.fillRoundedRect(-w/2, -13, w, 26, 9);
                bgG.fillStyle(0xffffff, 0.14);
                bgG.fillRoundedRect(-w/2, -13, w, 11, { tl: 9, tr: 9, bl: 0, br: 0 });
                bgG.lineStyle(1, Phaser.Display.Color.ValueToColor(col).lighten(20).color, 0.7);
                bgG.strokeRoundedRect(-w/2, -13, w, 26, 9);
            };
            draw(fill);
            const t = this.add.text(0, 0, label, TXT(10.5, '#f2f7fd', {
                fontStyle: 'bold',
            })).setOrigin(0.5);
            c.add([bgG, t]);
            c.setSize(w, 26).setInteractive({ useHandCursor: true });
            const hov = Phaser.Display.Color.ValueToColor(fill).lighten(14).color;
            c.on('pointerover', () => draw(hov));
            c.on('pointerout',  () => draw(fill));
            c.on('pointerdown', action);
        };

        mkBtn(588, 58, 0x3949ab, '👥 人事', () => this.openStaffPanel());
        mkBtn(650, 58, 0x7b3fb8, '🔬 研究', () => this.openDishMenuPanel());
        mkBtn(712, 58, 0xb06a12, '🛠 裝潢', () => this.openDecorPanel());
        mkBtn(774, 58, 0x2e7d4f, '💾 存檔', () => { this._saveGame(); this.floatText(450, 270, '存檔成功!', '#27ae60'); });
        mkBtn(840, 64, 0x5d4a3f, '🏙 街道', () => {
            this._saveGame();
            this.scene.stop('DayEndScene');
            this.scene.stop();
            if (this.cityData) this.scene.start('CityStreetScene', { city: this.cityData, totalMoney: this.money });
            else               this.scene.start('WorldMapScene');
        });
    }

    updateHUD() {
        const fmt = (n) => n.toLocaleString('en-US');
        this.moneyText.setText(`💰 $${fmt(this.money)}`);
        this.servedText.setText(`今日 ${this.customersServed} 位`);
        this.revenueText.setText(`營收 $${fmt(this.revenue)}`);
        this.dayText.setText(`第 ${this.day} 天`);
        const mins = Math.floor(this.dayTimeLeft / 60000);
        const secs = Math.floor((this.dayTimeLeft % 60000) / 1000);
        this.timerText.setText(`⏱ ${mins}:${secs.toString().padStart(2,'0')}`);
        if      (this.dayTimeLeft < 30000) this.timerText.setColor('#ef6c62');
        else if (this.dayTimeLeft < 60000) this.timerText.setColor('#f5b840');
        else                               this.timerText.setColor('#eef4fb');

        this.levelText.setText(`Lv.${this.level}`);
        const nextReq = xpReqForLevel(this.level + 1);
        if (this.level + 1 > 10 && this.prosperity < prosperityReqForLevel(this.level + 1) && this.exp >= nextReq) {
            this.expText.setText(`已達上限，需繁榮度 ${prosperityReqForLevel(this.level + 1)}`).setColor('#e57373');
        } else {
            this.expText.setText(`${this.exp}/${nextReq} EXP`).setColor('#7d94ad');
        }
        this.prosperityText.setText(`🏙 繁榮度 ${this.prosperity}`);

        // 經驗值進度條（值有變才重繪）
        const prevReq = xpReqForLevel(this.level);
        const ratio = nextReq > prevReq
            ? Phaser.Math.Clamp((this.exp - prevReq) / (nextReq - prevReq), 0, 1)
            : 1;
        const barVal = Math.round(ratio * 140);
        if (barVal !== this._expBarVal) {
            this._expBarVal = barVal;
            this.expBarFg.clear();
            if (barVal > 4) {
                this.expBarFg.fillStyle(0x4fc3f7, 1);
                this.expBarFg.fillRoundedRect(71, 45, barVal - 2, 10, 5);
                this.expBarFg.fillStyle(0xffffff, 0.25);
                this.expBarFg.fillRoundedRect(71, 45, barVal - 2, 5, { tl: 5, tr: 5, bl: 0, br: 0 });
            }
        }
    }

    // ─────────────────────────────────────────────────
    //  升級面板
    // ─────────────────────────────────────────────────

    drawUpgradePanel() {
        const py = 496;
        const g  = this.add.graphics().setDepth(10);
        g.fillGradientStyle(0x0e1c32, 0x0e1c32, 0x0a1424, 0x0a1424, 0.98);
        g.fillRect(0, py, 900, 144);
        g.lineStyle(1, 0x2c4a6e, 0.9);
        g.lineBetween(0, py, 900, py);

        this.add.text(8, py + 4,  '⚙ 基礎升級', TXT(11, THEME.goldStr, { fontStyle:'bold' })).setDepth(11);
        this.add.text(8, py + 76, '✨ 進階升級', TXT(11, '#b98cf5', { fontStyle:'bold' })).setDepth(11);

        const basic = [
            { key:'waiter', label:'僱服務生', desc:'+1 服務生',  cost:300, icon:'🧑' },
            { key:'chef',   label:'僱廚師',   desc:'+1 廚師',    cost:300, icon:'👨‍🍳' },
            { key:'speed',  label:'升級廚房', desc:'烹飪-20%',  cost:250, icon:'⚡' },
            { key:'price',  label:'精緻菜單', desc:'+$20/客',   cost:400, icon:'📋' },
            { key:'ads',    label:'廣告宣傳', desc:'客人更多',  cost:200, icon:'📢' },
        ];

        const advanced = [
            { key:'ac',       label:'冷氣空調', desc:'耐心 +25%',  cost:300, icon:'❄️',  oneTime:true },
            { key:'music',    label:'背景音樂', desc:'耐心 +15%',  cost:200, icon:'🎵',  oneTime:true },
            { key:'training', label:'服務培訓', desc:'移速 +25%',  cost:400, icon:'🏃',  oneTime:true },
            { key:'premium',  label:'頂級菜單', desc:'+$40/客',    cost:500, icon:'⭐',  oneTime:true },
            { key:'delivery', label:'外賣服務', desc:'$40/30秒',   cost:450, icon:'🛵',  oneTime:true },
            { key:'vip',      label:'VIP 包廂', desc:'貴賓 3倍收', cost:800, icon:'👑',  oneTime:true },
        ];

        basic.forEach((upg, i)    => this.createUpgradeBtn(2 + i * 150, py + 16, upg, false));
        advanced.forEach((upg, i) => this.createUpgradeBtn(2 + i * 150, py + 88, upg, true));
    }

    createUpgradeBtn(x, y, upg, advanced) {
        const w = 146, h = 56;
        const accent = advanced ? 0x8a5cf5 : 0x3d8bfd;

        const bgG = this.add.graphics().setDepth(11);
        const cx = x + w / 2, cy = y + h / 2;
        const drawCard = (state) => {   // state: 'normal' | 'hover' | 'bought'
            bgG.clear();
            bgG.fillStyle(0x000000, 0.3);
            bgG.fillRoundedRect(x + 2, y + 3, w, h, 10);
            bgG.fillStyle(state === 'bought' ? 0x0c1526 : (state === 'hover' ? 0x24365a : 0x172742), 1);
            bgG.fillRoundedRect(x, y, w, h, 10);
            if (state !== 'bought') {
                bgG.fillStyle(0xffffff, 0.04);
                bgG.fillRoundedRect(x, y, w, 14, { tl: 10, tr: 10, bl: 0, br: 0 });
            }
            bgG.lineStyle(1, state === 'bought' ? 0x22344e : accent, state === 'hover' ? 1 : 0.5);
            bgG.strokeRoundedRect(x, y, w, h, 10);
        };
        drawCard('normal');

        const hit = this.add.rectangle(cx, cy, w, h, 0x000000, 0)
            .setInteractive({ useHandCursor: true }).setDepth(11);

        this.add.text(x + 10, y + 7,  upg.icon,  { fontSize:'14px' }).setDepth(12);
        this.add.text(x + 32, y + 5,  upg.label, TXT(11, THEME.ink,     { fontStyle:'bold' })).setDepth(12);
        this.add.text(x + 32, y + 21, upg.desc,  TXT(9.5, THEME.inkMute)).setDepth(12);

        const costTxt = this.add.text(x + 10, y + 38, `💰 $${upg.cost}`, TXT(10.5, THEME.goldStr, {
            fontStyle: 'bold',
        })).setDepth(12);

        if (upg.oneTime) {
            upg._bg = { drawCard }; upg._costTxt = costTxt;
            if (this.upgrades[upg.key]) this._markBought(upg._bg, costTxt);
        }

        hit.on('pointerover', () => { if (!this.upgrades[upg.key]) drawCard('hover'); });
        hit.on('pointerout',  () => { if (!this.upgrades[upg.key]) drawCard('normal'); });
        hit.on('pointerdown', () => this.buyUpgrade(upg));
    }

    _markBought(bg, costTxt) {
        bg.drawCard('bought');
        costTxt.setText('✅ 已升級').setColor('#5a7086');
    }

    buyUpgrade(upg) {
        if (upg.oneTime && this.upgrades[upg.key]) {
            this.floatText(450, 260, '此升級已購買!', '#e74c3c'); return;
        }
        if (this.money < upg.cost) {
            this.floatText(450, 260, '金錢不足!', '#e74c3c'); return;
        }
        this.money -= upg.cost;

        switch (upg.key) {
            case 'waiter':
                if (this.cfg.waiterCount >= 3) {
                    this.money += upg.cost; this.floatText(450, 260, '服務生已達上限 (3)!', '#e74c3c'); return;
                }
                this.cfg.waiterCount++;
                this.waiters.push(this.createWaiter(this.waiters.length));
                this._syncStaffWithCfg();
                this.floatText(450, 260, '新服務生加入!', '#3498db'); break;

            case 'chef':
                if (this.cfg.chefCount >= 3) {
                    this.money += upg.cost; this.floatText(450, 260, '廚師已達上限 (3)!', '#e74c3c'); return;
                }
                this.cfg.chefCount++;
                this.chefs.push(this.createChef(this.chefs.length));
                this._syncStaffWithCfg();
                this.floatText(450, 260, '新廚師加入!', '#f39c12'); break;

            case 'speed':
                this.cfg.cookTime = Math.max(2500, this.cfg.cookTime * 0.8);
                this.floatText(450, 260, '廚房效率提升!', '#f39c12'); break;

            case 'price':
                this.cfg.dishPrice += 20;
                this.floatText(450, 260, `菜單升級! 每客 $${this.cfg.dishPrice}`, '#2ecc71'); break;

            case 'ads':
                this.cfg.spawnInterval = Math.max(5000, this.cfg.spawnInterval * 0.75);
                this._resetSpawnTimer();
                this.floatText(450, 260, '廣告奏效，客人增加!', '#3498db'); break;

            case 'ac':
                this.upgrades.ac = true;
                this.cfg.patienceMod *= 0.75;
                this.customers.forEach(c => { c.patienceRate = (1/28000) * this.cfg.patienceMod; });
                this._markBought(upg._bg, upg._costTxt);
                this.floatText(450, 260, '冷氣開了! 客人更有耐心!', '#00bcd4'); break;

            case 'music':
                this.upgrades.music = true;
                this.cfg.patienceMod *= 0.85;
                this.customers.forEach(c => { c.patienceRate = (1/28000) * this.cfg.patienceMod; });
                this._markBought(upg._bg, upg._costTxt);
                this.floatText(450, 260, '音樂響起! 氣氛更好!', '#a855f7'); break;

            case 'training':
                this.upgrades.training = true;
                this.cfg.walkSpeedMult *= 0.75;
                this._markBought(upg._bg, upg._costTxt);
                this.floatText(450, 260, '培訓完成! 服務更迅速!', '#f39c12'); break;

            case 'premium':
                this.upgrades.premium = true;
                this.cfg.dishPrice += 40;
                this._markBought(upg._bg, upg._costTxt);
                this.floatText(450, 260, `頂級菜單上線! 每客 $${this.cfg.dishPrice}`, '#f1c40f'); break;

            case 'delivery':
                this.upgrades.delivery = true;
                this.cfg.passiveIncome += 40;
                this._markBought(upg._bg, upg._costTxt);
                this.floatText(450, 260, '外賣服務開通! 每30秒 +$40', '#3498db'); break;

            case 'vip':
                this.upgrades.vip = true;
                this.cfg.vipEnabled = true;
                this._markBought(upg._bg, upg._costTxt);
                this.floatText(450, 260, 'VIP 包廂開放! 貴賓光臨 3倍收益!', '#ffd700'); break;
        }
        this._saveGame();
    }

    // ─────────────────────────────────────────────────
    //  菜品研究面板（公開介面）
    // ─────────────────────────────────────────────────

    openDishMenuPanel() {
        this.dishPanel.open(this._dishPanelState);
    }

    closeDishMenuPanel() {
        this.dishPanel.close();
    }

    // ─────────────────────────────────────────────────
    //  人事系統
    // ─────────────────────────────────────────────────

    openStaffPanel() {
        this.staffPanel.open(this._staffPanelState);
    }

    closeStaffPanel() {
        this.staffPanel.close();
    }

    // 讓 staff 陣列與現有 waiterCount/chefCount 同步（初始化用）
    _syncStaffWithCfg() {
        while (this.staff.chef.length < this.cfg.chefCount) {
            this.staff.chef.push(this._createStaffProfile('chef'));
        }
        while (this.staff.waiter.length < this.cfg.waiterCount) {
            this.staff.waiter.push(this._createStaffProfile('waiter'));
        }
    }

    _createStaffProfile(type) {
        const names = STAFF_NAMES[type];
        const used  = this.staff[type].map(s => s.name);
        const avail = names.filter(n => !used.includes(n));
        const name  = avail.length ? avail[Math.floor(Math.random() * avail.length)]
                                   : `${STAFF_CONFIG[type].label}${this.staff[type].length + 1}`;

        const skills = {};
        STAFF_CONFIG[type].skills.forEach(sk => { skills[sk.key] = 0; });

        const profile = {
            id:          `staff_${++this._staffIdCounter}`,
            type,
            name,
            skills,
            specialties: [],
        };

        // 廚師：隨機產生 0–2 項擅長菜色並立即套用加成
        if (type === 'chef') {
            const shuffled = [...CATEGORY_KEYS].sort(() => Math.random() - 0.5);
            const count    = Math.floor(Math.random() * 3); // 0、1 或 2
            profile.specialties = shuffled.slice(0, count);
            profile.specialties.forEach(() => {
                this._applyStaffEffect({ type: 'price', add: SPECIALTY_BONUS });
            });
        }

        return profile;
    }

    // 雇用新員工（by staff panel）
    hireStaff(type) {
        const cfg = STAFF_CONFIG[type];
        if (this.staff[type].length >= this._staffCap(type)) {
            this.floatText(450, 300, `${cfg.label}已達上限!`, '#e74c3c'); return;
        }
        if (this.money < cfg.hireCost) {
            this.floatText(450, 300, '💰 金錢不足!', '#e74c3c'); return;
        }
        this.money -= cfg.hireCost;

        const profile = this._createStaffProfile(type);
        this.staff[type].push(profile);

        // 同步視覺實體
        if (type === 'chef') {
            this.cfg.chefCount++;
            this.chefs.push(this.createChef(this.chefs.length));
        } else if (type === 'waiter') {
            this.cfg.waiterCount++;
            this.waiters.push(this.createWaiter(this.waiters.length));
        }
        // cashier 無視覺實體，僅統計用

        this.floatText(450, 300,
            `${cfg.icon} ${profile.name} 加入餐廳!`, cfg.textColor);
        this._saveGame();
        this.staffPanel._rebuild();
    }

    // 升級技能
    upgradeStaffSkill(staffId, skillKey) {
        const staff = this._findStaff(staffId);
        if (!staff) return;

        const cfg        = STAFF_CONFIG[staff.type];
        const currentLv  = staff.skills[skillKey];
        const maxLv      = cfg.skills.find(s => s.key === skillKey).maxLv;
        if (currentLv >= maxLv) return;

        const cost = SKILL_UPGRADE_COSTS[currentLv];
        if (this.money < cost) {
            this.floatText(450, 300, '💰 金錢不足!', '#e74c3c'); return;
        }
        this.money -= cost;
        staff.skills[skillKey] = currentLv + 1;

        // 套用效果
        const effect = cfg.effects[skillKey][currentLv];
        this._applyStaffEffect(effect);

        const skillName = cfg.skills.find(s => s.key === skillKey).name;
        this.floatText(450, 300,
            `${staff.name} ${skillName} → Lv${currentLv + 1}!`, cfg.textColor);

        this._saveGame();
        this.staffPanel._rebuild();
    }

    // 廚師擅長菜色
    assignChefSpecialty(staffId, catKey) {
        const staff = this._findStaff(staffId);
        if (!staff || staff.type !== 'chef') return;
        if (staff.specialties.includes(catKey)) return;
        if (staff.specialties.length >= 2) return;

        if (this.money < SPECIALTY_COST) {
            this.floatText(450, 300, '💰 金錢不足!', '#e74c3c'); return;
        }
        this.money -= SPECIALTY_COST;
        staff.specialties.push(catKey);

        // 套用效果
        this._applyStaffEffect({ type: 'price', add: SPECIALTY_BONUS });

        const catName = DISHES[catKey].label;
        this.floatText(450, 300,
            `${staff.name} 擅長 ${DISHES[catKey].icon}${catName}! 菜價 +$${SPECIALTY_BONUS}`, '#f39c12');

        this._saveGame();
        this.staffPanel._rebuild();
    }

    // 套用人事效果到 cfg
    _applyStaffEffect(effect) {
        switch (effect.type) {
            case 'cookTime':
                this.cfg.cookTime = Math.max(1000, this.cfg.cookTime * effect.mul);
                break;
            case 'patience':
                this.cfg.patienceMod = Math.max(0.15, this.cfg.patienceMod * effect.mul);
                this.customers.forEach(c => { c.patienceRate = (1/28000) * this.cfg.patienceMod; });
                break;
            case 'price':
                this.cfg.dishPrice += effect.add;
                break;
            case 'walkSpeed':
                this.cfg.walkSpeedMult = Math.max(1.0, this.cfg.walkSpeedMult * effect.mul);
                break;
            case 'spawn':
                this.cfg.spawnInterval = Math.max(3000, this.cfg.spawnInterval * effect.mul);
                this._resetSpawnTimer();
                break;
            case 'vipChance':
                this.cfg.vipChance = Math.min(0.70, this.cfg.vipChance + effect.add);
                break;
        }
    }

    _resetSpawnTimer() {
        if (!this.spawnTimer) return;
        this.spawnTimer.remove();
        this.spawnTimer = this.time.addEvent({
            delay: this.cfg.spawnInterval, callback: this.trySpawnCustomer,
            callbackScope: this, loop: true,
        });
    }

    // 計算全體薪資（含廚師/服務員/櫃台）
    _staffSalary() {
        return STAFF_TYPE_KEYS.reduce((sum, type) => {
            return sum + this.staff[type].length * STAFF_CONFIG[type].salary;
        }, 0);
    }

    _findStaff(staffId) {
        for (const type of STAFF_TYPE_KEYS) {
            const s = this.staff[type].find(st => st.id === staffId);
            if (s) return s;
        }
        return null;
    }

    // ─────────────────────────────────────────────────
    //  經驗值 / 等級系統
    // ─────────────────────────────────────────────────

    _checkLevelUp() {
        let safety = 0;
        while (safety++ < 50) {
            const nextLevel = this.level + 1;
            const req = xpReqForLevel(nextLevel);
            if (this.exp < req) break;
            if (nextLevel > 10 && this.prosperity < prosperityReqForLevel(nextLevel)) break;
            this.level = nextLevel;
            this._applyLevelUnlocks(this.level);
        }
    }

    _applyLevelUnlocks(level) {
        const unlocks = [];
        const addSlots = () => { this._kitchenSlotCap++; this._hallSlotCap++; unlocks.push('+1廚房格 +1大廳格(含桌位)'); };
        const addStaff = () => { STAFF_TYPE_KEYS.forEach(t => this._staffCapBonus[t]++); unlocks.push('+1員工上限(全職種)'); };

        // 店面擴建（達到門檻時整個格局變大）
        const stageIdx = expansionStageForLevel(level);
        if (stageIdx !== this._stageIdx) {
            this._stageIdx = stageIdx;
            const stage = EXPANSION_STAGES[stageIdx];
            this.GRID = { cols: stage.cols, rows: stage.rows };
            this._applyExpansion(stage);
            unlocks.push(`🏗️ 店面擴建「${stage.name}」`);
        }

        switch (level) {
            case 2: addSlots(); break;
            case 3: this.unlockedTiers.signature = true; unlocks.push('解鎖「簽名」菜品研究'); break;
            case 4: addSlots(); break;
            case 5: addStaff(); break;
            case 6: this.unlockedTiers.special = true; unlocks.push('解鎖「特色」菜品研究'); break;
            case 7: addSlots(); break;
            case 8: addStaff(); break;
            case 9: addSlots(); break;
            case 10: addSlots(); break;
            default:
                if (level > 10) {
                    addSlots();
                    if (level % 3 === 0) addStaff();
                }
        }

        this.floatText(450, 220, `🎉 餐廳升級! Lv.${level}  ${unlocks.join('  ')}`, '#ffd700');
    }

    // 舊存檔相容：把落在目前擴建範圍外的物件搬回可用空格
    _migrateOutOfBoundsItems() {
        for (const zone of ['kitchen', 'hall']) {
            const cells = this._zoneCells(zone);
            for (const item of this.placedItems[zone]) {
                if (item.col < this.GRID.cols && item.row < this.GRID.rows) continue;
                const free = cells.find(([c, r]) => this._cellFree(zone, c, r));
                if (free) { item.col = free[0]; item.row = free[1]; }
                // 找不到空格就先留在原地（擴建後即恢復可見範圍）
            }
        }
    }

    // 擴建生效：重繪場景、更新入口與服務生待機點、鏡頭閃光慶祝
    _applyExpansion(stage) {
        this._drawFloorAndWalls();
        this._drawZoneLabels();

        const homes = this._waiterHomes();
        this.waiters.forEach((w, i) => {
            const h = homes[i] || homes[homes.length - 1];
            w.homeX = h.x;
            w.homeY = h.y;
            if (w.state === 'idle') this.waiterGoHome(w);
        });

        this.cameras.main.flash(600, 255, 224, 130);
        this.floatText(450, 260, `🏗️ 店面擴建完成！歡迎光臨「${stage.name}」`, '#ffd700');
    }

    _staffCap(type) { return STAFF_CONFIG[type].maxCount + this._staffCapBonus[type]; }

    _slotCap(zone) { return zone === 'kitchen' ? this._kitchenSlotCap : this._hallSlotCap; }

    // ─────────────────────────────────────────────────
    //  繁榮度系統
    // ─────────────────────────────────────────────────

    _recalcProsperity() {
        const hallCfg = this._zoneConfig('hall');
        let sum = this.placedItems.hall.reduce((s, item) => {
            const cfg = hallCfg[item.key];
            return s + (cfg ? cfg.prosperityWeight[item.level - 1] : 0);
        }, 0);
        // 目前套用中的地板／壁紙樣式也貢獻繁榮度
        for (const cat of SKIN_CATEGORY_KEYS) {
            const style = this._currentSkin(cat);
            if (style) sum += style.prosperityWeight;
        }
        this.prosperity = sum;
    }

    // ─────────────────────────────────────────────────
    //  地板／壁紙樣式（買下後可自由切換，不佔擺放格）
    // ─────────────────────────────────────────────────

    applyDecorSkin(category, styleKey) {
        const catalog = skinCatalogFor(category);
        const style = catalog[styleKey];
        if (!style) return;

        const owned = this.decorSkin.owned[category].includes(styleKey);
        if (!owned) {
            if (this.money < style.cost) {
                this.floatText(450, 300, '💰 金錢不足!', '#e74c3c'); return;
            }
            this.money -= style.cost;
            this.decorSkin.owned[category].push(styleKey);
        }

        if (this.decorSkin.current[category] === styleKey) {
            this.floatText(450, 300, '此樣式使用中!', '#888'); return;
        }

        this.decorSkin.current[category] = styleKey;
        this._drawFloorAndWalls();
        this._recalcProsperity();

        this.floatText(450, 300, `${style.icon} ${SKIN_CATEGORY_LABELS[category]}已換成「${style.label}」!`, '#2ecc71');
        this._saveGame();
        if (this.decorPanel) this.decorPanel._rebuild();
    }

    // ─────────────────────────────────────────────────
    //  廚具／傢具擺放系統
    // ─────────────────────────────────────────────────

    // 大廳的項目可能是傢具，也可能是餐桌，兩份目錄合併查找
    _zoneConfig(zone) { return zone === 'kitchen' ? KITCHENWARE_CONFIG : { ...FURNITURE_CONFIG, ...TABLE_CONFIG }; }

    // 可擺放格 = 基礎清單 ∩ 目前擴建範圍
    _zoneCells(zone) {
        const base = zone === 'kitchen' ? KITCHEN_PLACEABLE_CELLS : HALL_PLACEABLE_CELLS;
        return base.filter(([c, r]) => c < this.GRID.cols && r < this.GRID.rows);
    }

    _cellFree(zone, col, row, ignoreItemId = null) {
        if (!this._zoneCells(zone).some(([c, r]) => c === col && r === row)) return false;
        return !this.placedItems[zone].some(it => it.col === col && it.row === row && it.id !== ignoreItemId);
    }

    // 從目錄擺放新物件（放置模式確認時呼叫）。tier: 1~4，對應目錄卡選擇的品質檔次
    placeItem(zone, key, col, row, tier = 1) {
        const cfg = this._zoneConfig(zone)[key];
        if (!cfg) return false;
        const tierIdx = Math.min(Math.max(tier, 1), cfg.maxLv) - 1;
        if (!this._cellFree(zone, col, row)) {
            this.floatText(450, 300, '此格已被佔用!', '#e74c3c'); return false;
        }
        if (this.placedItems[zone].length >= this._slotCap(zone)) {
            this.floatText(450, 300, '擺放格數已達上限! (升級餐廳解鎖更多)', '#e74c3c'); return false;
        }
        const cost = cfg.cost[tierIdx];
        if (this.money < cost) {
            this.floatText(450, 300, '💰 金錢不足!', '#e74c3c'); return false;
        }
        this.money -= cost;

        const item = { id: `item_${++this._itemIdCounter}`, key, col, row, level: tierIdx + 1 };
        this._applyEquipmentEffect(cfg.effect, tierIdx);
        this.placedItems[zone].push(item);
        this._renderPlacedItem(zone, item);
        if (zone === 'hall') this._recalcProsperity();

        const tierName = TIER_NAMES[tierIdx];
        this.floatText(450, 300, `${cfg.icon} ${cfg.label}（${tierName}）已擺放!`, '#2ecc71');
        this._saveGame();
        return true;
    }

    // 移動既有物件到新格位（不收費、不影響等級與效果）
    confirmMove(zone, itemId, col, row) {
        const item = this.placedItems[zone].find(i => i.id === itemId);
        if (!item) return false;
        const cfg = this._zoneConfig(zone)[item.key];
        if (cfg.isTable) {
            const table = this.tables.find(t => t.placedItemId === item.id);
            if (table && table.state !== 'empty') {
                this.floatText(450, 300, '此桌位目前有客人使用中，無法移動!', '#e74c3c'); return false;
            }
        }
        if (!this._cellFree(zone, col, row, itemId)) {
            this.floatText(450, 300, '此格已被佔用!', '#e74c3c'); return false;
        }
        item.col = col; item.row = row;
        this._renderPlacedItem(zone, item);
        this._saveGame();
        return true;
    }

    // 移除既有物件（退還該檔次 50% 費用），要換更好的請移除後再重新擺放更高檔次
    removeItem(zone, itemId) {
        const idx = this.placedItems[zone].findIndex(i => i.id === itemId);
        if (idx === -1) return;
        const item = this.placedItems[zone][idx];
        const cfg  = this._zoneConfig(zone)[item.key];

        if (cfg.isTable) {
            const table = this.tables.find(t => t.placedItemId === item.id);
            if (table && table.state !== 'empty') {
                this.floatText(450, 300, '此桌位目前有客人使用中，無法移除!', '#e74c3c'); return;
            }
            if (table) {
                table.g.destroy(); table.numText.destroy(); table.icon.destroy();
                if (table.hitZone) table.hitZone.destroy();
                this.tables = this.tables.filter(t => t.id !== table.id);
            }
        }

        this._removeEquipmentEffect(cfg.effect, item.level - 1);
        const refund = Math.floor(cfg.cost[item.level - 1] * 0.5);
        this.money += refund;

        this._destroyPlacedVisual(zone, item.id);
        this.placedItems[zone].splice(idx, 1);
        if (zone === 'hall') this._recalcProsperity();

        this.floatText(450, 300, `🗑 已移除 ${cfg.icon}${cfg.label}，退還 $${refund}`, '#e67e22');
        this._saveGame();
        if (this.decorPanel) this.decorPanel._rebuild();
    }

    _applyEquipmentEffect(effect, idx) {
        const v = effect.values[idx];
        switch (effect.type) {
            case 'cookTime':  this.cfg.cookTime  = Math.max(1000, this.cfg.cookTime * v); break;
            case 'patience':
                this.cfg.patienceMod = Math.max(0.10, this.cfg.patienceMod * v);
                this.customers.forEach(c => { c.patienceRate = (1 / 28000) * this.cfg.patienceMod; });
                break;
            case 'price':   this.cfg.dishPrice += v; break;
            case 'passive': this.cfg.passiveIncome += v; break;
            case 'eatTime': this.cfg.eatTime = Math.max(3000, this.cfg.eatTime * v); break;
            case 'spawn':
                this.cfg.spawnInterval = Math.max(3000, this.cfg.spawnInterval * v);
                this._resetSpawnTimer();
                break;
            case 'shopDiscount':
                this._shopDiscount = (this._shopDiscount || 0) + v;
                break;
            case 'ingredientTick':
                break; // 由 initIngredientTickTimer 統一輪詢處理
        }
    }

    _removeEquipmentEffect(effect, idx) {
        const v = effect.values[idx];
        switch (effect.type) {
            case 'cookTime':  this.cfg.cookTime = this.cfg.cookTime / v; break;
            case 'patience':
                this.cfg.patienceMod = this.cfg.patienceMod / v;
                this.customers.forEach(c => { c.patienceRate = (1 / 28000) * this.cfg.patienceMod; });
                break;
            case 'price':   this.cfg.dishPrice -= v; break;
            case 'passive': this.cfg.passiveIncome = Math.max(0, this.cfg.passiveIncome - v); break;
            case 'eatTime': this.cfg.eatTime = this.cfg.eatTime / v; break;
            case 'spawn':
                this.cfg.spawnInterval = this.cfg.spawnInterval / v;
                this._resetSpawnTimer();
                break;
            case 'shopDiscount':
                this._shopDiscount = Math.max(0, (this._shopDiscount || 0) - v);
                break;
            case 'ingredientTick':
                break;
        }
    }

    // ── 視覺渲染 ─────────────────────────────────────────

    _renderAllPlacedItems() {
        for (const zone of ['kitchen', 'hall']) {
            for (const item of this.placedItems[zone]) this._renderPlacedItem(zone, item);
        }
    }

    _renderPlacedItem(zone, item) {
        const cfg = this._zoneConfig(zone)[item.key];
        if (cfg.isTable) { this._renderTableItem(zone, item, cfg); return; }

        this._destroyPlacedVisual(zone, item.id);
        const { x, y } = this.toIso(item.col, item.row);
        const mount = cfg.mount || 'floor';
        const depth = zone === 'kitchen' ? 2 : (mount === 'wall' ? 2 : 3);
        const oy = mount === 'wall' ? -34 : -10;

        const container = this.add.container(x, y + oy).setDepth(depth);
        const badge = this.add.circle(0, 0, 15, 0x000000, 0.28).setStrokeStyle(1, 0xffffff, 0.4);
        const icon  = this.add.text(0, 1, cfg.icon, { fontSize: '16px' }).setOrigin(0.5);
        const lvTxt = this.add.text(13, -12, `${item.level}`, {
            fontSize: '9px', color: '#fff', fontFamily: UI_FONT, fontStyle: 'bold',
            backgroundColor: '#00000088', padding: { x: 3, y: 1 },
        }).setOrigin(0.5);
        container.add([badge, icon, lvTxt]);
        container.setInteractive(
            new Phaser.Geom.Rectangle(-16, -16, 32, 32),
            Phaser.Geom.Rectangle.Contains,
        );
        container.input.cursor = 'pointer';
        container.on('pointerdown', () => {
            if (this.decorPanel) this.decorPanel.openItemMenu(zone, item.id);
        });

        item._visual = container;
    }

    _destroyPlacedVisual(zone, itemId) {
        const item = this.placedItems[zone].find(i => i.id === itemId);
        if (item && item._visual) { item._visual.destroy(); item._visual = null; }
    }

    // ── 餐桌（一種特殊的傢具，會建立實際可運作的桌位）──────

    _renderTableItem(zone, item, cfg) {
        const { x, y } = this.toIso(item.col, item.row);
        let table = this.tables.find(t => t.placedItemId === item.id);

        if (table) {
            // 移動位置：保留原本狀態與客人資料，僅重繪圖形
            table.g.destroy(); table.numText.destroy(); table.icon.destroy();
            if (table.hitZone) table.hitZone.destroy();
            const fresh = this.createTable(table.id, x, y, table.seats);
            table.g = fresh.g; table.numText = fresh.numText; table.icon = fresh.icon;
            table.x = x; table.y = y;
            this.setTableState(table, table.state);
        } else {
            table = this.createTable(++this._tableIdCounter, x, y, cfg.seats);
            table.placedItemId = item.id;
            this.tables.push(table);
        }

        // 桌子本身（Graphics + 文字）不能直接互動，另加一個透明點擊區
        // 讓玩家可以點桌子開啟升級／移動／移除選單
        table.hitZone = this.add.rectangle(x, y + 8, 82, 52, 0xffffff, 0.001)
            .setDepth(4).setInteractive({ useHandCursor: true });
        table.hitZone.on('pointerdown', () => {
            if (this.decorPanel) this.decorPanel.openItemMenu(zone, item.id);
        });
    }

    // 新遊戲／舊存檔遷移：確保大廳至少有起始桌位可供客人入座
    _seedStarterTables() {
        const hallCfg  = this._zoneConfig('hall');
        const hasTable = this.placedItems.hall.some(i => hallCfg[i.key]?.isTable);
        if (hasTable) return;

        const cells = this._zoneCells('hall');
        const desired = Math.max(2, Math.min(this.cfg.tableCount || 4, cells.length));
        const used = new Set(this.placedItems.hall.map(i => `${i.col},${i.row}`));
        let placed = 0;
        for (const [col, row] of cells) {
            if (placed >= desired) break;
            const key = `${col},${row}`;
            if (used.has(key)) continue;
            this.placedItems.hall.push({ id: `item_${++this._itemIdCounter}`, key: 'table2', col, row, level: 1 });
            this._applyEquipmentEffect(TABLE_CONFIG.table2.effect, 0);
            used.add(key);
            placed++;
        }
        this._recalcProsperity();
    }

    // ── 冰箱：定期免費補充食材 ───────────────────────────

    initIngredientTickTimer() {
        this.ingredientTickTimer = this.time.addEvent({
            delay: 1000, loop: true, callbackScope: this,
            callback: () => {
                if (this.dayEnded) return;
                for (const item of this.placedItems.kitchen) {
                    if (item.key !== 'fridge2') continue;
                    const interval = KITCHENWARE_CONFIG.fridge2.effect.values[item.level - 1];
                    item._tickAcc = (item._tickAcc || 0) + 1000;
                    if (item._tickAcc >= interval) {
                        item._tickAcc -= interval;
                        this.ingredients++;
                        const { x, y } = this.toIso(item.col, item.row);
                        this.floatText(x, y - 40, '+1 🥩', '#e67e22');
                    }
                }
            },
        });
    }

    // ── 裝潢面板（公開介面）───────────────────────────────

    openDecorPanel()  { this.decorPanel.open(); }
    closeDecorPanel() { this.decorPanel.close(); }

    // ── 升級單道菜品 ─────────────────────────────────────

    upgradeDish(catKey, dishType, dishIdx) {
        const currentTier = this.dishTiers[catKey][dishType][dishIdx];
        const maxTier     = MAX_TIER[dishType];
        if (currentTier >= maxTier) return;

        const costs = UPGRADE_COSTS[dishType][currentTier];

        if (this.money < costs.money) {
            this.floatText(450, 300, '💰 金錢不足!', '#e74c3c'); return;
        }
        if (this.ingredients < costs.ingredients) {
            this.floatText(450, 300, `🥩 食材不足 (需 ${costs.ingredients} 個)`, '#e67e22'); return;
        }
        if (this.spices < costs.spices) {
            this.floatText(450, 300, `🌿 香料不足 (需 ${costs.spices} 種)`, '#9c27b0'); return;
        }

        // 扣除資源
        this.money       -= costs.money;
        this.ingredients -= costs.ingredients;
        this.spices      -= costs.spices;

        // 套用效果
        const effect = UPGRADE_EFFECTS[catKey][dishType][currentTier];
        this._applyDishEffect(effect);

        // 升級
        this.dishTiers[catKey][dishType][dishIdx] = currentTier + 1;

        const newTierName = TIER_INFO[currentTier + 1].name;
        const dishName    = DISHES[catKey][dishType][dishIdx];
        const catIcon     = DISHES[catKey].icon;

        this.floatText(450, 300,
            `${catIcon} ${dishName} → ${newTierName}!`,
            TIER_INFO[currentTier + 1].color);

        this._saveGame();

        // 重整面板
        this.dishPanel._rebuild();
    }

    _applyDishEffect(effect) {
        switch (effect.type) {
            case 'patience':
                this.cfg.patienceMod *= effect.mul;
                this.customers.forEach(c => { c.patienceRate = (1/28000) * this.cfg.patienceMod; });
                break;
            case 'price':
                this.cfg.dishPrice += effect.add;
                break;
            case 'cookTime':
                this.cfg.cookTime = Math.max(1500, this.cfg.cookTime * effect.mul);
                break;
            case 'passive':
                this.cfg.passiveIncome += effect.add;
                break;
            case 'eatTime':
                this.cfg.eatTime = Math.max(3000, this.cfg.eatTime * effect.mul);
                break;
        }
    }

    // ── 購買食材 / 香料 ───────────────────────────────────

    buyIngredient() {
        const cost = Math.max(50, 150 - (this._shopDiscount || 0));
        if (this.money < cost) {
            this.floatText(450, 300, '💰 金錢不足!', '#e74c3c'); return;
        }
        this.money -= cost;
        this.ingredients++;
        this.floatText(450, 300, '🥩 購得食材 ×1', '#e67e22');
        this._saveGame();
        this.dishPanel._rebuild();
    }

    buySpice() {
        const cost = Math.max(80, 250 - (this._shopDiscount || 0));
        if (this.money < cost) {
            this.floatText(450, 300, '💰 金錢不足!', '#e74c3c'); return;
        }
        this.money -= cost;
        this.spices++;
        this.floatText(450, 300, '🌿 購得香料 ×1', '#9c27b0');
        this._saveGame();
        this.dishPanel._rebuild();
    }

    // ─────────────────────────────────────────────────
    //  存檔 / 讀檔 (localStorage)
    // ─────────────────────────────────────────────────

    // 每塊地一份獨立存檔；沒有地號（舊流程直接進遊戲）時用全域鍵
    _saveKey() {
        return (this.cityData && this.plotIdx != null)
            ? `myRestaurantSave_v4::${this.cityData.id}::${this.plotIdx}`
            : 'myRestaurantSave_v4';
    }

    _saveGame() {
        const save = {
            money:            this.money,
            day:              this.day,
            totalRevenue:     this.totalRevenue,
            totalServed:      this.totalServed,
            cfg:              { ...this.cfg },
            upgrades:         { ...this.upgrades },
            dishTiers:        JSON.parse(JSON.stringify(this.dishTiers)),
            ingredients:      this.ingredients,
            spices:           this.spices,
            staff:            JSON.parse(JSON.stringify(this.staff)),
            _staffIdCounter:  this._staffIdCounter,

            level:            this.level,
            exp:              this.exp,
            prosperity:       this.prosperity,
            unlockedTiers:    { ...this.unlockedTiers },
            staffCapBonus:    { ...this._staffCapBonus },
            kitchenSlotCap:   this._kitchenSlotCap,
            hallSlotCap:      this._hallSlotCap,
            shopDiscount:     this._shopDiscount,
            _itemIdCounter:   this._itemIdCounter,
            _tableIdCounter:  this._tableIdCounter,
            decorSkin:        JSON.parse(JSON.stringify(this.decorSkin)),
            placedItems: {
                kitchen: this.placedItems.kitchen.map(({ id, key, col, row, level }) => ({ id, key, col, row, level })),
                hall:    this.placedItems.hall.map(({ id, key, col, row, level }) => ({ id, key, col, row, level })),
            },
        };
        try { localStorage.setItem(this._saveKey(), JSON.stringify(save)); } catch (_) {}
    }

    _loadGame() {
        try {
            // 有地號 → 只讀該塊地的獨立存檔（新開的店從零開始）
            // 沒地號（舊流程）→ 讀全域鍵，再相容 v3/v2
            const raw = (this.cityData && this.plotIdx != null)
                ? localStorage.getItem(this._saveKey())
                : (localStorage.getItem('myRestaurantSave_v4')
                    || localStorage.getItem('myRestaurantSave_v3')
                    || localStorage.getItem('myRestaurantSave_v2'));
            if (!raw) return;
            const s = JSON.parse(raw);
            this.money        = s.money        ?? this.money;
            this.day          = s.day          ?? this.day;
            this.totalRevenue = s.totalRevenue ?? 0;
            this.totalServed  = s.totalServed  ?? 0;
            this.ingredients  = s.ingredients  ?? 0;
            this.spices       = s.spices       ?? 0;

            this.level        = s.level        ?? this.level;
            this.exp          = s.exp          ?? this.exp;
            this.prosperity   = s.prosperity   ?? this.prosperity;
            if (s.unlockedTiers)  Object.assign(this.unlockedTiers, s.unlockedTiers);
            if (s.staffCapBonus)  Object.assign(this._staffCapBonus, s.staffCapBonus);
            this._kitchenSlotCap = s.kitchenSlotCap ?? this._kitchenSlotCap;
            this._hallSlotCap    = s.hallSlotCap    ?? this._hallSlotCap;
            this._shopDiscount   = s.shopDiscount    ?? this._shopDiscount;
            this._itemIdCounter  = s._itemIdCounter  ?? this._itemIdCounter;
            this._tableIdCounter = s._tableIdCounter ?? this._tableIdCounter;
            if (s.placedItems) {
                if (Array.isArray(s.placedItems.kitchen)) this.placedItems.kitchen = s.placedItems.kitchen;
                if (Array.isArray(s.placedItems.hall))    this.placedItems.hall    = s.placedItems.hall;
            }
            if (s.decorSkin) {
                if (s.decorSkin.current) Object.assign(this.decorSkin.current, s.decorSkin.current);
                if (s.decorSkin.owned) {
                    for (const cat of SKIN_CATEGORY_KEYS) {
                        if (Array.isArray(s.decorSkin.owned[cat])) this.decorSkin.owned[cat] = s.decorSkin.owned[cat];
                    }
                }
            }

            if (s.cfg)      Object.assign(this.cfg,      s.cfg);
            if (s.upgrades) Object.assign(this.upgrades, s.upgrades);
            if (s.dishTiers) {
                for (const cat of CATEGORY_KEYS) {
                    if (s.dishTiers[cat]) {
                        for (const dt of ['common','signature','special']) {
                            if (s.dishTiers[cat][dt])
                                this.dishTiers[cat][dt] = s.dishTiers[cat][dt].slice();
                        }
                    }
                }
            }
            // 人事資料
            if (s.staff) {
                for (const type of STAFF_TYPE_KEYS) {
                    if (Array.isArray(s.staff[type]))
                        this.staff[type] = s.staff[type];
                }
            }
            if (s._staffIdCounter) this._staffIdCounter = s._staffIdCounter;
            this.revenue         = 0;
            this.customersServed = 0;
        } catch (_) {}
    }

    // ─────────────────────────────────────────────────
    //  工具
    // ─────────────────────────────────────────────────

    floatText(x, y, text, color) {
        const t = this.add.text(x, y, text, {
            fontSize: '15px', color,
            fontFamily: UI_FONT, fontStyle: 'bold',
            stroke: '#000', strokeThickness: 3,
            shadow: { offsetX: 0, offsetY: 2, color: '#000', blur: 6, fill: true },
        }).setOrigin(0.5).setDepth(20).setScale(0.4).setAlpha(0);

        // 彈出 → 上飄 → 淡出
        this.tweens.add({
            targets: t, scaleX: 1, scaleY: 1, alpha: 1,
            duration: 220, ease: 'Back.easeOut',
        });
        this.tweens.add({
            targets: t, y: y - 58,
            duration: 1700, ease: 'Sine.easeOut',
        });
        this.tweens.add({
            targets: t, alpha: 0,
            delay: 1100, duration: 600, ease: 'Sine.easeIn',
            onComplete: () => t.destroy(),
        });
    }
}
