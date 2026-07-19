class DayEndScene extends Phaser.Scene {
    constructor() {
        super({ key: 'DayEndScene' });
    }

    init(data) {
        this.dayData  = data;
        this.city     = data.city     || null;
        this.shopType = data.shopType || null;
    }

    create() {
        const W = 900, H = 640;
        const cx = W / 2, cy = H / 2;
        const d = this.dayData;
        const isProfit = d.profit >= 0;

        // 半透明遮罩（淡入）
        const mask = this.add.rectangle(cx, cy, W, H, 0x040910, 0.78).setAlpha(0);
        this.tweens.add({ targets: mask, alpha: 1, duration: 260 });

        // ── 結算面板（整體放進 container 做進場動畫）─────
        const panel = this.add.container(cx, cy + 30).setAlpha(0);

        const pw = 500, ph = 452, px = -pw / 2, py = -ph / 2;
        const bg = this.add.graphics();
        bg.fillStyle(0x000000, 0.5);
        bg.fillRoundedRect(px + 4, py + 8, pw, ph, 20);
        bg.fillGradientStyle(0x18294a, 0x18294a, 0x0f1c33, 0x0f1c33, 1);
        bg.fillRoundedRect(px, py, pw, ph, 20);
        bg.fillStyle(isProfit ? 0xf5b840 : 0xe8554d, 0.12);
        bg.fillRoundedRect(px, py, pw, 74, { tl: 20, tr: 20, bl: 0, br: 0 });
        bg.lineStyle(2, isProfit ? 0xf5b840 : 0xe8554d, 0.9);
        bg.strokeRoundedRect(px, py, pw, ph, 20);
        panel.add(bg);

        // ── 標題 ──────────────────────────────────────────
        const emoji = isProfit ? '🌟' : '😓';
        panel.add(this.add.text(0, py + 38, `${emoji}  第 ${d.day} 天結束`, TXT(26, THEME.goldStr, {
            fontStyle: 'bold',
            shadow: { offsetX: 0, offsetY: 2, color: '#000', blur: 8, fill: true },
        })).setOrigin(0.5));

        if (this.city && this.shopType) {
            panel.add(this.add.text(0, py + 64, `${this.city.flag} ${this.city.name} · ${this.shopType.icon} ${this.shopType.name}`,
                TXT(11, THEME.inkMute)).setOrigin(0.5));
        }

        // ── 統計項目 ──────────────────────────────────────
        const fmt = (n) => n.toLocaleString('en-US');
        this._statRow(panel, py + 106, '👥', '今日服務客人', `${d.customersServed} 位`, '#eef4fb');
        this._statRow(panel, py + 148, '💰', '今日營收',     `$${fmt(d.revenue)}`,      '#4fd87e');
        this._statRow(panel, py + 190, '🧾', '員工薪資',     `-$${fmt(d.salary)}`,      '#ef6c62');

        // 分隔線
        const hl = this.add.graphics();
        hl.lineStyle(1, 0x2c4a6e, 0.9);
        hl.lineBetween(px + 40, py + 222, px + pw - 40, py + 222);
        panel.add(hl);

        // ── 淨利潤（大字強調）────────────────────────────
        const profitColor = isProfit ? '#4fd87e' : '#ef6c62';
        const profitSign  = isProfit ? '+' : '';
        panel.add(this.add.text(px + 44, py + 252, '淨利潤', TXT(18, THEME.ink, {
            fontStyle: 'bold',
        })).setOrigin(0, 0.5));
        panel.add(this.add.text(px + pw - 44, py + 252, `${profitSign}$${fmt(d.profit)}`, TXT(24, profitColor, {
            fontStyle: 'bold',
        })).setOrigin(1, 0.5));

        this._statRow(panel, py + 296, '🏦', '目前資金', `$${fmt(d.money)}`, '#f5b840');

        // ── 提示訊息 & 按鈕 ───────────────────────────────
        if (d.money < 0) {
            panel.add(this.add.text(0, py + 340, '⚠️  資金歸零，遊戲結束！', TXT(15, THEME.redStr, {
                fontStyle: 'bold',
            })).setOrigin(0.5));
            const btn = uiButton(this, 0, py + 396, 240, 50, '🗺  回世界地圖', {
                fill: THEME.red, textColor: '#ffffff', fontSize: 15,
                onClick: () => {
                    this.scene.stop();
                    this.scene.stop('GameScene');
                    this.scene.start('WorldMapScene');
                },
            });
            panel.add(btn.container);
        } else {
            const tip = d.profit < 0
                ? { text: '⚠️  今日虧損，請加快服務速度！', color: '#f0a95a' }
                : { text: `✅  累計服務 ${d.totalServed} 位顧客`,  color: '#4fd87e' };
            panel.add(this.add.text(0, py + 340, tip.text, TXT(13, tip.color)).setOrigin(0.5));

            const nextBtn = uiButton(this, -104, py + 396, 216, 50, '☀️  繼續下一天', {
                fill: THEME.gold, fontSize: 15,
                onClick: () => {
                    this.scene.get('GameScene').startNewDay();
                    this.scene.stop();
                },
            });
            panel.add(nextBtn.container);

            const mapBtn = uiButton(this, 130, py + 396, 190, 50, '🗺  世界地圖', {
                fill: 0x33507a, textColor: '#eef4fb', fontSize: 15,
                onClick: () => {
                    this.scene.stop();
                    this.scene.stop('GameScene');
                    this.scene.start('WorldMapScene');
                },
            });
            panel.add(mapBtn.container);
        }

        // 進場動畫：上滑 + 淡入
        this.tweens.add({
            targets: panel, y: cy, alpha: 1,
            duration: 340, ease: 'Back.easeOut',
        });
    }

    _statRow(panel, y, icon, label, value, valueColor) {
        panel.add(this.add.text(-206, y, `${icon}  ${label}`, TXT(14, THEME.inkSoft)).setOrigin(0, 0.5));
        panel.add(this.add.text(206, y, value, TXT(15, valueColor, {
            fontStyle: 'bold',
        })).setOrigin(1, 0.5));
    }
}
