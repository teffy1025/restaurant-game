// ═══════════════════════════════════════════════════════
//  UITheme.js  —  全域視覺主題（字型 / 色盤 / UI 元件）
//  所有場景共用，確保整個遊戲有一致的視覺語言。
// ═══════════════════════════════════════════════════════

// 中文優先的字型堆疊：網頁字型 Noto Sans TC 載入後全遊戲生效，
// 未載入時退回系統中文字型，避免缺字。
const UI_FONT = "'Noto Sans TC', 'PingFang TC', 'Microsoft JhengHei', 'Heiti TC', sans-serif";

const THEME = {
    font: UI_FONT,

    // ── 基底色 ──────────────────────────────────────────
    bgPage:      0x0a111f,   // 最深的頁面底色
    bgPanel:     0x12203a,   // 面板底色
    bgPanelDeep: 0x0d1830,   // 更深一階（卡片內層）
    strokeSoft:  0x2c4a6e,   // 面板描邊
    strokeFaint: 0x1c3050,

    // ── 品牌色 ──────────────────────────────────────────
    gold:      0xf5b840,     // 金色（金錢 / 主 CTA）
    goldDark:  0xc78d1d,
    teal:      0x35c8b4,     // 青綠（次要強調）
    blue:      0x3d8bfd,
    red:       0xe8554d,
    green:     0x3ecf6e,
    purple:    0xa878f0,

    // ── 文字色（字串形式，給 Phaser text style 用）──────
    ink:       '#eef4fb',    // 主要文字
    inkSoft:   '#b9c9dc',    // 次要文字
    inkMute:   '#7d94ad',    // 弱化文字
    goldStr:   '#f5b840',
    tealStr:   '#4fd8c4',
    greenStr:  '#4fd87e',
    redStr:    '#ef6c62',
};

// 快速建立文字樣式（自帶字型堆疊）
function TXT(size, color, extra = {}) {
    return {
        fontSize: `${size}px`,
        color,
        fontFamily: UI_FONT,
        ...extra,
    };
}

// ── 圓角面板（含陰影 + 描邊）────────────────────────────
// 回傳 graphics 物件；呼叫端自行 setDepth。
function uiPanel(scene, x, y, w, h, opts = {}) {
    const {
        radius = 14,
        fill = THEME.bgPanel,
        fillAlpha = 1,
        stroke = THEME.strokeSoft,
        strokeAlpha = 1,
        strokeWidth = 1.5,
        shadow = true,
    } = opts;

    const g = scene.add.graphics();
    if (shadow) {
        g.fillStyle(0x000000, 0.35);
        g.fillRoundedRect(x + 3, y + 5, w, h, radius);
    }
    g.fillStyle(fill, fillAlpha);
    g.fillRoundedRect(x, y, w, h, radius);
    // 頂部微光（讓面板有立體感）
    g.fillStyle(0xffffff, 0.04);
    g.fillRoundedRect(x, y, w, Math.min(10, h / 4), { tl: radius, tr: radius, bl: 0, br: 0 });
    g.lineStyle(strokeWidth, stroke, strokeAlpha);
    g.strokeRoundedRect(x, y, w, h, radius);
    return g;
}

// ── 圓角按鈕 ────────────────────────────────────────────
// 回傳 { container, bg, label, setEnabled, setText }。
// container 置中於 (x, y)，呼叫端自行 setDepth。
function uiButton(scene, x, y, w, h, text, opts = {}) {
    const {
        fill = THEME.gold,
        textColor = '#231a05',
        fontSize = 14,
        radius = Math.min(12, h / 2 - 2),
        onClick = null,
        bold = true,
    } = opts;

    const container = scene.add.container(x, y);
    const bg = scene.add.graphics();
    const base = Phaser.Display.Color.ValueToColor(fill);
    const darker = Phaser.Display.Color.ValueToColor(fill).darken(22).color;

    const draw = (c) => {
        bg.clear();
        // 底部陰影
        bg.fillStyle(0x000000, 0.3);
        bg.fillRoundedRect(-w / 2 + 1, -h / 2 + 3, w, h, radius);
        // 主體
        bg.fillStyle(c, 1);
        bg.fillRoundedRect(-w / 2, -h / 2, w, h, radius);
        // 頂部亮光
        bg.fillStyle(0xffffff, 0.18);
        bg.fillRoundedRect(-w / 2, -h / 2, w, h / 2.4, { tl: radius, tr: radius, bl: 0, br: 0 });
        // 描邊
        bg.lineStyle(1.5, darker, 0.9);
        bg.strokeRoundedRect(-w / 2, -h / 2, w, h, radius);
    };
    draw(base.color);

    const label = scene.add.text(0, 0, text, TXT(fontSize, textColor, {
        fontStyle: bold ? 'bold' : 'normal',
    })).setOrigin(0.5);

    container.add([bg, label]);
    container.setSize(w, h);
    container.setInteractive({ useHandCursor: true });

    let enabled = true;
    const hoverC = Phaser.Display.Color.ValueToColor(fill).lighten(12).color;

    container.on('pointerover', () => {
        if (!enabled) return;
        draw(hoverC);
        scene.tweens.add({ targets: container, scaleX: 1.04, scaleY: 1.04, duration: 110, ease: 'Sine.easeOut' });
    });
    container.on('pointerout', () => {
        if (!enabled) return;
        draw(base.color);
        scene.tweens.add({ targets: container, scaleX: 1, scaleY: 1, duration: 110, ease: 'Sine.easeOut' });
    });
    container.on('pointerdown', () => {
        if (!enabled) return;
        scene.tweens.add({ targets: container, scaleX: 0.96, scaleY: 0.96, duration: 70, yoyo: true, ease: 'Sine.easeOut' });
        if (onClick) onClick();
    });

    return {
        container, bg, label,
        setText: (t) => label.setText(t),
        setEnabled: (v) => {
            enabled = v;
            container.setAlpha(v ? 1 : 0.45);
            if (v) container.setInteractive({ useHandCursor: true });
            else container.disableInteractive();
        },
    };
}

// ── 場景漸層背景（垂直深→更深，含角落暗角）───────────────
function uiSceneBg(scene, w = 900, h = 640, topColor = 0x14243e, bottomColor = 0x080f1c) {
    const g = scene.add.graphics().setDepth(-10);
    g.fillGradientStyle(topColor, topColor, bottomColor, bottomColor, 1);
    g.fillRect(0, 0, w, h);
    return g;
}

// ── 場景淡入（每個場景 create 開頭呼叫，畫面切換更順）────
function uiFadeIn(scene, duration = 260) {
    scene.cameras.main.fadeIn(duration, 8, 15, 28);
}
