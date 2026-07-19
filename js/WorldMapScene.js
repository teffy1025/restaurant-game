// ═══════════════════════════════════════════════════════
//  WorldMapScene.js  —  世界地圖 / 城市選擇
// ═══════════════════════════════════════════════════════

const WORLD_CITIES = [
    // ── 亞洲 Tier 1 ─────────────────────────────────────
    { id:'taipei',    name:'台北',     x:749, y:250, tier:1, region:'亞洲',  flag:'🇹🇼' },
    { id:'bangkok',   name:'曼谷',     x:716, y:279, tier:1, region:'亞洲',  flag:'🇹🇭' },
    { id:'hochiminh', name:'胡志明市', x:729, y:284, tier:1, region:'亞洲',  flag:'🇻🇳' },
    { id:'seoul',     name:'首爾',     x:765, y:188, tier:1, region:'亞洲',  flag:'🇰🇷' },
    { id:'shanghai',  name:'上海',     x:734, y:228, tier:1, region:'亞洲',  flag:'🇨🇳' },
    // ── 亞洲 Tier 2 ─────────────────────────────────────
    { id:'tokyo',     name:'東京',     x:801, y:188, tier:2, region:'亞洲',  flag:'🇯🇵' },
    { id:'osaka',     name:'大阪',     x:788, y:199, tier:2, region:'亞洲',  flag:'🇯🇵' },
    { id:'hongkong',  name:'香港',     x:725, y:250, tier:2, region:'亞洲',  flag:'🇭🇰' },
    { id:'singapore', name:'新加坡',   x:711, y:296, tier:2, region:'亞洲',  flag:'🇸🇬' },
    { id:'dubai',     name:'杜拜',     x:558, y:228, tier:2, region:'中東',  flag:'🇦🇪' },
    // ── 歐洲 / 亞洲 Tier 3 ──────────────────────────────
    { id:'london',    name:'倫敦',     x:430, y:111, tier:3, region:'歐洲',  flag:'🇬🇧' },
    { id:'paris',     name:'巴黎',     x:443, y:128, tier:3, region:'歐洲',  flag:'🇫🇷' },
    { id:'rome',      name:'羅馬',     x:459, y:154, tier:3, region:'歐洲',  flag:'🇮🇹' },
    { id:'beijing',   name:'北京',     x:716, y:193, tier:3, region:'亞洲',  flag:'🇨🇳' },
    { id:'newyork',   name:'紐約',     x:252, y:176, tier:3, region:'北美',  flag:'🇺🇸' },
    // ── 全球 Tier 4 ──────────────────────────────────────
    { id:'losangeles',name:'洛杉磯',   x:131, y:205, tier:4, region:'北美',  flag:'🇺🇸' },
    { id:'toronto',   name:'多倫多',   x:239, y:159, tier:4, region:'北美',  flag:'🇨🇦' },
    { id:'mexicocity',name:'墨西哥城', x:176, y:267, tier:4, region:'北美',  flag:'🇲🇽' },
    { id:'sydney',    name:'雪梨',     x:806, y:432, tier:4, region:'大洋洲', flag:'🇦🇺' },
    { id:'rio',       name:'里約熱內盧', x:324, y:449, tier:4, region:'南美', flag:'🇧🇷' },
];

const TIER_CONFIG = {
    1: { color:0x3ecf6e, label:'⭐ 入門',       setupCost:0,    spawnInterval:14000, patienceMod:0.85, priceBonus:0,  desc:'客流較少，顧客耐心佳，適合新手練習' },
    2: { color:0xf5b840, label:'⭐⭐ 普通',      setupCost:500,  spawnInterval:12000, patienceMod:1.0,  priceBonus:15, desc:'一般城市節奏，各方面平衡' },
    3: { color:0xe8554d, label:'⭐⭐⭐ 困難',    setupCost:1500, spawnInterval:10000, patienceMod:1.2,  priceBonus:35, desc:'客流旺盛，顧客急躁，高壓高收益' },
    4: { color:0xa878f0, label:'⭐⭐⭐⭐ 精英',  setupCost:5000, spawnInterval:8000,  patienceMod:1.4,  priceBonus:60, desc:'競爭激烈！需要頂尖管理能力' },
};

class WorldMapScene extends Phaser.Scene {
    constructor() { super({ key: 'WorldMapScene' }); }

    init(data) {
        this.totalMoney   = data.totalMoney || 0;
        this.selectedCity = null;
    }

    create() {
        uiFadeIn(this);
        uiSceneBg(this);

        // 整個世界地圖（背景圖＋城市標記）都放進同一個容器，
        // 之後統一縮放＋定位，避免被右側資訊面板／圖例擋住。
        this.mapContainer = this.add.container(0, 0);

        this._drawMap();
        this._createCityMarkers();
        this._layoutMapContainer();
        this._buildUI();
    }

    // ── 地圖容器縮放＋定位（避開頂部標題列／右側面板／底部圖例）─
    _layoutMapContainer() {
        const availX0 = 16, availX1 = 656;  // 右側面板從 x:668 開始
        const availY0 = 60, availY1 = 586;  // 上方標題列、下方圖例

        const scale = Math.min(
            (availX1 - availX0) / 900,
            (availY1 - availY0) / 640,
        );
        const w = 900 * scale, h = 640 * scale;
        const x = availX0 + ((availX1 - availX0) - w) / 2;
        const y = availY0 + ((availY1 - availY0) - h) / 2;

        this.mapContainer.setScale(scale).setPosition(x, y);

        // 地圖外框（陰影 + 圓角描邊，畫在螢幕座標）
        const frame = this.add.graphics().setDepth(0);
        frame.fillStyle(0x000000, 0.4);
        frame.fillRoundedRect(x - 2, y + 3, w + 4, h + 4, 10);
        frame.fillStyle(0x0d3d6b, 1);
        frame.fillRoundedRect(x - 2, y - 2, w + 4, h + 4, 10);
        frame.lineStyle(2, 0x3a6ea8, 0.9);
        frame.strokeRoundedRect(x - 2, y - 2, w + 4, h + 4, 10);
        this.mapContainer.setDepth(1);
    }

    // ── 世界地圖背景 ──────────────────────────────────────
    _drawMap() {
        const g = this.add.graphics();
        g.fillStyle(0x0d3d6b);
        g.fillRect(0, 0, 900, 640);
        this.mapContainer.add(g);

        // 以等比例縮放鋪滿畫布（避免拉伸變形），超出部分由畫布邊界裁切
        const img = this.add.image(450, 320, 'worldMap');
        const src = img.texture.getSourceImage();
        const scale = Math.max(900 / src.width, 640 / src.height);
        img.setScale(scale);
        this.mapContainer.add(img);
    }

    // ── 城市標記 ──────────────────────────────────────────
    _createCityMarkers() {
        this.cityObjs = [];

        for (const city of WORLD_CITIES) {
            const cfg = TIER_CONFIG[city.tier];
            city.color = cfg.color;

            // 脈衝外圈
            const pulse = this.add.circle(city.x, city.y, 13, cfg.color, 0.22)
                .setStrokeStyle(1.5, cfg.color, 0.65);
            this.tweens.add({
                targets: pulse, scaleX: 2.3, scaleY: 2.3, alpha: 0,
                duration: 1800, ease: 'Sine.easeOut', repeat: -1,
                delay: Math.random() * 1200,
            });

            // 主點（可點擊）：外白圈 + 色點 + 中心亮點
            // 點擊判定範圍放大到 22px（實際圓點只有 7px，太難點）
            const dot = this.add.circle(city.x, city.y, 7, cfg.color)
                .setStrokeStyle(2, 0xffffff, 0.9)
                .setInteractive({
                    hitArea: new Phaser.Geom.Circle(7, 7, 22),
                    hitAreaCallback: Phaser.Geom.Circle.Contains,
                    useHandCursor: true,
                });
            const dotCore = this.add.circle(city.x - 1.5, city.y - 1.5, 2, 0xffffff, 0.75);

            // 城市名稱
            const label = this.add.text(city.x, city.y - 13, city.name, TXT(10, '#f2f7fd', {
                fontStyle: 'bold',
                stroke: '#08243d', strokeThickness: 3,
            })).setOrigin(0.5, 1);

            this.mapContainer.add([pulse, dot, dotCore, label]);

            dot.on('pointerover', () => {
                dot.setScale(1.45);
                label.setStyle({ fontSize: '12px', color: '#ffffff' });
            });
            dot.on('pointerout', () => {
                if (this.selectedCity !== city) {
                    dot.setScale(1);
                    label.setStyle({ fontSize: '10px', color: '#f2f7fd' });
                }
            });
            dot.on('pointerdown', () => this._selectCity(city, dot, label));

            this.cityObjs.push({ city, pulse, dot, label });
        }
    }

    // ── 選擇城市 ──────────────────────────────────────────
    _selectCity(city, dot, label) {
        // 還原上一個選擇
        if (this.selectedCity) {
            const prev = this.cityObjs.find(o => o.city === this.selectedCity);
            if (prev) {
                prev.dot.setScale(1).setStrokeStyle(2, 0xffffff, 0.9);
                prev.label.setStyle({ fontSize: '10px', color: '#f2f7fd' });
            }
        }

        this.selectedCity = city;
        dot.setScale(1.6).setStrokeStyle(2.5, 0xffffff, 1);
        label.setStyle({ fontSize: '12px', color: '#ffffff' });

        this._updateInfoPanel(city);
    }

    // ── 右側資訊面板 ──────────────────────────────────────
    _buildUI() {
        const W = 900;

        // ── 頂部標題列 ────────────────────────────────────
        const topG = this.add.graphics().setDepth(20);
        topG.fillGradientStyle(0x10203a, 0x10203a, 0x0a1526, 0x0a1526, 0.97);
        topG.fillRect(0, 0, W, 50);
        topG.lineStyle(1, 0x2c4a6e, 0.8);
        topG.lineBetween(0, 50, W, 50);

        this.add.text(W/2, 25, '🌍  世界地圖 · 選擇開店城市', TXT(19, THEME.goldStr, {
            fontStyle: 'bold',
            shadow: { offsetX: 0, offsetY: 2, color: '#000', blur: 6, fill: true },
        })).setOrigin(0.5).setDepth(21);

        // ── 右側資訊面板 ──────────────────────────────────
        uiPanel(this, 668, 60, 224, 440, { radius: 14 }).setDepth(20);

        this.add.text(780, 82, '城 市 資 訊', TXT(14, THEME.tealStr, {
            fontStyle: 'bold',
        })).setOrigin(0.5).setDepth(21);

        const divG = this.add.graphics().setDepth(21);
        divG.lineStyle(1, 0x2c4a6e, 0.9);
        divG.lineBetween(684, 96, 876, 96);

        // 城市名稱（大字）
        this.infoTitle = this.add.text(780, 118, '', TXT(19, THEME.ink, {
            fontStyle: 'bold',
        })).setOrigin(0.5).setDepth(21);

        // 難度標籤
        this.infoTier = this.add.text(780, 144, '', TXT(12, THEME.goldStr, {
            fontStyle: 'bold',
        })).setOrigin(0.5).setDepth(21);

        // 內文
        this.infoText = this.add.text(780, 170, '←  點擊地圖上的城市\n     標記查看詳情', TXT(12, THEME.inkMute, {
            align: 'left', lineSpacing: 7,
            wordWrap: { width: 192, useAdvancedWrap: true },
        })).setOrigin(0.5, 0).setDepth(21);

        // 確認按鈕（初始隱藏）
        this.confirmBtn = uiButton(this, 780, 472, 192, 46, '選擇此城市', {
            fill: THEME.gold, fontSize: 15,
            onClick: () => this._goToShopSelect(),
        });
        this.confirmBtn.container.setDepth(22).setAlpha(0);
        this.confirmBtn.container.disableInteractive();

        // ── 底部圖例 ──────────────────────────────────────
        this._buildLegend();
    }

    _buildLegend() {
        uiPanel(this, 16, 594, 520, 34, { radius: 10, fillAlpha: 0.92, shadow: false }).setDepth(20);

        const items = [
            { color:0x3ecf6e, text:'⭐ 入門 免費' },
            { color:0xf5b840, text:'⭐⭐ 普通 $500' },
            { color:0xe8554d, text:'⭐⭐⭐ 困難 $1500' },
            { color:0xa878f0, text:'⭐⭐⭐⭐ 精英 $5000' },
        ];
        items.forEach((item, i) => {
            const ix = 34 + i * 128;
            this.add.circle(ix, 611, 5, item.color).setDepth(21)
                .setStrokeStyle(1, 0xffffff, 0.5);
            this.add.text(ix + 10, 611, item.text, TXT(10, THEME.inkSoft))
                .setOrigin(0, 0.5).setDepth(21);
        });
    }

    // ── 更新資訊面板 ──────────────────────────────────────
    _updateInfoPanel(city) {
        const cfg = TIER_CONFIG[city.tier];
        const canAfford = this.totalMoney >= cfg.setupCost;
        const costStr = cfg.setupCost === 0 ? '免費' : `$${cfg.setupCost}`;
        const tierHex = '#' + cfg.color.toString(16).padStart(6, '0');

        this.infoTitle.setText(`${city.flag}  ${city.name}`);
        this.infoTier.setText(cfg.label).setColor(tierHex);

        const lines = [
            `📍 地區　${city.region}`,
            `🏗️ 開店費用　${costStr}`,
            ...(canAfford ? [] : ['⚠️ 資金不足']),
            '',
            `${cfg.desc}`,
            '',
            `💰 菜品加成　+$${cfg.priceBonus}/客`,
            `👥 客流速度　${ {1:'慢',2:'中',3:'快',4:'非常快'}[city.tier] }`,
            `😊 顧客耐心　${ {1:'高',2:'中',3:'低',4:'極低'}[city.tier] }`,
        ].join('\n');

        this.infoText.setText(lines).setColor(canAfford ? '#b9c9dc' : '#c98f88');

        if (canAfford) {
            this.confirmBtn.container.setAlpha(1).setInteractive({ useHandCursor: true });
            this.confirmBtn.setText(`前往 ${city.name} 開店`);
        } else {
            this.confirmBtn.container.setAlpha(0.4).disableInteractive();
            this.confirmBtn.setText(`資金不足（需 $${cfg.setupCost}）`);
        }
    }

    // ── 前往城市街景（大富翁式選店面位置）─────────────────
    _goToShopSelect() {
        if (!this.selectedCity) return;
        const cfg = TIER_CONFIG[this.selectedCity.tier];
        if (this.totalMoney < cfg.setupCost) return;

        this.scene.start('CityStreetScene', {
            city: this.selectedCity,
            totalMoney: this.totalMoney,
        });
    }
}
