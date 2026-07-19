class BootScene extends Phaser.Scene {
    constructor() {
        super({ key: 'BootScene' });
    }

    preload() {
        const W = 900, H = 640;

        // ── 漸層背景 + 裝飾光暈 ──────────────────────────
        const bg = this.add.graphics();
        bg.fillGradientStyle(0x16263f, 0x16263f, 0x080f1c, 0x080f1c, 1);
        bg.fillRect(0, 0, W, H);

        // 標題後方光暈（多層同心圓模擬柔光）
        const glow = this.add.graphics();
        for (let i = 6; i >= 1; i--) {
            glow.fillStyle(0xf5b840, 0.028 * i);
            glow.fillCircle(W / 2, H / 2 - 60, 30 + i * 26);
        }

        // 浮動裝飾 emoji（低調氛圍）
        const deco = ['🍜', '🍰', '🥟', '🧋', '🍔', '🍲'];
        deco.forEach((d, i) => {
            const dx = 120 + (i % 3) * 300 + (i * 53) % 60;
            const dy = i < 3 ? 110 : 520;
            const t = this.add.text(dx, dy, d, { fontSize: '30px' })
                .setOrigin(0.5).setAlpha(0.16);
            this.tweens.add({
                targets: t, y: dy - 14, duration: 2400 + i * 300,
                yoyo: true, repeat: -1, ease: 'Sine.easeInOut',
            });
        });

        // ── 主標題 ────────────────────────────────────────
        const bowl = this.add.text(W / 2, H / 2 - 96, '🍜', { fontSize: '64px' }).setOrigin(0.5);
        this.tweens.add({
            targets: bowl, y: H / 2 - 104, duration: 1600,
            yoyo: true, repeat: -1, ease: 'Sine.easeInOut',
        });

        this.titleText = this.add.text(W / 2, H / 2 - 10, '我的餐廳', TXT(46, THEME.goldStr, {
            fontStyle: '900',
            stroke: '#3a2604', strokeThickness: 6,
            shadow: { offsetX: 0, offsetY: 4, color: '#000000', blur: 14, fill: true },
        })).setOrigin(0.5);

        this.subText = this.add.text(W / 2, H / 2 + 34, '─  環遊世界的美食之旅  ─', TXT(14, THEME.inkMute, {
            fontStyle: '500',
        })).setOrigin(0.5);

        this.loadingTxt = this.add.text(W / 2, H / 2 + 96, '載入中…', TXT(13, THEME.inkSoft)).setOrigin(0.5);

        // ── 進度條（圓角、含光澤）────────────────────────
        const barW = 320, barH = 12, barX = W / 2 - barW / 2, barY = H / 2 + 122;
        const barBg = this.add.graphics();
        barBg.fillStyle(0x0a1524, 1);
        barBg.fillRoundedRect(barX - 2, barY - 2, barW + 4, barH + 4, 8);
        barBg.lineStyle(1, 0x2c4a6e, 1);
        barBg.strokeRoundedRect(barX - 2, barY - 2, barW + 4, barH + 4, 8);

        this.barFg = this.add.graphics();
        this._drawBar = (v) => {
            this.barFg.clear();
            if (v <= 0) return;
            const w = Math.max(barH, barW * v);
            this.barFg.fillStyle(0xf5b840, 1);
            this.barFg.fillRoundedRect(barX, barY, w, barH, 6);
            this.barFg.fillStyle(0xffffff, 0.3);
            this.barFg.fillRoundedRect(barX, barY, w, barH / 2, { tl: 6, tr: 6, bl: 0, br: 0 });
        };
        this._drawBar(0.05);

        this.load.on('progress', v => this._drawBar(Math.max(0.05, v)));
        this.load.on('loaderror', (file) => {
            console.warn(`素材載入失敗: ${file.key}（將使用程式繪製）`);
        });

        // 世界地圖背景：用內嵌 base64（js/WorldMapAsset.js）解碼，
        // file:// 直接雙擊開啟也能運作（一般載入器會被瀏覽器擋掉）。
        if (!this.textures.exists('worldMap')) {
            this.textures.addBase64('worldMap', WORLD_MAP_BASE64);
        }
    }

    create() {
        // 等待：1) 最短展示時間 2) 世界地圖材質解碼完成 3) 網頁字型載入
        // 改用輪詢檢查（比事件監聽可靠，不會因事件時序漏接而卡住），
        // 並設 6 秒保險上限，逾時直接進入遊戲。
        const startedAt = this.time.now;
        let starting = false;

        let fontsReady = false;
        if (document.fonts && document.fonts.ready) {
            document.fonts.ready.then(() => {
                fontsReady = true;
                // 字型就緒後強制重繪標題（避免用替代字型渲染的快取）
                this.titleText.updateText();
                this.subText.updateText();
            });
            // 字型最多等 2.5 秒
            this.time.delayedCall(2500, () => { fontsReady = true; });
        } else {
            fontsReady = true;
        }

        this.time.addEvent({
            delay: 100, loop: true,
            callback: () => {
                if (starting) return;
                const elapsed = this.time.now - startedAt;
                const mapReady = this.textures.exists('worldMap');
                const minShown = elapsed > 900;
                const timedOut = elapsed > 6000;

                this._drawBar(Math.min(1, 0.4 + elapsed / 2200));

                if ((mapReady && fontsReady && minShown) || timedOut) {
                    starting = true;
                    this._drawBar(1);
                    this.loadingTxt.setText('準備完成！');
                    this.cameras.main.fadeOut(240, 8, 15, 28);
                    this.cameras.main.once('camerafadeoutcomplete', () => {
                        this.scene.start('WorldMapScene');
                    });
                }
            },
        });
    }
}
