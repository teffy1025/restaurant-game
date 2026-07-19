// ═══════════════════════════════════════════════════════
//  ShopSelectScene.js  —  選擇店型
// ═══════════════════════════════════════════════════════

const SHOP_TYPES = [
    {
        key:       'dessert',
        name:      '甜品店',
        icon:      '🍰',
        categories:['appetizer','dessert'],
        catLabels: ['前菜','甜點'],
        catIcons:  ['🥗','🍮'],
        desc:      '精緻甜點與輕食小點，吸引喜愛甜食的顧客，客單價較高',
        color:     0xe91e8c,
        darkBg:    0x241020,
        trait:     ['💰 客單價高', '😊 客人耐心佳', '⚡ 出餐較快'],
    },
    {
        key:       'beverage',
        name:      '飲料店',
        icon:      '🧋',
        categories:['drink','dessert'],
        catLabels: ['飲料','甜點'],
        catIcons:  ['🥤','🍮'],
        desc:      '各式飲品搭配甜品，輕鬆愜意的消費場景，翻桌率穩定',
        color:     0x00bcd4,
        darkBg:    0x0a1e28,
        trait:     ['⚡ 翻桌率高', '🧊 品項豐富', '😊 回頭客多'],
    },
    {
        key:       'fastfood',
        name:      '快餐店',
        icon:      '🍔',
        categories:['soup','main'],
        catLabels: ['湯品','主餐'],
        catIcons:  ['🍲','🍽️'],
        desc:      '快速美味的湯品與主餐，高翻桌率帶動高營收，適合高流量城市',
        color:     0xf5a623,
        darkBg:    0x241a08,
        trait:     ['⚡ 出餐最快', '👥 客流量大', '💵 薄利多銷'],
    },
    {
        key:       'snack',
        name:      '小吃店',
        icon:      '🥟',
        categories:['main','appetizer'],
        catLabels: ['主餐','前菜'],
        catIcons:  ['🍽️','🥗'],
        desc:      '豐盛主食搭配開胃小菜，最受大眾喜愛的組合，客人滿意度最高',
        color:     0x2ecc71,
        darkBg:    0x0a2014,
        trait:     ['😊 滿意度最高', '🌟 口碑傳播', '📈 穩定成長'],
    },
];

class ShopSelectScene extends Phaser.Scene {
    constructor() { super({ key: 'ShopSelectScene' }); }

    init(data) {
        this.city       = data.city;
        this.totalMoney = data.totalMoney || 0;
    }

    create() {
        const W = 900, H = 640;
        const { city } = this;
        const tierCfg = TIER_CONFIG[city.tier];   // from WorldMapScene.js

        uiFadeIn(this);
        uiSceneBg(this);

        // ── 頂部城市資訊列 ────────────────────────────────
        const topG = this.add.graphics();
        topG.fillGradientStyle(0x10203a, 0x10203a, 0x0a1526, 0x0a1526, 0.97);
        topG.fillRect(0, 0, W, 56);
        topG.lineStyle(1, 0x2c4a6e, 0.8);
        topG.lineBetween(0, 56, W, 56);

        this.add.text(W/2, 28, `${city.flag}  ${city.name} · 選擇店型`, TXT(20, THEME.goldStr, {
            fontStyle: 'bold',
            shadow: { offsetX: 0, offsetY: 2, color: '#000', blur: 6, fill: true },
        })).setOrigin(0.5);

        // 城市難度標籤
        this.add.text(W/2, 74, `${tierCfg.label}　│　菜品加成 +$${tierCfg.priceBonus}/客　│　${tierCfg.desc}`, TXT(11, THEME.inkMute)).setOrigin(0.5);

        // ── 4 張店型卡片 ──────────────────────────────────
        const cardW = 196, cardH = 452;
        const gap   = 16;
        const totalW = cardW * 4 + gap * 3;
        const startX = (W - totalW) / 2;

        SHOP_TYPES.forEach((shop, i) => {
            const cx = startX + i * (cardW + gap) + cardW / 2;
            const cy = 100 + cardH / 2;
            this._buildCard(shop, cx, cy, cardW, cardH, i);
        });

        // ── 返回按鈕 ──────────────────────────────────────
        const back = this.add.text(24, 28, '←  返回地圖', TXT(13, THEME.inkMute, {
            fontStyle: 'bold',
        })).setOrigin(0, 0.5).setInteractive({ useHandCursor: true });
        back.on('pointerover',  () => back.setColor('#ffffff'));
        back.on('pointerout',   () => back.setColor('#7d94ad'));
        back.on('pointerdown',  () => this.scene.start('WorldMapScene', { totalMoney: this.totalMoney }));
    }

    _buildCard(shop, cx, cy, cw, ch, index) {
        const sc = this;
        const top = -ch / 2;
        const hexColor = '#' + shop.color.toString(16).padStart(6, '0');

        // 整張卡片放進 container，方便 hover 浮起與進場動畫
        const card = this.add.container(cx, cy + 24).setAlpha(0);

        // ── 卡片背景（陰影 + 圓角 + 頂部色帶）────────────
        const bg = this.add.graphics();
        const drawBg = (hover) => {
            bg.clear();
            bg.fillStyle(0x000000, 0.4);
            bg.fillRoundedRect(-cw/2 + 3, top + 6, cw, ch, 16);
            bg.fillStyle(shop.darkBg, 1);
            bg.fillRoundedRect(-cw/2, top, cw, ch, 16);
            // 頂部色帶頭圖區
            bg.fillStyle(shop.color, hover ? 0.28 : 0.18);
            bg.fillRoundedRect(-cw/2, top, cw, 118, { tl: 16, tr: 16, bl: 0, br: 0 });
            bg.lineStyle(hover ? 2.5 : 1.5, shop.color, hover ? 1 : 0.55);
            bg.strokeRoundedRect(-cw/2, top, cw, ch, 16);
        };
        drawBg(false);
        card.add(bg);

        // ── 大圖示（含底部光暈）──────────────────────────
        const iconGlow = this.add.graphics();
        for (let i = 3; i >= 1; i--) {
            iconGlow.fillStyle(shop.color, 0.05 * i);
            iconGlow.fillCircle(0, top + 58, 14 + i * 12);
        }
        card.add(iconGlow);
        const icon = this.add.text(0, top + 56, shop.icon, { fontSize: '52px' }).setOrigin(0.5);
        card.add(icon);

        // ── 店名 ─────────────────────────────────────────
        card.add(this.add.text(0, top + 140, shop.name, TXT(21, hexColor, {
            fontStyle: 'bold',
        })).setOrigin(0.5));

        // 分隔線
        const dg = this.add.graphics();
        dg.lineStyle(1, shop.color, 0.3);
        dg.lineBetween(-cw/2 + 18, top + 162, cw/2 - 18, top + 162);
        card.add(dg);

        // ── 可製作菜品 ───────────────────────────────────
        card.add(this.add.text(0, top + 178, '可 製 作 菜 品', TXT(10, THEME.inkMute)).setOrigin(0.5));

        shop.catLabels.forEach((lbl, i) => {
            card.add(this.add.text(0, top + 202 + i * 27, `${shop.catIcons[i]}  ${lbl}`, TXT(14, THEME.ink, {
                fontStyle: 'bold',
            })).setOrigin(0.5));
        });

        // 分隔線
        const dg2 = this.add.graphics();
        dg2.lineStyle(1, shop.color, 0.3);
        dg2.lineBetween(-cw/2 + 18, top + 266, cw/2 - 18, top + 266);
        card.add(dg2);

        // ── 特色標籤 ─────────────────────────────────────
        shop.trait.forEach((t, i) => {
            card.add(this.add.text(0, top + 286 + i * 23, t, TXT(11.5, THEME.inkSoft)).setOrigin(0.5));
        });

        // ── 店型說明 ─────────────────────────────────────
        card.add(this.add.text(0, top + 356, shop.desc, TXT(10.5, THEME.inkMute, {
            align: 'center', lineSpacing: 4,
            wordWrap: { width: cw - 32, useAdvancedWrap: true },
        })).setOrigin(0.5, 0));

        // ── 選擇按鈕 ─────────────────────────────────────
        const btn = uiButton(this, 0, top + ch - 36, cw - 28, 42, `開設${shop.name}`, {
            fill: shop.color, textColor: '#ffffff', fontSize: 14,
            onClick: () => sc._openShop(shop),
        });
        card.add(btn.container);

        // ── 卡片互動（hover 浮起）────────────────────────
        const hit = this.add.rectangle(0, 0, cw, ch, 0x000000, 0)
            .setInteractive({ useHandCursor: true });
        card.addAt(hit, 0);

        hit.on('pointerover', () => {
            drawBg(true);
            this.tweens.add({ targets: card, y: cy - 8, duration: 160, ease: 'Sine.easeOut' });
        });
        hit.on('pointerout', () => {
            drawBg(false);
            this.tweens.add({ targets: card, y: cy, duration: 160, ease: 'Sine.easeOut' });
        });
        hit.on('pointerdown', () => sc._openShop(shop));

        // ── 進場動畫（依序浮入）──────────────────────────
        this.tweens.add({
            targets: card, y: cy, alpha: 1,
            duration: 360, delay: 90 * index, ease: 'Back.easeOut',
        });
    }

    _openShop(shop) {
        this.scene.start('GameScene', {
            city:       this.city,
            shopType:   shop,
            totalMoney: this.totalMoney,
        });
    }
}
