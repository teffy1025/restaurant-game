// ═══════════════════════════════════════════════════════
//  DecorPanel.js  —  廚具／傢具／餐桌擺放系統介面
// ═══════════════════════════════════════════════════════

// 三個分頁：廚具（廚房）／傢具（大廳）／餐桌（大廳，但目錄與傢具分開陳列）
// 傢具與餐桌共用大廳的擺放格與上限（zone 都是 'hall'）
const DECOR_TABS = [
    { key: 'kitchen',   zone: 'kitchen', label: '🍳 廚具', color: 0x1565c0 },
    { key: 'furniture', zone: 'hall',    label: '🛋️ 傢具', color: 0x8d6e00 },
    { key: 'table',     zone: 'hall',    label: '🪑 餐桌', color: 0x6d4c41 },
    { key: 'skin',      zone: null,      label: '🎨 風格', color: 0x7b1fa2 },
];

class DecorPanel {
    constructor(scene) {
        this.scene = scene;
        this.tab   = 'kitchen';   // 'kitchen' | 'furniture' | 'table'
        this.overlay = null;

        this.itemMenuOverlay  = null;
        this._placementActive = false;
        this._placementCtx    = null;
        this._ghost           = null;
        this._highlightG      = null;
        this._hitZones        = [];
        this._cancelBtn = null;
        this._cancelTxt = null;
        this._escHandler = null;

        this.PX = 8;  this.PY = 12;
        this.PW = 884; this.PH = 618;
    }

    // ── 開關 ─────────────────────────────────────────────

    open() {
        if (this.overlay) return;
        this._build();
    }

    close() {
        if (this._placementActive) this.exitPlacementMode(true);
        this._closeItemMenu();
        if (!this.overlay) return;
        const list = this.overlay.list.slice();
        list.forEach(obj => { if (obj && obj.destroy) obj.destroy(); });
        this.overlay.destroy();
        this.overlay = null;
    }

    _rebuild() {
        if (!this.overlay) return;
        const t = this.tab;
        this.close();
        this.tab = t;
        this.scene.time.delayedCall(30, () => this._build());
    }

    // ── 分頁輔助 ─────────────────────────────────────────

    _tabInfo(tabKey) { return DECOR_TABS.find(t => t.key === tabKey); }

    _configSrcForTab(tabKey) {
        if (tabKey === 'kitchen')   return KITCHENWARE_CONFIG;
        if (tabKey === 'table')     return TABLE_CONFIG;
        return FURNITURE_CONFIG;
    }

    _labelsForTab(tabKey) {
        return tabKey === 'kitchen' ? KITCHENWARE_EFFECT_LABELS : FURNITURE_EFFECT_LABELS;
    }

    // ── 主要建構 ─────────────────────────────────────────

    _build() {
        const sc = this.scene;
        const { PX, PY, PW, PH } = this;

        this.overlay = sc.add.container(0, 0).setDepth(64);

        this.overlay.add(
            sc.add.rectangle(450, 320, 900, 640, 0x000000, 0.82).setInteractive()
        );

        const pg = sc.add.graphics();
        pg.fillStyle(0x0d0d22, 1);
        pg.fillRoundedRect(PX, PY, PW, PH, 14);
        pg.lineStyle(2, 0xf39c12, 1);
        pg.strokeRoundedRect(PX, PY, PW, PH, 14);
        this.overlay.add(pg);

        const TITLE_H = 42;
        const TAB_H   = 40;
        const INFO_H  = 46;
        const titleY  = PY;
        const tabY    = PY + TITLE_H;
        const cY      = tabY + TAB_H;
        const infoY   = PY + PH - INFO_H;
        const cH      = infoY - cY;

        this._buildTitleBar(titleY, TITLE_H);
        this._buildZoneTabs(tabY, TAB_H);
        if (this.tab === 'skin') this._buildSkinCatalog(cY, cH);
        else                     this._buildCatalog(cY, cH);
        this._buildInfoBar(infoY, INFO_H);
    }

    // ── 標題列 ───────────────────────────────────────────

    _buildTitleBar(y, h) {
        const sc = this.scene;
        const ov = this.overlay;
        const { PX, PW } = this;

        ov.add(sc.add.text(PX + 22, y + h / 2, '🛠  裝潢擺放', {
            fontSize: '18px', color: '#ffe0b2', fontFamily: UI_FONT, fontStyle: 'bold',
        }).setOrigin(0, 0.5));

        ov.add(sc.add.text(PX + PW / 2, y + h / 2,
            `Lv.${sc.level}   🏙 繁榮度 ${sc.prosperity}`, {
                fontSize: '13px', color: '#aaa', fontFamily: UI_FONT,
            }).setOrigin(0.5));

        const closeBtn = sc.add.rectangle(PX + PW - 22, y + h / 2, 34, 28, 0x4a3010)
            .setStrokeStyle(1, 0xf39c12).setInteractive({ useHandCursor: true });
        ov.add(closeBtn);
        ov.add(sc.add.text(PX + PW - 22, y + h / 2, '✕', {
            fontSize: '14px', color: '#ffe0b2', fontFamily: UI_FONT, fontStyle: 'bold',
        }).setOrigin(0.5));
        closeBtn.on('pointerover', () => closeBtn.setFillStyle(0x7a4a10));
        closeBtn.on('pointerout',  () => closeBtn.setFillStyle(0x4a3010));
        closeBtn.on('pointerdown', () => this.scene.closeDecorPanel());

        const lg = sc.add.graphics();
        lg.lineStyle(1, 0x2a1a3a, 1);
        lg.lineBetween(PX + 10, y + h - 1, PX + PW - 10, y + h - 1);
        ov.add(lg);
    }

    // ── 分頁 Tab（廚具／傢具／餐桌）──────────────────────

    _buildZoneTabs(y, h) {
        const sc = this.scene;
        const ov = this.overlay;
        const { PX, PW } = this;
        const tabW = Math.floor(PW / DECOR_TABS.length);

        DECOR_TABS.forEach((tabDef, i) => {
            const isActive = tabDef.key === this.tab;
            const tx = PX + i * tabW;
            const subText = tabDef.zone
                ? `擺放格 ${sc.placedItems[tabDef.zone].length} / ${sc._slotCap(tabDef.zone)}`
                : '地板 / 壁紙樣式';

            const bg = sc.add.rectangle(tx + tabW / 2, y + h / 2, tabW - 2, h - 2,
                isActive ? tabDef.color : 0x0f0f20)
                .setStrokeStyle(1, isActive ? tabDef.color : 0x2a2a44)
                .setInteractive({ useHandCursor: true });
            ov.add(bg);

            ov.add(sc.add.text(tx + tabW / 2, y + h / 2 - 5, tabDef.label, {
                fontSize: '13px', color: isActive ? '#fff' : '#888',
                fontFamily: UI_FONT, fontStyle: isActive ? 'bold' : 'normal',
            }).setOrigin(0.5));
            ov.add(sc.add.text(tx + tabW / 2, y + h / 2 + 10, subText, {
                fontSize: '9px', color: isActive ? '#ffffffaa' : '#555', fontFamily: UI_FONT,
            }).setOrigin(0.5));

            if (!isActive) {
                bg.on('pointerover', () => bg.setFillStyle(0x1a1a30));
                bg.on('pointerout',  () => bg.setFillStyle(0x0f0f20));
                bg.on('pointerdown', () => { this.tab = tabDef.key; this._rebuild(); });
            }
        });

        const lg = sc.add.graphics();
        lg.lineStyle(1, 0x2a2a44, 1);
        lg.lineBetween(PX, y + h, PX + PW, y + h);
        ov.add(lg);
    }

    // ── 目錄卡片區 ───────────────────────────────────────

    _buildCatalog(y, h) {
        const zone   = this._tabInfo(this.tab).zone;
        const cfgSrc = this._configSrcForTab(this.tab);
        const labels = this._labelsForTab(this.tab);
        const keys   = Object.keys(cfgSrc);

        const COLS = 4, ROWS = 2;
        const GAP  = 8;
        const x0 = this.PX + 8, w = this.PW - 16;
        const cardW = Math.floor((w - GAP * (COLS - 1)) / COLS);
        const cardH = Math.floor((h - 8 - GAP * (ROWS - 1)) / ROWS);

        keys.forEach((key, idx) => {
            const col = idx % COLS;
            const row = Math.floor(idx / COLS);
            const cx = x0 + col * (cardW + GAP);
            const cy = y + 4 + row * (cardH + GAP);
            this._buildCatalogCard(cx, cy, cardW, cardH, zone, key, cfgSrc[key], labels);
        });
    }

    // 每張目錄卡不再只有單一「擺放」按鈕，而是列出 4 個品質檔次（基礎/進階/高級/頂級）
    // 讓玩家直接選擇要擺放哪一檔；沒有原地升級，要換更好的請先移除舊的再重新擺放。
    _buildCatalogCard(x, y, w, h, zone, key, cfg, labels) {
        const sc = this.scene;
        const ov = this.overlay;
        const placedCount = sc.placedItems[zone].filter(i => i.key === key).length;

        const cg = sc.add.graphics();
        cg.fillStyle(0x12122a, 1);
        cg.fillRoundedRect(x, y, w, h, 8);
        cg.lineStyle(1, 0xf39c12, 0.5);
        cg.strokeRoundedRect(x, y, w, h, 8);
        ov.add(cg);

        ov.add(sc.add.text(x + 10, y + 6, cfg.icon, { fontSize: '20px' }));
        ov.add(sc.add.text(x + 38, y + 6, cfg.label, {
            fontSize: '11px', color: '#ecf0f1', fontFamily: UI_FONT, fontStyle: 'bold',
        }));
        const subInfo = `已擺放 ${placedCount} 件` + (cfg.seats ? `　🪑${cfg.seats}人 營收×${cfg.seats / 2}` : '');
        ov.add(sc.add.text(x + 38, y + 21, subInfo, {
            fontSize: '8px', color: '#888', fontFamily: UI_FONT,
        }));

        ov.add(sc.add.text(x + 8, y + 36, cfg.desc, {
            fontSize: '8px', color: '#8899aa', fontFamily: UI_FONT,
            wordWrap: { width: w - 16 },
        }));

        const rowsTop = y + 58;
        const rowGap  = 3;
        const rowH    = Math.floor((h - (rowsTop - y) - rowGap * (cfg.maxLv - 1)) / cfg.maxLv);
        for (let t = 0; t < cfg.maxLv; t++) {
            this._buildTierRow(x, rowsTop + t * (rowH + rowGap), w, rowH, zone, key, cfg, labels, t);
        }
    }

    _buildTierRow(x, y, w, h, zone, key, cfg, labels, tierIdx) {
        const sc = this.scene;
        const ov = this.overlay;
        const cost = cfg.cost[tierIdx];
        const slotFull   = sc.placedItems[zone].length >= sc._slotCap(zone);
        const canAfford  = sc.money >= cost;
        const canPlace   = canAfford && !slotFull;

        const effectStr = labels[cfg.effect.type] ? labels[cfg.effect.type](cfg.effect.values[tierIdx]) : '';
        const prosStr   = zone === 'hall' ? `　🏙${cfg.prosperityWeight[tierIdx]}` : '';

        const btn = sc.add.rectangle(x + w / 2, y + h / 2, w - 12, h,
            canPlace ? 0x1a3a1a : 0x1a1a1a)
            .setStrokeStyle(1, canPlace ? 0x2ecc71 : 0x333333);
        ov.add(btn);

        const titleLabel = slotFull ? `${TIER_NAMES[tierIdx]}－格滿` : `${TIER_NAMES[tierIdx]}  $${cost}`;
        ov.add(sc.add.text(x + 12, y + h / 2 - 6, titleLabel, {
            fontSize: '9px', color: canPlace ? '#a5d6a7' : '#666', fontFamily: UI_FONT, fontStyle: 'bold',
        }).setOrigin(0, 0.5));
        ov.add(sc.add.text(x + 12, y + h / 2 + 7, `${effectStr}${prosStr}`, {
            fontSize: '8px', color: canPlace ? '#4fc3f7' : '#555', fontFamily: UI_FONT,
        }).setOrigin(0, 0.5));

        if (canPlace) {
            btn.setInteractive({ useHandCursor: true });
            btn.on('pointerover', () => btn.setFillStyle(0x2e7d32));
            btn.on('pointerout',  () => btn.setFillStyle(0x1a3a1a));
            btn.on('pointerdown', () => this.enterPlacementMode(zone, key, { tier: tierIdx + 1 }));
        }
    }

    // ── 底部資訊列 ──────────────────────────────────────

    _buildInfoBar(y, h) {
        const sc = this.scene;
        const ov = this.overlay;
        const { PX, PW } = this;

        const barG = sc.add.graphics();
        barG.fillStyle(0x0a0a18, 1);
        barG.fillRoundedRect(PX + 4, y + 4, PW - 8, h - 8, 8);
        barG.lineStyle(1, 0x2a2a44, 1);
        barG.strokeRoundedRect(PX + 4, y + 4, PW - 8, h - 8, 8);
        ov.add(barG);

        const hint = this.tab === 'skin'
            ? '地板／壁紙買下後永久擁有，可隨時免費切換；較高級的樣式會提升繁榮度'
            : '點選卡片「拿取擺放」後，於場景中點擊綠色高亮格確認位置；點擊已放置物件可升級／移動／移除';
        ov.add(sc.add.text(PX + PW / 2, y + h / 2, hint, {
            fontSize: '11px', color: '#888', fontFamily: UI_FONT,
        }).setOrigin(0.5));
    }

    // ─────────────────────────────────────────────────
    //  🎨 風格分頁：地板／壁紙樣式切換
    // ─────────────────────────────────────────────────

    _buildSkinCatalog(y, h) {
        const sc = this.scene;
        const ov = this.overlay;
        const x0 = this.PX + 8, w = this.PW - 16;
        const rowH = Math.floor((h - 8) / SKIN_CATEGORY_KEYS.length);

        SKIN_CATEGORY_KEYS.forEach((cat, r) => {
            const ry = y + 4 + r * rowH;

            ov.add(sc.add.text(x0 + 4, ry + 2, SKIN_CATEGORY_LABELS[cat], {
                fontSize: '12px', color: '#ffe0b2', fontFamily: UI_FONT, fontStyle: 'bold',
            }));

            const catalog = skinCatalogFor(cat);
            const keys = Object.keys(catalog);
            const GAP = 8;
            const cardW = Math.floor((w - GAP * (keys.length - 1)) / keys.length);
            const cardH = rowH - 26;
            keys.forEach((styleKey, i) => {
                this._buildSkinCard(x0 + i * (cardW + GAP), ry + 22, cardW, cardH, cat, styleKey, catalog[styleKey]);
            });
        });
    }

    _buildSkinCard(x, y, w, h, cat, styleKey, style) {
        const sc = this.scene;
        const ov = this.overlay;
        const isCurrent = sc.decorSkin.current[cat] === styleKey;
        const isOwned   = sc.decorSkin.owned[cat].includes(styleKey);
        const canAfford = sc.money >= style.cost;
        const isWall    = cat.startsWith('wall');

        // 卡片底（使用中：金框亮底）
        const border = isCurrent ? 0xf5b840 : (isOwned ? 0x2ecc71 : (canAfford ? 0x4a5a7a : 0x333344));
        const cg = sc.add.graphics();
        cg.fillStyle(isCurrent ? 0x2a2210 : 0x12122a, 1);
        cg.fillRoundedRect(x, y, w, h, 8);
        cg.lineStyle(isCurrent ? 2 : 1, border, 1);
        cg.strokeRoundedRect(x, y, w, h, 8);
        ov.add(cg);

        // 色樣預覽（地板：雙色棋盤；牆面：三階色塊）
        const sw = 46, sh = h - 16, sx = x + 8, sy = y + 8;
        const pg = sc.add.graphics();
        if (isWall) {
            const [c0, c1, c2] = style.colors;
            const half = Math.floor(sh / 2);
            pg.fillStyle(c0, 1); pg.fillRect(sx, sy, sw, half);
            pg.fillStyle(c1, 1); pg.fillRect(sx, sy + half, Math.floor(sw / 2), sh - half);
            pg.fillStyle(c2, 1); pg.fillRect(sx + Math.floor(sw / 2), sy + half, Math.ceil(sw / 2), sh - half);
        } else {
            const [c0, c1] = style.colors;
            const tw = Math.floor(sw / 2), th = Math.floor(sh / 2);
            pg.fillStyle(c0, 1);
            pg.fillRect(sx, sy, tw, th);
            pg.fillRect(sx + tw, sy + th, sw - tw, sh - th);
            pg.fillStyle(c1, 1);
            pg.fillRect(sx + tw, sy, sw - tw, th);
            pg.fillRect(sx, sy + th, tw, sh - th);
        }
        pg.lineStyle(1, 0x000000, 0.45);
        pg.strokeRect(sx, sy, sw, sh);
        ov.add(pg);

        // 名稱 + 繁榮度
        ov.add(sc.add.text(x + sw + 16, y + 8, `${style.icon} ${style.label}`, {
            fontSize: '11px', color: isCurrent ? '#ffe082' : '#ecf0f1',
            fontFamily: UI_FONT, fontStyle: 'bold',
        }));
        if (style.prosperityWeight > 0) {
            ov.add(sc.add.text(x + sw + 16, y + 25, `🏙 繁榮度 +${style.prosperityWeight}`, {
                fontSize: '9px', color: '#4fc3f7', fontFamily: UI_FONT,
            }));
        }

        // 狀態列
        let stText, stColor;
        if (isCurrent)    { stText = '✅ 使用中';   stColor = '#f5b840'; }
        else if (isOwned) { stText = '▶ 點擊套用'; stColor = '#2ecc71'; }
        else              { stText = `💰 $${style.cost} 購買並套用`; stColor = canAfford ? '#a5d6a7' : '#e57373'; }
        ov.add(sc.add.text(x + sw + 16, y + h - 20, stText, {
            fontSize: '10px', color: stColor, fontFamily: UI_FONT, fontStyle: 'bold',
        }));

        // 點擊：套用（未擁有時由 applyDecorSkin 處理扣款購買）
        if (!isCurrent) {
            const hit = sc.add.rectangle(x + w / 2, y + h / 2, w, h, 0xffffff, 0.001)
                .setInteractive({ useHandCursor: true });
            ov.add(hit);
            hit.on('pointerover', () => cg.setAlpha(0.8));
            hit.on('pointerout',  () => cg.setAlpha(1));
            hit.on('pointerdown', () => sc.applyDecorSkin(cat, styleKey));
        }
    }

    // ─────────────────────────────────────────────────
    //  擺放模式（游標跟隨 + 高亮空格）
    // ─────────────────────────────────────────────────

    enterPlacementMode(zone, key, opts = {}) {
        if (this._placementActive) this.exitPlacementMode(true);
        this._placementActive = true;
        this._placementCtx = { zone, key, tier: opts.tier || 1, moveItemId: opts.moveItemId || null };

        if (this.overlay) this.overlay.setAlpha(0.25);
        this._closeItemMenu();

        const cfg = this.scene._zoneConfig(zone)[key];
        this._drawCellHighlights(zone, this._placementCtx.moveItemId);
        this._startGhost(cfg.icon);
        this._drawCancelButton();

        this._escHandler = () => this.exitPlacementMode(true);
        this.scene.input.keyboard.on('keydown-ESC', this._escHandler);
    }

    _drawCellHighlights(zone, moveItemId) {
        const g = this.scene.add.graphics().setDepth(70);
        const cells = this.scene._zoneCells(zone);
        this._hitZones = [];

        cells.forEach(([col, row]) => {
            const free = this.scene._cellFree(zone, col, row, moveItemId);
            const color = free ? 0x2ecc71 : 0xe74c3c;
            this.scene._isoTile(g, col, row, color, free ? 0.4 : 0.25);

            if (free) {
                const { x, y } = this.scene.toIso(col, row);
                const hit = this.scene.add.rectangle(x, y + 10, 74, 42, 0xffffff, 0.001)
                    .setDepth(71).setInteractive({ useHandCursor: true });
                hit.on('pointerdown', () => this._confirmPlacementAt(col, row));
                this._hitZones.push(hit);
            }
        });
        this._highlightG = g;
    }

    _startGhost(icon) {
        const scene = this.scene;
        this._ghost = scene.add.text(450, 320, icon, { fontSize: '24px' })
            .setOrigin(0.5).setDepth(72).setAlpha(0.9);
        this._pointerMoveHandler = (pointer) => {
            if (this._ghost) this._ghost.setPosition(pointer.x, pointer.y);
        };
        scene.input.on('pointermove', this._pointerMoveHandler);
    }

    _stopGhost() {
        if (this._ghost) { this._ghost.destroy(); this._ghost = null; }
        if (this._pointerMoveHandler) {
            this.scene.input.off('pointermove', this._pointerMoveHandler);
            this._pointerMoveHandler = null;
        }
    }

    _drawCancelButton() {
        const scene = this.scene;
        const btn = scene.add.rectangle(450, 600, 160, 34, 0x4a1414)
            .setStrokeStyle(1, 0xe74c3c).setDepth(72).setInteractive({ useHandCursor: true });
        const txt = scene.add.text(450, 600, '✕ 取消擺放 (ESC)', {
            fontSize: '13px', color: '#ff8a80', fontFamily: UI_FONT, fontStyle: 'bold',
        }).setOrigin(0.5).setDepth(73);
        btn.on('pointerover', () => btn.setFillStyle(0x6a1c1c));
        btn.on('pointerout',  () => btn.setFillStyle(0x4a1414));
        btn.on('pointerdown', () => this.exitPlacementMode(true));
        this._cancelBtn = btn;
        this._cancelTxt = txt;
    }

    _confirmPlacementAt(col, row) {
        const { zone, key, tier, moveItemId } = this._placementCtx;
        const ok = moveItemId
            ? this.scene.confirmMove(zone, moveItemId, col, row)
            : this.scene.placeItem(zone, key, col, row, tier);
        if (ok) this.exitPlacementMode(false);
    }

    exitPlacementMode(cancelled) {
        if (!this._placementActive) return;
        this._placementActive = false;

        if (this._highlightG) { this._highlightG.destroy(); this._highlightG = null; }
        this._hitZones.forEach(h => h.destroy());
        this._hitZones = [];
        this._stopGhost();
        if (this._cancelBtn) { this._cancelBtn.destroy(); this._cancelBtn = null; }
        if (this._cancelTxt) { this._cancelTxt.destroy(); this._cancelTxt = null; }
        if (this._escHandler) {
            this.scene.input.keyboard.off('keydown-ESC', this._escHandler);
            this._escHandler = null;
        }

        this._placementCtx = null;
        if (this.overlay) { this.overlay.setAlpha(1); this._rebuild(); }
    }

    // ─────────────────────────────────────────────────
    //  已放置物件：右鍵選單（升級／移動／移除）
    // ─────────────────────────────────────────────────

    openItemMenu(zone, itemId) {
        if (this._placementActive) return;
        this._closeItemMenu();

        const scene = this.scene;
        const item  = scene.placedItems[zone].find(i => i.id === itemId);
        if (!item) return;
        const cfg = scene._zoneConfig(zone)[item.key];

        const ov = scene.add.container(0, 0).setDepth(75);
        this.itemMenuOverlay = ov;

        const mask = scene.add.rectangle(450, 320, 900, 640, 0x000000, 0.55).setInteractive();
        ov.add(mask);
        mask.on('pointerdown', () => this._closeItemMenu());

        const W = 260, H = 210, cx = 450, cy = 320;
        const bg = scene.add.graphics();
        bg.fillStyle(0x14142a, 1);
        bg.fillRoundedRect(cx - W / 2, cy - H / 2, W, H, 12);
        bg.lineStyle(2, 0xf39c12, 1);
        bg.strokeRoundedRect(cx - W / 2, cy - H / 2, W, H, 12);
        ov.add(bg);
        // 擋住點擊冒泡到背後遮罩
        ov.add(scene.add.rectangle(cx, cy, W, H, 0x000000, 0.001).setInteractive());

        const tierIdx = item.level - 1;
        const labels  = zone === 'kitchen' ? KITCHENWARE_EFFECT_LABELS : FURNITURE_EFFECT_LABELS;
        const effectStr = labels[cfg.effect.type] ? labels[cfg.effect.type](cfg.effect.values[tierIdx]) : '';

        ov.add(scene.add.text(cx, cy - H / 2 + 26, `${cfg.icon} ${cfg.label}`, {
            fontSize: '16px', color: '#ffe0b2', fontFamily: UI_FONT, fontStyle: 'bold',
        }).setOrigin(0.5));
        ov.add(scene.add.text(cx, cy - H / 2 + 48, `品質：${TIER_NAMES[tierIdx]}（${item.level}/${cfg.maxLv}）`, {
            fontSize: '12px', color: '#ccc', fontFamily: UI_FONT,
        }).setOrigin(0.5));
        ov.add(scene.add.text(cx, cy - H / 2 + 66, `目前效果：${effectStr}`, {
            fontSize: '11px', color: '#4fc3f7', fontFamily: UI_FONT,
        }).setOrigin(0.5));
        ov.add(scene.add.text(cx, cy - H / 2 + 84, '要換更好的品質，請先移除再重新擺放', {
            fontSize: '9px', color: '#777', fontFamily: UI_FONT,
        }).setOrigin(0.5));

        this._menuButton(ov, cx, cy + 6, 220, 32, '✋ 移動位置',
            0x14304a, 0x3498db,
            () => { this._closeItemMenu(); this.startMoveItem(zone, itemId); });

        this._menuButton(ov, cx, cy + 46, 220, 32, '🗑 移除 (退還 50% 費用)',
            0x3a1414, 0xe74c3c,
            () => { scene.removeItem(zone, itemId); this._closeItemMenu(); });

        this._menuButton(ov, cx, cy + H / 2 - 20, 100, 26, '關閉',
            0x1a1a1a, 0x555555, () => this._closeItemMenu());
    }

    startMoveItem(zone, itemId) {
        const item = this.scene.placedItems[zone].find(i => i.id === itemId);
        if (!item) return;
        this.enterPlacementMode(zone, item.key, { moveItemId: itemId });
    }

    _closeItemMenu() {
        if (this.itemMenuOverlay) { this.itemMenuOverlay.destroy(); this.itemMenuOverlay = null; }
    }

    _menuButton(ov, cx, cy, w, h, label, fill, stroke, onClick, disabled = false) {
        const scene = this.scene;
        const btn = scene.add.rectangle(cx, cy, w, h, fill).setStrokeStyle(1, stroke);
        ov.add(btn);
        ov.add(scene.add.text(cx, cy, label, {
            fontSize: '12px', color: disabled ? '#555' : '#eee', fontFamily: UI_FONT, fontStyle: 'bold',
        }).setOrigin(0.5));
        if (!disabled) {
            btn.setInteractive({ useHandCursor: true });
            btn.on('pointerover', () => btn.setAlpha(0.8));
            btn.on('pointerout',  () => btn.setAlpha(1));
            btn.on('pointerdown', onClick);
        }
        return btn;
    }
}
