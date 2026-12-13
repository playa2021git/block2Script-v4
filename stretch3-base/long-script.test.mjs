import {chromium} from './qa/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const url = process.env.BLOCK2SCRIPT_TEST_URL || 'http://127.0.0.1:5175/block2script-v2/';
const browser = await chromium.launch({
    executablePath: process.env.BLOCK2SCRIPT_BROWSER,
    headless: true
});
try {
    const context = await browser.newContext({permissions: ['clipboard-read', 'clipboard-write']});
    const page = await context.newPage();
    await page.goto(url);
    await page.waitForFunction(() => !document.querySelector('#validate').disabled, null, {timeout: 60000});

    // Twenty real stacks of 100 lines include positions, commands and both input shadows.
    const source = Array.from({length: 20}, (_, index) => [
        `scratch.script({x: ${40 + 220 * index}, y: 40}, () => {`,
        '  scratch.event_whenflagclicked({});',
        ...Array.from({length: 97}, (_, step) => `  scratch.motion_gotoxy({X: ${step}, Y: ${index}});`),
        '});'
    ].join('\n')).join('\n');
    assert.equal(source.split('\n').length, 2000);
    const status = page.locator('#status');
    const saveSource = async () => {
        const download = page.waitForEvent('download');
        await page.locator('#save-code').click();
        return readFile(await (await download).path(), 'utf8');
    };

    await page.evaluate(text => navigator.clipboard.writeText(text), source);
    await page.locator('.cm-content').click();
    await page.keyboard.press('Control+a');
    await page.keyboard.press('Control+v');
    await status.getByText(/貼り付け後のコードは 2,000行/).waitFor();
    assert.equal(await saveSource(), source);

    await page.locator('#validate').click({timeout: 60000});
    assert.equal(await page.locator('#apply').isEnabled(), true, await status.textContent());
    await page.locator('#apply').click({timeout: 60000});
    await status.getByText(/ScriptをScratch本体へ反映しました/).waitFor({timeout: 120000});
    const blocks = await page.evaluate(() => {
        const target = document.querySelector('#scratch-frame').contentWindow.scratchNative.vm.editingTarget;
        return Object.keys(target.blocks._blocks).length;
    });
    assert.equal(blocks, 5840);

    // The exported metadata is larger than the original input. It must be accepted on re-edit.
    await page.locator('#validate').click({timeout: 60000});
    assert.equal(await page.locator('#apply').isEnabled(), true, await status.textContent());

    const chooser = page.waitForEvent('filechooser');
    await page.locator('#load-code').click();
    await (await chooser).setFiles({
        name: 'long-script.b2s',
        mimeType: 'text/plain',
        buffer: Buffer.from(source + '\n')
    });
    await status.getByText(/ファイル読み込み後のコードは 2,000行/).waitFor();
    assert.equal(await saveSource(), source + '\n');
    assert.equal(await page.locator('#apply').isEnabled(), false);
    console.log('2,000-line clipboard paste and file import passed, including applying 5,840 VM blocks.');
} finally {
    await browser.close();
}
