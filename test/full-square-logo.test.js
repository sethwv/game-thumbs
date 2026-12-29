const assert = require('assert');
const { createCanvas, loadImage } = require('canvas');
const { generateLogo } = require('../src/generators/logoGenerator');

async function run() {
    const teamA = { name: 'Alpha', color: '#d02020' };
    const teamB = { name: 'Beta', color: '#2040d0' };
    const source = createCanvas(32, 32);
    const sourceCtx = source.getContext('2d');
    sourceCtx.fillStyle = '#ffcc00';
    sourceCtx.fillRect(0, 0, 32, 32);
    const league = { logoUrl: source.toDataURL() };
    await assert.rejects(generateLogo(teamA, teamB, { style: 7, mode: 'name' }), /League logo is required/);
    await assert.rejects(generateLogo(teamA, teamB, { style: 8, mode: 'name' }), /Unknown logo style/);
    for (const style of [7]) {
        for (const trim of [true, false]) {
            const buffer = await generateLogo(teamA, teamB, { width: 256, height: 256, style, trim, mode: 'name', league });
            const image = await loadImage(buffer);
            assert.strictEqual(image.width, 256);
            assert.strictEqual(image.height, 256);
            const canvas = createCanvas(256, 256);
            const ctx = canvas.getContext('2d');
            ctx.drawImage(image, 0, 0);
            const pixels = ctx.getImageData(0, 0, 256, 256).data;
            for (let i = 3; i < pixels.length; i += 4) {
                assert.strictEqual(pixels[i], 255, `style ${style} must be opaque`);
            }
            const top = (10 * 256 + 128) * 4;
            assert.deepStrictEqual(Array.from(pixels.slice(top, top + 3)), [32, 36, 43]);
        }
    }
    console.log('Full-square logo tests passed');
}

run().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
