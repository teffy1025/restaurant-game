// ═══════════════════════════════════════════════════════
//  DishMenuPanel.js  —  菜品研究介面
// ═══════════════════════════════════════════════════════

class DishMenuPanel {
    constructor(scene) {
        this.scene   = scene;
        this.catKey  = 'appetizer';
        this.section = 'common';      // 'common' | 'signature' | 'special'
        this.overlay = null;

        // Panel dimensions (canvas 900×640)
        this.PX = 8;   this.PY = 14;
        this.PW = 884; this.PH = 618;
    }

    open(savedState) {
        if (this.overlay) return;
        if (savedState) {
            this.catKey  = savedState.category || 'appetizer';
            this.section = savedState.section  || 'common';
        }
        this._build();
    }

    close() {
        if (!this.overlay) return;
        // Destroy all children, then the container itself
        const list = this.overlay.list.slice();
        list.forEach(obj => { if (obj && obj.destroy) obj.destroy(); });
        this.overlay.destroy();
        this.overlay = null;
    }

    _rebuild() {
        const cat = this.catKey, sec = this.section;
        this.close();
        this.catKey = cat; this.section = sec;
        this.scene.time.delayedCall(60, () => this._build());
    }

    // ── 主要建構 ─────────────────────────────────────────

    _build() {
        const sc = this.scene;
        const { PX, PY, PW, PH } = this;
        const WW = 900, WH = 640;

        this.overlay = sc.add.container(0, 0).setDepth(60);

        // 全屏遮罩
        const mask = sc.add.rectangle(WW / 2, WH / 2, WW, WH, 0x000000, 0.82)
            .setInteractive();
        this.overlay.add(mask);

        // 面板背景
        const panelG = sc.add.graphics();
        panelG.fillStyle(0x0e0e24, 1);
        panelG.fillRoundedRect(PX, PY, PW, PH, 14);
        panelG.lineStyle(2, 0x7b1fa2, 1);
        panelG.strokeRoundedRect(PX, PY, PW, PH, 14);
        this.overlay.add(panelG);

        const TITLE_H = 40;
        const CATTAB_H = 40;
        const SECTAB_H = 34;
        const SHOP_H   = 56;

        const titleY   = PY;
        const catTabY  = PY + TITLE_H;
        const secTabY  = catTabY + CATTAB_H;
        const contentY = secTabY + SECTAB_H;
        const shopY    = PY + PH - SHOP_H;
        const contentH = shopY - contentY;

        this._buildTitleBar(titleY, TITLE_H);
        this._buildCategoryTabs(catTabY, CATTAB_H);
        this._buildSectionTabs(secTabY, SECTAB_H);
        this._buildContent(contentY, contentH);
        this._buildShopBar(shopY, SHOP_H);
    }

    // ── 標題列 ───────────────────────────────────────────

    _buildTitleBar(y, h) {
        const sc = this.scene;
        const { PX, PW } = this;
        const ov = this.overlay;

        ov.add(sc.add.text(PX + 20, y + h / 2, '🍽️  菜品研究', {
            fontSize: '18px', color: '#e1bee7', fontFamily: UI_FONT, fontStyle: 'bold',
        }).setOrigin(0, 0.5));

        // 食材 & 香料庫存
        this._invText = sc.add.text(PX + PW / 2, y + h / 2,
            this._invString(), {
                fontSize: '13px', color: '#ccc', fontFamily: UI_FONT,
            }).setOrigin(0.5);
        ov.add(this._invText);

        // 關閉按鈕
        const closeBtn = sc.add.rectangle(PX + PW - 22, y + h / 2, 34, 28, 0x4a1942)
            .setStrokeStyle(1, 0x9c27b0)
            .setInteractive({ useHandCursor: true });
        ov.add(closeBtn);
        ov.add(sc.add.text(PX + PW - 22, y + h / 2, '✕', {
            fontSize: '14px', color: '#e1bee7', fontFamily: UI_FONT, fontStyle: 'bold',
        }).setOrigin(0.5));
        closeBtn.on('pointerover',  () => closeBtn.setFillStyle(0x7b1fa2));
        closeBtn.on('pointerout',   () => closeBtn.setFillStyle(0x4a1942));
        closeBtn.on('pointerdown',  () => {
            this.scene._dishPanelState = { category: this.catKey, section: this.section };
            this.scene.closeDishMenuPanel();
        });

        // 分隔線
        const lg = sc.add.graphics();
        lg.lineStyle(1, 0x2a1a3a, 1);
        lg.lineBetween(PX + 10, y + h - 1, PX + PW - 10, y + h - 1);
        ov.add(lg);
    }

    _invString() {
        return `🥩 食材: ${this.scene.ingredients}  ·  🌿 香料: ${this.scene.spices}`;
    }

    // ── 分類 Tab ─────────────────────────────────────────

    _buildCategoryTabs(y, h) {
        const sc = this.scene;
        const { PX, PW } = this;
        const ov = this.overlay;
        const allowed = sc.allowedCategories || CATEGORY_KEYS;
        const keys = CATEGORY_KEYS.filter(k => allowed.includes(k));
        const tabW = Math.floor(PW / keys.length);

        keys.forEach((key, i) => {
            const cat = DISHES[key];
            const tx = PX + i * tabW;
            const isActive = key === this.catKey;

            const bg = sc.add.rectangle(tx + tabW / 2, y + h / 2, tabW - 2, h - 2,
                isActive ? cat.color : 0x111122)
                .setStrokeStyle(1, isActive ? cat.color : 0x2a2a44)
                .setInteractive({ useHandCursor: true });
            ov.add(bg);

            ov.add(sc.add.text(tx + tabW / 2, y + h / 2 - 4, cat.icon, {
                fontSize: '14px',
            }).setOrigin(0.5));
            ov.add(sc.add.text(tx + tabW / 2, y + h / 2 + 10, cat.label, {
                fontSize: '10px',
                color: isActive ? '#fff' : '#888',
                fontFamily: UI_FONT, fontStyle: isActive ? 'bold' : 'normal',
            }).setOrigin(0.5));

            if (!isActive) {
                bg.on('pointerover',  () => bg.setFillStyle(0x1e1e30));
                bg.on('pointerout',   () => bg.setFillStyle(0x111122));
                bg.on('pointerdown',  () => {
                    this.catKey  = key;
                    this.section = 'common';
                    this._rebuild();
                });
            }
        });
    }

    // ── 分節 Tab ─────────────────────────────────────────

    _buildSectionTabs(y, h) {
        const sc = this.scene;
        const { PX, PW } = this;
        const ov = this.overlay;
        const cat = DISHES[this.catKey];

        const sections = [
            { key: 'common',    label: `常見菜品 (${cat.common.length}道)` },
            { key: 'signature', label: `${sc.unlockedTiers.signature ? '' : '🔒 '}招牌菜品 (${cat.signature.length}道)` },
            { key: 'special',   label: `${sc.unlockedTiers.special   ? '' : '🔒 '}特別菜品 (${cat.special.length}道)` },
        ];

        const tabW = Math.floor(PW / 3);
        sections.forEach((sec, i) => {
            const isActive = sec.key === this.section;
            const tx = PX + i * tabW;

            const bg = sc.add.rectangle(tx + tabW / 2, y + h / 2, tabW - 2, h - 2,
                isActive ? 0x1a1a3a : 0x0e0e24)
                .setStrokeStyle(1, isActive ? cat.color : 0x2a2a44)
                .setInteractive({ useHandCursor: true });
            ov.add(bg);

            ov.add(sc.add.text(tx + tabW / 2, y + h / 2, sec.label, {
                fontSize: '12px',
                color: isActive ? cat.textColor : '#666',
                fontFamily: UI_FONT, fontStyle: isActive ? 'bold' : 'normal',
            }).setOrigin(0.5));

            if (!isActive) {
                bg.on('pointerover',  () => bg.setFillStyle(0x1a1a30));
                bg.on('pointerout',   () => bg.setFillStyle(0x0e0e24));
                bg.on('pointerdown',  () => {
                    this.section = sec.key;
                    this._rebuild();
                });
            }
        });

        // 底部分隔
        const lg = sc.add.graphics();
        lg.lineStyle(1, 0x2a2a44, 1);
        lg.lineBetween(PX, y + h, PX + PW, y + h);
        ov.add(lg);
    }

    // ── 內容區 ───────────────────────────────────────────

    _buildContent(y, h) {
        const sc = this.scene;
        const x = this.PX + 8;
        const w = this.PW - 16;

        if (this.section === 'signature' && !sc.unlockedTiers.signature) {
            this._buildLockedSection(x, y + 6, w, h - 12, 3, '招牌菜品');
            return;
        }
        if (this.section === 'special' && !sc.unlockedTiers.special) {
            this._buildLockedSection(x, y + 6, w, h - 12, 6, '特別菜品');
            return;
        }

        if (this.section === 'special') {
            this._buildSpecialSection(x, y + 6, w, h - 12);
        } else {
            this._buildGridSection(x, y + 6, w, h - 12);
        }
    }

    // ── 等級鎖定提示（整個分節）───────────────────────────

    _buildLockedSection(x, y, w, h, requiredLevel, label) {
        const sc = this.scene;
        const ov = this.overlay;

        const cg = sc.add.graphics();
        cg.fillStyle(0x0c0c18, 1);
        cg.fillRoundedRect(x, y, w, h, 10);
        cg.lineStyle(1, 0x333344, 1);
        cg.strokeRoundedRect(x, y, w, h, 10);
        ov.add(cg);

        ov.add(sc.add.text(x + w / 2, y + h / 2 - 24, '🔒', { fontSize: '40px' }).setOrigin(0.5));
        ov.add(sc.add.text(x + w / 2, y + h / 2 + 24, `餐廳 Lv.${requiredLevel} 解鎖「${label}」研究`, {
            fontSize: '14px', color: '#888', fontFamily: UI_FONT, fontStyle: 'bold',
        }).setOrigin(0.5));
        ov.add(sc.add.text(x + w / 2, y + h / 2 + 50, `目前 Lv.${sc.level}  (${sc.exp}/${xpReqForLevel(sc.level + 1)} EXP)`, {
            fontSize: '11px', color: '#555', fontFamily: UI_FONT,
        }).setOrigin(0.5));
    }

    // ── 常見 / 招牌 5×2 網格 ────────────────────────────

    _buildGridSection(x, y, w, h) {
        const sc   = this.scene;
        const ov   = this.overlay;
        const catK = this.catKey;
        const dt   = this.section;
        const names = DISHES[catK][dt];
        const cat  = DISHES[catK];

        const COLS = 5, ROWS = 2;
        const GAP = 4;
        const STAT_H = 44;

        const cardW = Math.floor((w - GAP * (COLS - 1)) / COLS);
        const cardH = Math.floor((h - STAT_H - GAP * (ROWS - 1) - 8) / ROWS);

        names.forEach((name, idx) => {
            const col = idx % COLS;
            const row = Math.floor(idx / COLS);
            const cx = x + col * (cardW + GAP);
            const cy = y + row * (cardH + GAP);
            this._buildDishCard(cx, cy, cardW, cardH, catK, dt, idx);
        });

        // 分類效果統計
        const statY = y + ROWS * cardH + (ROWS - 1) * GAP + 8;
        const statG = sc.add.graphics();
        statG.fillStyle(0x11112a, 1);
        statG.fillRoundedRect(x, statY, w, STAT_H - 4, 6);
        statG.lineStyle(1, cat.color, 0.3);
        statG.strokeRoundedRect(x, statY, w, STAT_H - 4, 6);
        ov.add(statG);

        const stats = this._getCategoryStats(catK);
        ov.add(sc.add.text(x + w / 2, statY + (STAT_H - 4) / 2,
            `${cat.icon} ${cat.label}當前加成  ·  ${stats}`, {
                fontSize: '11px', color: cat.textColor,
                fontFamily: UI_FONT,
            }).setOrigin(0.5));
    }

    // ── 常見 / 招牌菜品卡 ────────────────────────────────

    _buildDishCard(x, y, w, h, catKey, dishType, dishIdx) {
        const sc = this.scene;
        const ov = this.overlay;
        const cat = DISHES[catKey];

        const dishName    = DISHES[catKey][dishType][dishIdx];
        const currentTier = sc.dishTiers[catKey][dishType][dishIdx];
        const maxTier     = MAX_TIER[dishType];
        const tierInfo    = TIER_INFO[currentTier];
        const isDone      = currentTier >= maxTier;

        // 卡背景
        const cardG = sc.add.graphics();
        cardG.fillStyle(isDone ? 0x0d200d : 0x13131e, 1);
        cardG.fillRoundedRect(x, y, w, h, 6);
        cardG.lineStyle(1, isDone ? cat.color : (currentTier > 0 ? cat.color : 0x2a2a44),
            isDone ? 0.9 : 0.4);
        cardG.strokeRoundedRect(x, y, w, h, 6);
        ov.add(cardG);

        // 菜品 emoji 圖示
        const dishEmoji = (DISH_EMOJIS[catKey]?.[dishType]?.[dishIdx]) || cat.icon;
        ov.add(sc.add.text(x + w / 2, y + 10, dishEmoji, {
            fontSize: '34px',
        }).setOrigin(0.5, 0));

        // 菜名
        ov.add(sc.add.text(x + w / 2, y + 50, dishName, {
            fontSize: '11px', color: isDone ? cat.textColor : '#ccc',
            fontFamily: UI_FONT, fontStyle: 'bold',
            wordWrap: { width: w - 10 }, align: 'center',
        }).setOrigin(0.5, 0));

        // 當前品質 badge
        const badgeBg = sc.add.graphics();
        badgeBg.fillStyle(tierInfo.bgColor, 1);
        badgeBg.fillRoundedRect(x + 4, y + 70, w - 8, 18, 4);
        ov.add(badgeBg);
        ov.add(sc.add.text(x + w / 2, y + 79, tierInfo.name, {
            fontSize: '10px', color: tierInfo.color,
            fontFamily: UI_FONT, fontStyle: 'bold',
        }).setOrigin(0.5));

        if (isDone) {
            // 滿級顯示
            ov.add(sc.add.text(x + w / 2, y + h / 2 + 30, '✨ 滿級', {
                fontSize: '12px', color: '#ffd700', fontFamily: UI_FONT, fontStyle: 'bold',
            }).setOrigin(0.5));
            return;
        }

        // 分隔線
        const sg = sc.add.graphics();
        sg.lineStyle(1, 0x222244, 1);
        sg.lineBetween(x + 6, y + 94, x + w - 6, y + 94);
        ov.add(sg);

        // 下一個品質
        const nextTier = TIER_INFO[currentTier + 1];
        ov.add(sc.add.text(x + w / 2, y + 100, `↑ ${nextTier.name}`, {
            fontSize: '10px', color: nextTier.color, fontFamily: UI_FONT,
        }).setOrigin(0.5));

        // 費用
        const costs = UPGRADE_COSTS[dishType][currentTier];
        let costStr = `💰$${costs.money}`;
        if (costs.ingredients > 0) costStr += ` 🥩×${costs.ingredients}`;
        if (costs.spices      > 0) costStr += ` 🌿×${costs.spices}`;
        ov.add(sc.add.text(x + w / 2, y + 114, costStr, {
            fontSize: '10px', color: '#f1c40f', fontFamily: UI_FONT,
        }).setOrigin(0.5));

        // 是否負擔得起
        const canAfford = sc.money >= costs.money &&
                          sc.ingredients >= costs.ingredients &&
                          sc.spices      >= costs.spices;

        // 升級按鈕
        const btnY   = y + h - 18;
        const btnW   = w - 12;
        const btnCol = canAfford ? 0x1a3a1a : 0x1e1e1e;
        const btnBdr = canAfford ? cat.color : 0x333333;
        const btn = sc.add.rectangle(x + w / 2, btnY, btnW, 26, btnCol)
            .setStrokeStyle(1, btnBdr)
            .setOrigin(0.5);
        ov.add(btn);
        ov.add(sc.add.text(x + w / 2, btnY, canAfford ? '研究升級' : '資源不足', {
            fontSize: '10px',
            color: canAfford ? '#a5d6a7' : '#555',
            fontFamily: UI_FONT, fontStyle: 'bold',
        }).setOrigin(0.5));

        if (canAfford) {
            btn.setInteractive({ useHandCursor: true });
            btn.on('pointerover', () => btn.setFillStyle(0x2e7d32));
            btn.on('pointerout',  () => btn.setFillStyle(btnCol));
            btn.on('pointerdown', () => sc.upgradeDish(catKey, dishType, dishIdx));
        }
    }

    // ── 特別菜品 3 欄大卡 ────────────────────────────────

    _buildSpecialSection(x, y, w, h) {
        const sc    = this.scene;
        const names = DISHES[this.catKey].special;
        const GAP   = 10;
        const cardW = Math.floor((w - GAP * (names.length - 1)) / names.length);
        const cardH = h;

        names.forEach((_, idx) => {
            const cx  = x + idx * (cardW + GAP);
            const req = SPECIAL_SLOT_PROSPERITY_REQ[idx] || 0;
            if (sc.prosperity < req) {
                this._buildLockedSpecialCard(cx, y, cardW, cardH, this.catKey, idx, req);
            } else {
                this._buildSpecialCard(cx, y, cardW, cardH, this.catKey, idx);
            }
        });
    }

    // ── 繁榮度鎖定提示（單一特別菜品格）──────────────────

    _buildLockedSpecialCard(x, y, w, h, catKey, dishIdx, requiredProsperity) {
        const sc  = this.scene;
        const ov  = this.overlay;
        const cat = DISHES[catKey];
        const dishName = cat.special[dishIdx];

        const cg = sc.add.graphics();
        cg.fillStyle(0x0c0c18, 1);
        cg.fillRoundedRect(x, y, w, h, 10);
        cg.lineStyle(2, 0x333344, 0.7);
        cg.strokeRoundedRect(x, y, w, h, 10);
        ov.add(cg);

        ov.add(sc.add.text(x + w / 2, y + h / 2 - 34, '🔒', { fontSize: '36px' }).setOrigin(0.5));
        ov.add(sc.add.text(x + w / 2, y + h / 2 + 8, dishName, {
            fontSize: '12px', color: '#555', fontFamily: UI_FONT, fontStyle: 'bold',
            wordWrap: { width: w - 16 }, align: 'center',
        }).setOrigin(0.5));
        ov.add(sc.add.text(x + w / 2, y + h / 2 + 32, `需要繁榮度 ${requiredProsperity}`, {
            fontSize: '11px', color: '#e57373', fontFamily: UI_FONT, fontStyle: 'bold',
        }).setOrigin(0.5));
        ov.add(sc.add.text(x + w / 2, y + h / 2 + 50, `🏙 目前繁榮度 ${sc.prosperity}`, {
            fontSize: '10px', color: '#555', fontFamily: UI_FONT,
        }).setOrigin(0.5));
    }

    _buildSpecialCard(x, y, w, h, catKey, dishIdx) {
        const sc  = this.scene;
        const ov  = this.overlay;
        const cat = DISHES[catKey];

        const dishName    = cat.special[dishIdx];
        const currentTier = sc.dishTiers[catKey].special[dishIdx];
        const maxTier     = MAX_TIER.special;  // 4

        // 卡背景
        const cg = sc.add.graphics();
        cg.fillStyle(0x11111e, 1);
        cg.fillRoundedRect(x, y, w, h, 10);
        cg.lineStyle(2, cat.color, 0.7);
        cg.strokeRoundedRect(x, y, w, h, 10);
        ov.add(cg);

        // 菜品 emoji 圖示
        const specialEmoji = (DISH_EMOJIS[catKey]?.special?.[dishIdx]) || cat.icon;
        ov.add(sc.add.text(x + w / 2, y + 8, specialEmoji, {
            fontSize: '38px',
        }).setOrigin(0.5, 0));

        // 標題
        ov.add(sc.add.text(x + w / 2, y + 52, `⭐ ${dishName}`, {
            fontSize: '13px', color: cat.textColor,
            fontFamily: UI_FONT, fontStyle: 'bold',
            wordWrap: { width: w - 16 }, align: 'center',
        }).setOrigin(0.5, 0));

        // 等級進度圓點
        const dotY = y + 76;
        const tierNames = ['試吃', '一般', '美食', '獨特', '畢生'];
        const dotSpacing = (w - 24) / 4;
        for (let t = 0; t <= maxTier; t++) {
            const dx = x + 12 + t * dotSpacing;
            const filled = t <= currentTier;
            const dg = sc.add.graphics();
            dg.fillStyle(filled ? TIER_INFO[t].accent : 0x222222, 1);
            dg.fillCircle(dx, dotY, filled ? 7 : 5);
            if (t < currentTier) {
                dg.lineStyle(1, 0x888888, 0.5);
                dg.lineBetween(dx + 7, dotY, dx + dotSpacing - 7, dotY);
            }
            ov.add(dg);
            ov.add(sc.add.text(dx, dotY + 12, tierNames[t], {
                fontSize: '8px', color: filled ? TIER_INFO[t].color : '#444',
                fontFamily: UI_FONT,
            }).setOrigin(0.5));
        }

        // 分隔線
        const sg = sc.add.graphics();
        sg.lineStyle(1, 0x2a2a44, 1);
        sg.lineBetween(x + 12, y + 96, x + w - 12, y + 96);
        ov.add(sg);

        // 各級升級列
        const rowH    = Math.floor((h - 106) / maxTier);
        for (let step = 0; step < maxTier; step++) {
            const ry = y + 102 + step * rowH;
            this._buildSpecialTierRow(x, ry, w, rowH - 4, catKey, dishIdx, step, currentTier);
        }
    }

    _buildSpecialTierRow(x, y, w, h, catKey, dishIdx, step, currentTier) {
        const sc  = this.scene;
        const ov  = this.overlay;
        const cat = DISHES[catKey];

        const costs    = UPGRADE_COSTS.special[step];
        const nextInfo = TIER_INFO[step + 1];

        const alreadyDone = currentTier > step;
        const isNext      = currentTier === step;
        const isLocked    = currentTier < step;

        // 行背景
        const rowG = sc.add.graphics();
        const rowFill = alreadyDone ? 0x0a1a0a
                      : isNext      ? 0x161628
                      : 0x0c0c18;
        rowG.fillStyle(rowFill, 1);
        rowG.fillRoundedRect(x + 8, y, w - 16, h, 5);
        rowG.lineStyle(1, alreadyDone ? 0x2e7d32 : isNext ? cat.color : 0x1a1a2a, 1);
        rowG.strokeRoundedRect(x + 8, y, w - 16, h, 5);
        ov.add(rowG);

        // 目標品質標籤
        const labelColor = alreadyDone ? '#4caf50' : isNext ? nextInfo.color : '#444';
        ov.add(sc.add.text(x + 20, y + h / 2, `Lv.${step}→${step + 1}  ${nextInfo.name}`, {
            fontSize: '11px', color: labelColor,
            fontFamily: UI_FONT, fontStyle: alreadyDone || isNext ? 'bold' : 'normal',
        }).setOrigin(0, 0.5));

        if (alreadyDone) {
            ov.add(sc.add.text(x + w - 20, y + h / 2, '✅', {
                fontSize: '14px',
            }).setOrigin(1, 0.5));
            return;
        }

        if (isLocked) {
            // 費用（灰色）
            let costStr = `$${costs.money}`;
            if (costs.ingredients > 0) costStr += ` + 🥩×${costs.ingredients}`;
            if (costs.spices      > 0) costStr += ` + 🌿×${costs.spices}`;
            ov.add(sc.add.text(x + w - 20, y + h / 2, `🔒 ${costStr}`, {
                fontSize: '10px', color: '#3a3a4a', fontFamily: UI_FONT,
            }).setOrigin(1, 0.5));
            return;
        }

        // isNext: 顯示費用 + 升級按鈕
        let costStr = `💰$${costs.money}`;
        if (costs.ingredients > 0) costStr += `  🥩×${costs.ingredients}`;
        if (costs.spices      > 0) costStr += `  🌿×${costs.spices}`;

        ov.add(sc.add.text(x + 20 + Math.floor(w * 0.38), y + h / 2, costStr, {
            fontSize: '10px', color: '#f1c40f', fontFamily: UI_FONT,
        }).setOrigin(0, 0.5));

        const canAfford = sc.money >= costs.money &&
                          sc.ingredients >= costs.ingredients &&
                          sc.spices      >= costs.spices;

        const btnX  = x + w - 16 - 70;
        const btnW2 = 70;
        const btnBg = canAfford ? 0x1a3a1a : 0x1a1a1a;
        const btnBr = canAfford ? cat.color : 0x333333;
        const btn = sc.add.rectangle(btnX + btnW2 / 2, y + h / 2, btnW2, h - 6, btnBg)
            .setStrokeStyle(1, btnBr);
        ov.add(btn);
        ov.add(sc.add.text(btnX + btnW2 / 2, y + h / 2, canAfford ? '研究升級' : '不足', {
            fontSize: '10px',
            color: canAfford ? '#a5d6a7' : '#555',
            fontFamily: UI_FONT, fontStyle: 'bold',
        }).setOrigin(0.5));

        if (canAfford) {
            btn.setInteractive({ useHandCursor: true });
            btn.on('pointerover', () => btn.setFillStyle(0x2e7d32));
            btn.on('pointerout',  () => btn.setFillStyle(btnBg));
            btn.on('pointerdown', () => sc.upgradeDish(catKey, 'special', dishIdx));
        }
    }

    // ── 購買區 ───────────────────────────────────────────

    _buildShopBar(y, h) {
        const sc = this.scene;
        const ov = this.overlay;
        const { PX, PW } = this;

        const barG = sc.add.graphics();
        barG.fillStyle(0x0a0a1e, 1);
        barG.fillRoundedRect(PX + 4, y + 4, PW - 8, h - 8, 8);
        barG.lineStyle(1, 0x2a2a44, 1);
        barG.strokeRoundedRect(PX + 4, y + 4, PW - 8, h - 8, 8);
        ov.add(barG);

        const mid = PX + PW / 2;
        ov.add(sc.add.text(mid, y + h / 2, '🛒  食材 & 香料商店', {
            fontSize: '11px', color: '#888', fontFamily: UI_FONT,
        }).setOrigin(0.5));

        // 食材
        const ingredientCost = Math.max(50, 150 - (sc._shopDiscount || 0));
        this._buildShopItem(PX + 60, y + h / 2, '🥩  食材', `庫存: ${sc.ingredients}`,
            `$${ingredientCost}`, () => sc.buyIngredient());

        // 香料
        const spiceCost = Math.max(80, 250 - (sc._shopDiscount || 0));
        this._buildShopItem(PX + PW - 60, y + h / 2, '🌿  香料', `庫存: ${sc.spices}`,
            `$${spiceCost}`, () => sc.buySpice());
    }

    _buildShopItem(cx, cy, label, inv, price, onBuy) {
        const sc = this.scene;
        const ov = this.overlay;
        const BW = 200, BH = 36;

        const bg = sc.add.rectangle(cx, cy, BW, BH, 0x161630)
            .setStrokeStyle(1, 0x3a3a5a)
            .setInteractive({ useHandCursor: true });
        ov.add(bg);

        ov.add(sc.add.text(cx - 80, cy - 6, label, {
            fontSize: '11px', color: '#ccc', fontFamily: UI_FONT, fontStyle: 'bold',
        }).setOrigin(0, 0.5));
        ov.add(sc.add.text(cx - 80, cy + 8, inv, {
            fontSize: '10px', color: '#888', fontFamily: UI_FONT,
        }).setOrigin(0, 0.5));

        // 買按鈕
        const buyBtn = sc.add.rectangle(cx + 72, cy, 54, 26, 0x1a3060)
            .setStrokeStyle(1, 0x1565c0)
            .setInteractive({ useHandCursor: true });
        ov.add(buyBtn);
        ov.add(sc.add.text(cx + 72, cy, `💰 ${price}`, {
            fontSize: '10px', color: '#64b5f6', fontFamily: UI_FONT, fontStyle: 'bold',
        }).setOrigin(0.5));

        buyBtn.on('pointerover',  () => buyBtn.setFillStyle(0x1e4a80));
        buyBtn.on('pointerout',   () => buyBtn.setFillStyle(0x1a3060));
        buyBtn.on('pointerdown',  onBuy);
    }

    // ── 分類效果摘要 ─────────────────────────────────────

    _getCategoryStats(catKey) {
        const sc  = this.scene;
        switch (catKey) {
            case 'appetizer': {
                const pct = Math.round((1 - sc.cfg.patienceMod) * 100);
                return `客人耐心提升 ${pct}%`;
            }
            case 'soup': {
                const extra = sc.cfg.dishPrice - 80;
                return `菜單定價已加 $${extra} (含其他升級)`;
            }
            case 'main': {
                const base = 8000;
                const pct  = Math.round((1 - sc.cfg.cookTime / base) * 100);
                return `烹飪速度提升 ${Math.max(0, pct)}%`;
            }
            case 'dessert': {
                return `外賣被動收入: $${sc.cfg.passiveIncome}/30秒`;
            }
            case 'drink': {
                const base = 12000;
                const pct  = Math.round((1 - sc.cfg.eatTime / base) * 100);
                return `翻桌速度提升 ${Math.max(0, pct)}%`;
            }
        }
        return '';
    }
}
