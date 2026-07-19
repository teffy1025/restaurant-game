const config = {
    type: Phaser.AUTO,
    width: 900,
    height: 640,
    scene: [BootScene, WorldMapScene, CityStreetScene, ShopSelectScene, GameScene, DayEndScene],
    backgroundColor: '#0a111f',
    parent: 'game-container',
    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
        // 避免放太大導致模糊，上限約 1.5 倍
        max: { width: 1350, height: 960 },
    },
    render: {
        antialias: true,
        roundPixels: false,
    },
};

window.game = new Phaser.Game(config);
