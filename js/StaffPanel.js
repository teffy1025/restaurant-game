// ═══════════════════════════════════════════════════════
//  StaffPanel.js  —  人事管理介面
// ═══════════════════════════════════════════════════════

class StaffPanel {
    constructor(scene) {
        this.scene   = scene;
        this.type    = 'chef';   // 'chef' | 'waiter' | 'cashier'
        this.overlay = null;

        this.PX = 8;  this.PY = 12;
        this.PW = 884; this.PH = 618;
    }

    open(savedState) {
        if (this.overlay) return;
        if (savedState?.type) this.type = savedState.type;
        this.scene._syncStaffWithCfg();
        this._build();
    }

    close() {
        if (!this.overlay) return;
        const list = this.overlay.list.slice();
        list.forEach(obj => { if (obj && obj.destroy) obj.destroy(); });
        this.overlay.destroy();
        this.overlay = null;
    }

    _rebuild() {
        const t = this.type;
        this.close();
        this.type = t;
        this.scene.time.delayedCall(60, () => this._build());
    }

    // ── 主要建構 ─────────────────────────────────────────

    _build() {
        const sc = this.scene;
        const { PX, PY, PW, PH } = this;

        this.overlay = sc.add.container(0, 0).setDepth(62);

        // 背景遮罩
        this.overlay.add(
            sc.add.rectangle(450, 320, 900, 640, 0x000000, 0.82).setInteractive()
        );

        // 面板背景
        const pg = sc.add.graphics();
        pg.fillStyle(0x0d0d22, 1);
        pg.fillRoundedRect(PX, PY, PW, PH, 14);
        pg.lineStyle(2, 0x4a148c, 1);
        pg.strokeRoundedRect(PX, PY, PW, PH, 14);
        this.overlay.add(pg);

        const TITLE_H = 42;
        const TAB_H   = 40;
        const INFO_H  = 60;
        const titleY  = PY;
        const tabY    = PY + TITLE_H;
        const cY      = tabY + TAB_H;
        const infoY   = PY + PH - INFO_H;
        const cH      = infoY - cY;

        this._buildTitleBar(titleY, TITLE_H);
        this._buildTypeTabs(tabY, TAB_H);
        this._buildContent(cY, cH);
        this._buildInfoBar(infoY, INFO_H);
    }

    // ── 標題列 ───────────────────────────────────────────

    _buildTitleBar(y, h) {
        const sc = this.scene;
        const ov = this.overlay;
        const { PX, PW } = this;

        ov.add(sc.add.text(PX + 22, y + h / 2, '👥  人事管理', {
            fontSize: '18px', color: '#e1bee7', fontFamily: UI_FONT, fontStyle: 'bold',
        }).setOrigin(0, 0.5));

        // 總薪資
        const totalSalary = this.scene._staffSalary();
        ov.add(sc.add.text(PX + PW / 2, y + h / 2,
            `每日薪資總計: $${totalSalary}`, {
                fontSize: '13px', color: '#aaa', fontFamily: UI_FONT,
            }).setOrigin(0.5));

        // 關閉按鈕
        const closeBtn = sc.add.rectangle(PX + PW - 22, y + h / 2, 34, 28, 0x3a103a)
            .setStrokeStyle(1, 0x7b1fa2).setInteractive({ useHandCursor: true });
        ov.add(closeBtn);
        ov.add(sc.add.text(PX + PW - 22, y + h / 2, '✕', {
            fontSize: '14px', color: '#e1bee7', fontFamily: UI_FONT, fontStyle: 'bold',
        }).setOrigin(0.5));
        closeBtn.on('pointerover',  () => closeBtn.setFillStyle(0x6a1b9a));
        closeBtn.on('pointerout',   () => closeBtn.setFillStyle(0x3a103a));
        closeBtn.on('pointerdown',  () => {
            this.scene._staffPanelState = { type: this.type };
            this.scene.closeStaffPanel();
        });

        const lg = sc.add.graphics();
        lg.lineStyle(1, 0x1a1a30, 1);
        lg.lineBetween(PX + 10, y + h, PX + PW - 10, y + h);
        ov.add(lg);
    }

    // ── 職種 Tab ─────────────────────────────────────────

    _buildTypeTabs(y, h) {
        const sc = this.scene;
        const ov = this.overlay;
        const { PX, PW } = this;
        const tabW = Math.floor(PW / 3);

        STAFF_TYPE_KEYS.forEach((key, i) => {
            const cfg  = STAFF_CONFIG[key];
            const isActive = key === this.type;
            const count = this.scene.staff[key].length;
            const cap   = this.scene._staffCap(key);
            const tx  = PX + i * tabW;

            const bg = sc.add.rectangle(tx + tabW / 2, y + h / 2, tabW - 2, h - 2,
                isActive ? cfg.color : 0x0f0f20)
                .setStrokeStyle(1, isActive ? cfg.color : 0x2a2a44)
                .setInteractive({ useHandCursor: true });
            ov.add(bg);

            ov.add(sc.add.text(tx + tabW / 2, y + h / 2 - 5, `${cfg.icon} ${cfg.label}`, {
                fontSize: '13px',
                color: isActive ? '#fff' : '#777',
                fontFamily: UI_FONT, fontStyle: isActive ? 'bold' : 'normal',
            }).setOrigin(0.5));

            ov.add(sc.add.text(tx + tabW / 2, y + h / 2 + 10,
                `${count} / ${cap} 人 · $${cfg.salary}/天`, {
                    fontSize: '9px',
                    color: isActive ? '#ffffffaa' : '#555',
                    fontFamily: UI_FONT,
                }).setOrigin(0.5));

            if (!isActive) {
                bg.on('pointerover',  () => bg.setFillStyle(0x1a1a30));
                bg.on('pointerout',   () => bg.setFillStyle(0x0f0f20));
                bg.on('pointerdown',  () => { this.type = key; this._rebuild(); });
            }
        });

        const lg = sc.add.graphics();
        lg.lineStyle(1, 0x2a2a44, 1);
        lg.lineBetween(this.PX, y + h, this.PX + this.PW, y + h);
        ov.add(lg);
    }

    // ── 內容區（員工卡 + 僱用槽）───────────────────────

    _buildContent(y, h) {
        const sc  = this.scene;
        const ov  = this.overlay;
        const cfg = STAFF_CONFIG[this.type];
        const x   = this.PX + 8;
        const w   = this.PW - 16;

        const slots   = sc._staffCap(this.type);
        const staff   = sc.staff[this.type];
        const GAP     = 6;
        const cardW   = Math.floor((w - GAP * (slots - 1)) / slots);
        const cardH   = h - 10;

        for (let i = 0; i < slots; i++) {
            const cx = x + i * (cardW + GAP);
            const cy = y + 5;
            if (i < staff.length) {
                this._buildStaffCard(staff[i], cx, cy, cardW, cardH);
            } else {
                this._buildHireSlot(cx, cy, cardW, cardH);
            }
        }
    }

    // ── 員工卡 ───────────────────────────────────────────

    _buildStaffCard(staff, x, y, w, h) {
        const sc   = this.scene;
        const ov   = this.overlay;
        const cfg  = STAFF_CONFIG[staff.type];

        // 卡背景
        const cg = sc.add.graphics();
        cg.fillStyle(0x12122a, 1);
        cg.fillRoundedRect(x, y, w, h, 10);
        cg.lineStyle(1, cfg.color, 0.6);
        cg.strokeRoundedRect(x, y, w, h, 10);
        ov.add(cg);

        // 頭像 + 名字
        const avatarBg = sc.add.circle(x + 28, y + 28, 20, cfg.color, 0.3);
        avatarBg.setStrokeStyle(1, cfg.color);
        ov.add(avatarBg);
        ov.add(sc.add.text(x + 28, y + 28, cfg.icon, {
            fontSize: '18px',
        }).setOrigin(0.5));

        ov.add(sc.add.text(x + 56, y + 14, staff.name, {
            fontSize: '14px', color: '#ecf0f1', fontFamily: UI_FONT, fontStyle: 'bold',
        }));
        ov.add(sc.add.text(x + 56, y + 32, `薪資 $${cfg.salary}/天`, {
            fontSize: '10px', color: '#888', fontFamily: UI_FONT,
        }));

        // 分隔線
        let sy = y + 56;
        this._hline(x + 8, sy, w - 16);

        // 技能標題
        sy += 10;
        ov.add(sc.add.text(x + 12, sy, '技能訓練', {
            fontSize: '10px', color: cfg.textColor, fontFamily: UI_FONT, fontStyle: 'bold',
        }));

        // 三個技能列
        sy += 18;
        cfg.skills.forEach(skill => {
            this._buildSkillRow(staff, x, sy, w, skill);
            sy += 38;
        });

        // 廚師特有：擅長菜色
        if (cfg.hasSpecialty) {
            this._hline(x + 8, sy + 4, w - 16);
            sy += 16;
            this._buildSpecialtySection(staff, x, sy, w);
        }
    }

    // ── 技能列 ───────────────────────────────────────────

    _buildSkillRow(staff, cardX, y, cardW, skill) {
        const sc    = this.scene;
        const ov    = this.overlay;
        const cfg   = STAFF_CONFIG[staff.type];
        const level = staff.skills[skill.key];
        const isMax = level >= skill.maxLv;

        // 圖示 + 名稱
        ov.add(sc.add.text(cardX + 12, y + 9, skill.icon, {
            fontSize: '13px',
        }).setOrigin(0, 0.5));
        ov.add(sc.add.text(cardX + 28, y + 9, skill.name, {
            fontSize: '11px', color: isMax ? cfg.textColor : '#ccc', fontFamily: UI_FONT,
            fontStyle: isMax ? 'bold' : 'normal',
        }).setOrigin(0, 0.5));

        // 等級圓點 ●●○
        const dotX = cardX + 74;
        for (let d = 0; d < skill.maxLv; d++) {
            const dg = sc.add.graphics();
            dg.fillStyle(d < level ? cfg.color : 0x333344, 1);
            dg.fillCircle(dotX + d * 14, y + 9, 5);
            ov.add(dg);
        }

        if (isMax) {
            ov.add(sc.add.text(dotX + 46, y + 9, 'MAX', {
                fontSize: '9px', color: cfg.textColor, fontFamily: UI_FONT, fontStyle: 'bold',
            }).setOrigin(0, 0.5));
            return;
        }

        // 升級按鈕
        const cost      = SKILL_UPGRADE_COSTS[level];
        const canAfford = sc.money >= cost;
        const btnX      = cardX + cardW - 8;
        const btnW      = 90;
        const btn = sc.add.rectangle(btnX - btnW / 2, y + 9, btnW, 24,
            canAfford ? 0x1a2e1a : 0x1a1a1a)
            .setStrokeStyle(1, canAfford ? cfg.color : 0x333333)
            .setOrigin(0.5);
        ov.add(btn);
        ov.add(sc.add.text(btnX - btnW / 2, y + 9,
            `↑Lv${level + 1}  $${cost}`, {
                fontSize: '10px',
                color: canAfford ? '#a5d6a7' : '#555',
                fontFamily: UI_FONT, fontStyle: 'bold',
            }).setOrigin(0.5));

        if (canAfford) {
            btn.setInteractive({ useHandCursor: true });
            btn.on('pointerover',  () => btn.setFillStyle(0x2e7d32));
            btn.on('pointerout',   () => btn.setFillStyle(0x1a2e1a));
            btn.on('pointerdown',  () => sc.upgradeStaffSkill(staff.id, skill.key));
        }
    }

    // ── 擅長菜色（廚師，隨機產生，純顯示）────────────────

    _buildSpecialtySection(staff, x, y, w) {
        const sc  = this.scene;
        const ov  = this.overlay;
        const count = staff.specialties.length;

        // 標題
        ov.add(sc.add.text(x + 12, y, '✨ 擅長菜色（入職時隨機）', {
            fontSize: '10px', color: '#f39c12', fontFamily: UI_FONT, fontStyle: 'bold',
        }));

        if (count === 0) {
            ov.add(sc.add.text(x + 12, y + 18, '— 無特定擅長項目', {
                fontSize: '10px', color: '#555', fontFamily: UI_FONT,
            }));
            return;
        }

        // 顯示擅長的分類（色塊標籤）
        const badgeW = Math.min(Math.floor((w - 24 - (count - 1) * 6) / count), 120);
        staff.specialties.forEach((catKey, i) => {
            const cat = DISHES[catKey];
            const bx  = x + 12 + i * (badgeW + 6);
            const by  = y + 16;

            const bg = sc.add.graphics();
            bg.fillStyle(cat.color, 0.25);
            bg.fillRoundedRect(bx, by, badgeW, 30, 6);
            bg.lineStyle(1, cat.color, 0.8);
            bg.strokeRoundedRect(bx, by, badgeW, 30, 6);
            ov.add(bg);

            ov.add(sc.add.text(bx + badgeW / 2, by + 9,
                `${cat.icon} ${cat.label}`, {
                    fontSize: '11px', color: cat.textColor,
                    fontFamily: UI_FONT, fontStyle: 'bold',
                }).setOrigin(0.5));
            ov.add(sc.add.text(bx + badgeW / 2, by + 22,
                `菜價 +$${SPECIALTY_BONUS}`, {
                    fontSize: '9px', color: '#aaa', fontFamily: UI_FONT,
                }).setOrigin(0.5));
        });
    }

    // ── 僱用槽 ───────────────────────────────────────────

    _buildHireSlot(x, y, w, h) {
        const sc  = this.scene;
        const ov  = this.overlay;
        const cfg = STAFF_CONFIG[this.type];

        const cg = sc.add.graphics();
        cg.fillStyle(0x0c0c1a, 1);
        cg.fillRoundedRect(x, y, w, h, 10);
        cg.lineStyle(1, 0x222244, 1);
        cg.strokeRoundedRect(x, y, w, h, 10);
        ov.add(cg);

        // 虛線框（視覺提示）
        const dg = sc.add.graphics();
        dg.lineStyle(2, 0x2a2a44, 1);
        dg.strokeRoundedRect(x + 16, y + 16, w - 32, h - 32, 8);
        ov.add(dg);

        ov.add(sc.add.text(x + w / 2, y + h / 2 - 30, `${cfg.icon}`, {
            fontSize: '28px',
        }).setOrigin(0.5));

        ov.add(sc.add.text(x + w / 2, y + h / 2, '空缺職位', {
            fontSize: '13px', color: '#555', fontFamily: UI_FONT,
        }).setOrigin(0.5));

        const canHire   = sc.money >= cfg.hireCost;
        const btnW2     = Math.min(w - 40, 200);
        const btnFill   = canHire ? 0x1a3a1a : 0x1a1a1a;
        const btnStroke = canHire ? cfg.color : 0x333333;
        const btn = sc.add.rectangle(x + w / 2, y + h / 2 + 42, btnW2, 36, btnFill)
            .setStrokeStyle(1, btnStroke);
        ov.add(btn);
        ov.add(sc.add.text(x + w / 2, y + h / 2 + 42,
            `僱用新${cfg.label}  💰$${cfg.hireCost}`, {
                fontSize: '12px',
                color: canHire ? '#a5d6a7' : '#555',
                fontFamily: UI_FONT, fontStyle: 'bold',
            }).setOrigin(0.5));

        if (canHire) {
            btn.setInteractive({ useHandCursor: true });
            btn.on('pointerover',  () => btn.setFillStyle(0x2e7d32));
            btn.on('pointerout',   () => btn.setFillStyle(btnFill));
            btn.on('pointerdown',  () => sc.hireStaff(this.type));
        }

        ov.add(sc.add.text(x + w / 2, y + h / 2 + 68,
            `薪資 $${cfg.salary}/天`, {
                fontSize: '10px', color: '#444', fontFamily: UI_FONT,
            }).setOrigin(0.5));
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

        // 各職種薪資摘要
        const parts = STAFF_TYPE_KEYS.map(k => {
            const n = sc.staff[k].length;
            if (!n) return null;
            return `${STAFF_CONFIG[k].icon} ${STAFF_CONFIG[k].label}×${n} $${n * STAFF_CONFIG[k].salary}/天`;
        }).filter(Boolean).join('    ');

        ov.add(sc.add.text(PX + PW / 2, y + h / 2,
            parts || '尚無員工', {
                fontSize: '12px', color: '#888', fontFamily: UI_FONT,
            }).setOrigin(0.5));
    }

    // ── 工具 ────────────────────────────────────────────

    _hline(x, y, w) {
        const g = this.scene.add.graphics();
        g.lineStyle(1, 0x1e1e30, 1);
        g.lineBetween(x, y, x + w, y);
        this.overlay.add(g);
    }
}
