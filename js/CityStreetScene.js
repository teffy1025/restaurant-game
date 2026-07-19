// ═══════════════════════════════════════════════════════
//  CityStreetScene.js  —  城市街景（大富翁式地格選店面）
//  世界地圖選城市 → 本場景選店面位置 → 選店型 → 進入經營
// ═══════════════════════════════════════════════════════

// 四個角落地標（純裝飾，不可開店）
const STREET_LANDMARKS = [
    { icon: '🏛️', name: '市政廳' },
    { icon: '🚉', name: '車站' },
    { icon: '⛲', name: '中央廣場' },
    { icon: '🌳', name: '城市公園' },
];

class CityStreetScene extends Phaser.Scene {
    constructor() { super({ key: 'CityStreetScene' }); }

    init(data) {
        this.city       = data.city;
        this.totalMoney = data.totalMoney || 0;
        this.plotsAll   = this._loadPlots();
        this.cityPlots  = this.plotsAll[this.city.id] || {};
        this._chooser   = null;
    }

    create() {
        uiFadeIn(this);
        uiSceneBg(this);

        this._buildTopBar();
        this._buildCenter();
        this._buildBoard();

        // 返回世界地圖
        const back = this.add.text(24, 25, '←  世界地圖', TXT(13, THEME.inkMute, {
            fontStyle: 'bold',
        })).setOrigin(0, 0.5).setDepth(21).setInteractive({ useHandCursor: true });
        back.on('pointerover', () => back.setColor('#ffffff'));
        back.on('pointerout',  () => back.setColor('#7d94ad'));
        back.on('pointerdown', () => this.scene.start('WorldMapScene', { totalMoney: this.totalMoney }));
    }

    // ── 街景地格持久化（依城市記錄每格開了什麼店）──────────
    _loadPlots() {
        try { return JSON.parse(localStorage.getItem('myRestaurantPlots_v1')) || {}; }
        catch (_) { return {}; }
    }

    _savePlots() {
        this.plotsAll[this.city.id] = this.cityPlots;
        try { localStorage.setItem('myRestaurantPlots_v1', JSON.stringify(this.plotsAll)); } catch (_) {}
    }

    // 每塊地的獨立餐廳存檔鍵（與 GameScene._saveKey 對應）
    _plotSaveKey(plotIdx) {
        return `myRestaurantSave_v4::${this.city.id}::${plotIdx}`;
    }

    // 讀取某塊地的經營進度摘要（沒有存檔時回傳 null）
    _plotProgress(plotIdx) {
        try {
            const raw = localStorage.getItem(this._plotSaveKey(plotIdx));
            if (!raw) return null;
            const s = JSON.parse(raw);
            return { day: s.day ?? 1, level: s.level ?? 1, money: s.money ?? 0 };
        } catch (_) { return null; }
    }

    // ── 頂部標題列 ────────────────────────────────────────
    _buildTopBar() {
        const W = 900;
        const topG = this.add.graphics().setDepth(20);
        topG.fillGradientStyle(0x10203a, 0x10203a, 0x0a1526, 0x0a1526, 0.97);
        topG.fillRect(0, 0, W, 50);
        topG.lineStyle(1, 0x2c4a6e, 0.8);
        topG.lineBetween(0, 50, W, 50);

        this.add.text(W / 2, 25, `${this.city.flag}  ${this.city.name} · 選擇店面位置`, TXT(19, THEME.goldStr, {
            fontStyle: 'bold',
            shadow: { offsetX: 0, offsetY: 2, color: '#000', blur: 6, fill: true },
        })).setOrigin(0.5).setDepth(21);
    }

    // ── 棋盤格幾何 ────────────────────────────────────────
    _boardGeometry() {
        const w = 86, h = 80, g = 4;
        const x0 = (900 - (7 * (w + g) + w)) / 2;   // 一排 = 角落 + 6 格 + 角落
        const y0 = 50 + (590 - (4 * (h + g) + h)) / 2;
        return { w, h, g, x0, y0 };
    }

    // 依大富翁順序回傳所有格子（含角落），非角落格帶 plotIdx
    _boardCells() {
        const { w, h, g, x0, y0 } = this._boardGeometry();
        const cells = [];
        let corner = 0;

        // 上排（左→右）
        for (let i = 0; i <= 7; i++) {
            const isC = i === 0 || i === 7;
            cells.push({ x: x0 + i * (w + g), y: y0, corner: isC ? corner++ : -1 });
        }
        // 右側（上→下）
        for (let r = 1; r <= 3; r++) {
            cells.push({ x: x0 + 7 * (w + g), y: y0 + r * (h + g), corner: -1 });
        }
        // 下排（右→左）
        for (let i = 7; i >= 0; i--) {
            const isC = i === 0 || i === 7;
            cells.push({ x: x0 + i * (w + g), y: y0 + 4 * (h + g), corner: isC ? corner++ : -1 });
        }
        // 左側（下→上）
        for (let r = 3; r >= 1; r--) {
            cells.push({ x: x0, y: y0 + r * (h + g), corner: -1 });
        }

        // 編上地號
        let plotIdx = 0;
        cells.forEach(c => { if (c.corner < 0) c.plotIdx = ++plotIdx; });
        return cells;
    }

    // ── 中央城市資訊 + 街道裝飾 ──────────────────────────
    _buildCenter() {
        const { w, h, g, x0, y0 } = this._boardGeometry();
        const ix0 = x0 + w + g + 2, iy0 = y0 + h + g + 2;
        const ix1 = x0 + 7 * (w + g) - g - 2, iy1 = y0 + 4 * (h + g) - g - 2;
        const cx = (ix0 + ix1) / 2, cy = (iy0 + iy1) / 2;
        const iw = ix1 - ix0, ih = iy1 - iy0;

        // 內區底板
        const bgG = this.add.graphics();
        bgG.fillStyle(0x0d1830, 1);
        bgG.fillRoundedRect(ix0, iy0, iw, ih, 12);
        bgG.lineStyle(1.5, 0x1c3050, 1);
        bgG.strokeRoundedRect(ix0, iy0, iw, ih, 12);

        // 十字街道
        const roadW = 34;
        bgG.fillStyle(0x24344e, 1);
        bgG.fillRect(ix0 + 6, cy - roadW / 2, iw - 12, roadW);
        bgG.fillRect(cx - roadW / 2, iy0 + 6, roadW, ih - 12);
        // 虛線分隔線
        bgG.fillStyle(0xf5b840, 0.5);
        for (let x = ix0 + 14; x < ix1 - 14; x += 26) bgG.fillRect(x, cy - 1, 12, 2);
        for (let y = iy0 + 14; y < iy1 - 14; y += 26) bgG.fillRect(cx - 1, y, 2, 12);

        // 四個街區的小建築裝飾
        const deco = [
            { e: '🏢', dx: -0.62, dy: -0.6 }, { e: '🏬', dx: -0.3, dy: -0.66 },
            { e: '🏪', dx: 0.34, dy: -0.6 },  { e: '🏦', dx: 0.62, dy: -0.64 },
            { e: '🏨', dx: -0.6, dy: 0.52 },  { e: '🏫', dx: -0.32, dy: 0.6 },
            { e: '🏥', dx: 0.32, dy: 0.55 },  { e: '🏭', dx: 0.62, dy: 0.6 },
        ];
        deco.forEach(d => {
            this.add.text(cx + d.dx * (iw / 2 - 26), cy + d.dy * (ih / 2 - 26), d.e,
                { fontSize: '20px' }).setOrigin(0.5).setAlpha(0.55);
        });

        // 城市名 + 資訊（蓋在街道上方，加陰影底板）
        const infoG = this.add.graphics();
        infoG.fillStyle(0x0a1526, 0.88);
        infoG.fillRoundedRect(cx - 150, cy - 64, 300, 128, 14);
        infoG.lineStyle(1.5, 0x2c4a6e, 1);
        infoG.strokeRoundedRect(cx - 150, cy - 64, 300, 128, 14);

        const tierCfg = TIER_CONFIG[this.city.tier];
        const tierHex = '#' + tierCfg.color.toString(16).padStart(6, '0');
        const shopCount = Object.keys(this.cityPlots).length;

        this.add.text(cx, cy - 38, `${this.city.flag}  ${this.city.name}`, TXT(24, THEME.ink, {
            fontStyle: 'bold',
        })).setOrigin(0.5);
        this.add.text(cx, cy - 12, tierCfg.label, TXT(12, tierHex, { fontStyle: 'bold' })).setOrigin(0.5);
        this.shopCountText = this.add.text(cx, cy + 10, `🏪 已開店 ${shopCount} / 18`, TXT(12, THEME.tealStr, {
            fontStyle: 'bold',
        })).setOrigin(0.5);
        this.add.text(cx, cy + 38, '點擊空地開新店 · 點擊自己的店進入經營', TXT(10.5, THEME.inkMute)).setOrigin(0.5);
    }

    // ── 一圈地格 ──────────────────────────────────────────
    _buildBoard() {
        const { w, h } = this._boardGeometry();
        const cells = this._boardCells();

        cells.forEach((cell, i) => {
            const cont = this.add.container(cell.x + w / 2, cell.y + h / 2)
                .setAlpha(0).setScale(0.6);

            if (cell.corner >= 0) this._buildLandmarkTile(cont, w, h, STREET_LANDMARKS[cell.corner]);
            else                  this._buildPlotTile(cont, w, h, cell.plotIdx);

            // 進場動畫：沿著棋盤順序依次浮現
            this.tweens.add({
                targets: cont, alpha: 1, scaleX: 1, scaleY: 1,
                duration: 260, delay: i * 35, ease: 'Back.easeOut',
            });
        });
    }

    _buildLandmarkTile(cont, w, h, lm) {
        const g = this.add.graphics();
        g.fillStyle(0x000000, 0.35);
        g.fillRoundedRect(-w / 2 + 2, -h / 2 + 4, w, h, 10);
        g.fillStyle(0x1a2c48, 1);
        g.fillRoundedRect(-w / 2, -h / 2, w, h, 10);
        g.lineStyle(1.5, 0x3a5a86, 1);
        g.strokeRoundedRect(-w / 2, -h / 2, w, h, 10);
        cont.add(g);
        cont.add(this.add.text(0, -12, lm.icon, { fontSize: '26px' }).setOrigin(0.5));
        cont.add(this.add.text(0, 22, lm.name, TXT(10, THEME.inkSoft, { fontStyle: 'bold' })).setOrigin(0.5));
    }

    _buildPlotTile(cont, w, h, plotIdx) {
        const record = this.cityPlots[plotIdx];
        const shop = record ? SHOP_TYPES.find(s => s.key === record.shopKey) : null;
        const g = this.add.graphics();

        const draw = (hover) => {
            g.clear();
            g.fillStyle(0x000000, 0.35);
            g.fillRoundedRect(-w / 2 + 2, -h / 2 + 4, w, h, 10);
            if (shop) {
                g.fillStyle(shop.darkBg, 1);
                g.fillRoundedRect(-w / 2, -h / 2, w, h, 10);
                g.fillStyle(shop.color, hover ? 0.3 : 0.16);
                g.fillRoundedRect(-w / 2, -h / 2, w, 26, { tl: 10, tr: 10, bl: 0, br: 0 });
                g.lineStyle(hover ? 2.5 : 1.5, shop.color, hover ? 1 : 0.7);
            } else {
                g.fillStyle(hover ? 0x16283f : 0x0f1c30, 1);
                g.fillRoundedRect(-w / 2, -h / 2, w, h, 10);
                g.lineStyle(hover ? 2 : 1.2, hover ? 0xf5b840 : 0x2c4a6e, hover ? 1 : 0.8);
            }
            g.strokeRoundedRect(-w / 2, -h / 2, w, h, 10);
        };
        draw(false);
        cont.add(g);

        // 地號小徽章
        cont.add(this.add.text(-w / 2 + 7, -h / 2 + 5, `${plotIdx}`, TXT(8, '#68809c', {
            fontStyle: 'bold',
        })));

        if (shop) {
            const hexColor = '#' + shop.color.toString(16).padStart(6, '0');
            cont.add(this.add.text(0, -14, shop.icon, { fontSize: '24px' }).setOrigin(0.5));
            cont.add(this.add.text(0, 12, shop.name, TXT(10, hexColor, { fontStyle: 'bold' })).setOrigin(0.5));
            const dot = this.add.circle(-24, 27, 3, 0x3ecf6e);
            this.tweens.add({ targets: dot, alpha: 0.3, duration: 800, yoyo: true, repeat: -1 });
            cont.add(dot);
            cont.add(this.add.text(-17, 27, '營業中', TXT(8, THEME.greenStr)).setOrigin(0, 0.5));
        } else {
            cont.add(this.add.text(0, -12, '🏗️', { fontSize: '20px' }).setOrigin(0.5).setAlpha(0.7));
            cont.add(this.add.text(0, 14, '空 地', TXT(10, THEME.inkMute, { fontStyle: 'bold' })).setOrigin(0.5));
            cont.add(this.add.text(0, 28, '點擊開店', TXT(8, '#68809c')).setOrigin(0.5));
        }

        const hit = this.add.rectangle(0, 0, w, h, 0xffffff, 0.001)
            .setInteractive({ useHandCursor: true });
        cont.add(hit);
        hit.on('pointerover', () => { draw(true);  this.tweens.add({ targets: cont, scaleX: 1.07, scaleY: 1.07, duration: 120 }); });
        hit.on('pointerout',  () => { draw(false); this.tweens.add({ targets: cont, scaleX: 1, scaleY: 1, duration: 120 }); });
        hit.on('pointerdown', () => {
            if (this._chooser) return;
            if (shop) this._openOwnedMenu(plotIdx, shop);
            else      this._openShopChooser(plotIdx);
        });
    }

    // ── 開店選單（選店型）────────────────────────────────
    _openShopChooser(plotIdx) {
        const ov = this.add.container(0, 0).setDepth(50);
        this._chooser = ov;

        const mask = this.add.rectangle(450, 320, 900, 640, 0x000000, 0.78).setInteractive();
        ov.add(mask);
        mask.on('pointerdown', () => this._closeChooser());

        ov.add(uiPanel(this, 110, 130, 680, 390, { radius: 16 }));
        ov.add(this.add.rectangle(450, 325, 680, 390, 0x000000, 0.001).setInteractive());

        ov.add(this.add.text(450, 158, `🏗️  在 ${plotIdx} 號地開設新店`, TXT(18, THEME.goldStr, {
            fontStyle: 'bold',
        })).setOrigin(0.5));
        ov.add(this.add.text(450, 182, '選擇店型（開店免費，店型決定可研發的菜品類別）', TXT(11, THEME.inkMute)).setOrigin(0.5));

        const cardW = 152, cardH = 250, gap = 12;
        const startX = 450 - (cardW * 4 + gap * 3) / 2;

        SHOP_TYPES.forEach((shop, i) => {
            const cx = startX + i * (cardW + gap) + cardW / 2;
            const cy = 330;
            const hexColor = '#' + shop.color.toString(16).padStart(6, '0');

            const card = this.add.container(cx, cy);
            const cg = this.add.graphics();
            const drawCard = (hover) => {
                cg.clear();
                cg.fillStyle(shop.darkBg, 1);
                cg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 12);
                cg.fillStyle(shop.color, hover ? 0.28 : 0.15);
                cg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, 70, { tl: 12, tr: 12, bl: 0, br: 0 });
                cg.lineStyle(hover ? 2.5 : 1.5, shop.color, hover ? 1 : 0.6);
                cg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 12);
            };
            drawCard(false);
            card.add(cg);

            card.add(this.add.text(0, -cardH / 2 + 36, shop.icon, { fontSize: '34px' }).setOrigin(0.5));
            card.add(this.add.text(0, -cardH / 2 + 88, shop.name, TXT(16, hexColor, { fontStyle: 'bold' })).setOrigin(0.5));
            card.add(this.add.text(0, -cardH / 2 + 112,
                shop.catLabels.map((l, j) => `${shop.catIcons[j]}${l}`).join('　'),
                TXT(10, THEME.ink)).setOrigin(0.5));
            shop.trait.forEach((t, j) => {
                card.add(this.add.text(0, -cardH / 2 + 138 + j * 18, t, TXT(9.5, THEME.inkSoft)).setOrigin(0.5));
            });

            const btn = uiButton(this, 0, cardH / 2 - 26, cardW - 20, 34, '開設', {
                fill: shop.color, textColor: '#ffffff', fontSize: 13,
                onClick: () => this._confirmOpen(plotIdx, shop),
            });
            card.add(btn.container);

            const hit = this.add.rectangle(0, 0, cardW, cardH, 0xffffff, 0.001)
                .setInteractive({ useHandCursor: true });
            card.addAt(hit, 0);
            hit.on('pointerover', () => drawCard(true));
            hit.on('pointerout',  () => drawCard(false));
            hit.on('pointerdown', () => this._confirmOpen(plotIdx, shop));

            ov.add(card);
        });

        // 取消
        const cancel = this.add.text(450, 492, '✕  取消', TXT(13, THEME.inkMute, { fontStyle: 'bold' }))
            .setOrigin(0.5).setInteractive({ useHandCursor: true });
        cancel.on('pointerover', () => cancel.setColor('#ffffff'));
        cancel.on('pointerout',  () => cancel.setColor('#7d94ad'));
        cancel.on('pointerdown', () => this._closeChooser());
        ov.add(cancel);
    }

    _closeChooser() {
        if (this._chooser) { this._chooser.destroy(); this._chooser = null; }
        if (this._chooserPanels) { this._chooserPanels.forEach(p => p.destroy()); this._chooserPanels = null; }
        this.scene.restart({ city: this.city, totalMoney: this.totalMoney });
    }

    _confirmOpen(plotIdx, shop) {
        this.cityPlots[plotIdx] = { shopKey: shop.key };
        this._savePlots();
        this.scene.start('GameScene', {
            city: this.city, shopType: shop,
            totalMoney: this.totalMoney, plotIdx,
        });
    }

    // ── 已開店的地格選單 ─────────────────────────────────
    _openOwnedMenu(plotIdx, shop) {
        const ov = this.add.container(0, 0).setDepth(50);
        this._chooser = ov;

        const mask = this.add.rectangle(450, 320, 900, 640, 0x000000, 0.7).setInteractive();
        ov.add(mask);
        mask.on('pointerdown', () => this._closeChooser());

        ov.add(uiPanel(this, 300, 210, 300, 230, { radius: 14 }));
        ov.add(this.add.rectangle(450, 325, 300, 230, 0x000000, 0.001).setInteractive());

        const hexColor = '#' + shop.color.toString(16).padStart(6, '0');
        ov.add(this.add.text(450, 244, shop.icon, { fontSize: '30px' }).setOrigin(0.5));
        ov.add(this.add.text(450, 276, `${plotIdx} 號地 · ${shop.name}`, TXT(15, hexColor, {
            fontStyle: 'bold',
        })).setOrigin(0.5));

        // 這塊地自己的經營進度（每塊地獨立存檔）
        const progress = this._plotProgress(plotIdx);
        ov.add(this.add.text(450, 296,
            progress
                ? `第 ${progress.day} 天 · Lv.${progress.level} · 資金 $${progress.money}`
                : '尚未開始經營',
            TXT(10.5, THEME.inkMute)).setOrigin(0.5));

        const enter = uiButton(this, 450, 322, 220, 40, '🍽️ 進入餐廳經營', {
            fill: THEME.gold, fontSize: 14,
            onClick: () => this.scene.start('GameScene', {
                city: this.city, shopType: shop,
                totalMoney: this.totalMoney, plotIdx,
            }),
        });
        enter.container.setDepth(51);
        ov.add(enter.container);

        const closeShop = uiButton(this, 450, 370, 220, 34, '🗑 結束營業（清除此店進度）', {
            fill: 0x8a3a34, textColor: '#ffd9d5', fontSize: 12,
            onClick: () => {
                delete this.cityPlots[plotIdx];
                this._savePlots();
                // 連同這塊地的獨立餐廳存檔一併刪除
                try { localStorage.removeItem(this._plotSaveKey(plotIdx)); } catch (_) {}
                this._closeChooser();
            },
        });
        closeShop.container.setDepth(51);
        ov.add(closeShop.container);

        const cancel = this.add.text(450, 412, '取消', TXT(12, THEME.inkMute))
            .setOrigin(0.5).setInteractive({ useHandCursor: true });
        cancel.on('pointerover', () => cancel.setColor('#ffffff'));
        cancel.on('pointerout',  () => cancel.setColor('#7d94ad'));
        cancel.on('pointerdown', () => this._closeChooser());
        ov.add(cancel);
    }
}
