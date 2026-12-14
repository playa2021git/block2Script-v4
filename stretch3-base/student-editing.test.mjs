import assert from 'node:assert/strict';
import {after, before, beforeEach, afterEach, test} from 'node:test';
import {chromium} from './qa/node_modules/playwright/index.mjs';

const url = process.env.BLOCK2SCRIPT_TEST_URL || 'http://127.0.0.1:5175/block2script-v2/';
let browser, page, editor;
before(async () => {
    browser = await chromium.launch({executablePath: process.env.BLOCK2SCRIPT_BROWSER});
});
after(async () => { await browser?.close(); });
beforeEach(async () => {
    page = await browser.newPage({viewport: {width: 1366, height: 768}});
    editor = page.locator('.cm-content');
});
afterEach(async () => { await page?.close(); });

async function openEditor() {
    await page.goto(url);
    await page.waitForFunction(() => document.querySelector('#target')?.textContent.includes('Block2Bot'), null, {timeout: 90000});
}

async function edit(source) {
    await editor.click();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.insertText(source);
}

async function selectTarget(isStage) {
    const frame = page.frameLocator('#scratch-frame');
    if (isStage) {
        await frame.locator('[class*="stage-selector_header-title_"]').click();
    } else {
        await frame.locator('[class*="sprite-selector-item_sprite-name_"]').filter({hasText: 'Block2Bot'}).click();
    }
    await page.waitForFunction(label => document.querySelector('#target').textContent.startsWith(label), isStage ? 'ステージ' : 'スプライト');
}

test('keyboard undo on the stage cannot insert the sprite draft', async () => {
    await openEditor();
    const draft = '// スプライトの下書き';
    await edit(draft);
    await page.locator('#validate').click();
    await page.waitForFunction(() => document.querySelector('#backup-status').textContent.includes('保存済み'));
    await selectTarget(true);
    await editor.click();
    await page.keyboard.press('ControlOrMeta+z');
    assert.equal(await editor.innerText().then(text => text.trim()), '');
    await selectTarget(false);
    assert.equal(await editor.innerText(), draft);
    await editor.click();
    await page.keyboard.press('ControlOrMeta+z');
    assert.equal((await editor.innerText()).trim(), '');
});

test('undoing a block apply preserves subsequent Script edits', async () => {
    await openEditor();
    await page.locator('#demo').click();
    await page.locator('#apply').click();
    await page.waitForFunction(() => document.querySelector('#status').textContent.includes('反映しました'));
    const draft = '// 次の実験の下書き';
    await edit(draft);
    await page.locator('#undo').click();
    assert.match(await page.locator('#target').innerText(), /0 ブロック/);
    assert.equal(await editor.innerText(), draft);
    assert.equal(await page.locator('#apply').isDisabled(), true);
});

test('validation rejects a hat or reporter attached below another block', async () => {
    await openEditor();
    for (const opcode of ['event_whenflagclicked', 'motion_xposition']) {
        await edit('scratch.script({}, () => {\n  scratch.motion_movesteps({STEPS: 10});\n  scratch.' + opcode + '({});\n});');
        await page.locator('#validate').click();
        assert.equal(await page.locator('#apply').isDisabled(), true, opcode);
        assert.match(await page.locator('#status').innerText(), /3行目/);
        assert.match(await page.locator('#status').innerText(), new RegExp(opcode));
    }
    // A detached reporter is a valid Scratch script.
    await edit('scratch.script({}, () => { scratch.motion_xposition({}); });');
    await page.locator('#validate').click();
    assert.equal(await page.locator('#apply').isEnabled(), true);
});

test('Script input becomes available when the first sprite is ready', async () => {
    const {promise, resolve} = Promise.withResolvers();
    await page.route('**/stretch3-dist/index.html', async route => {
        await promise;
        await route.continue();
    });
    try {
        await page.goto(url, {waitUntil: 'domcontentloaded'});
        await editor.waitFor();
        await editor.focus();
        assert.equal(await editor.evaluate(el => el === document.activeElement), false);
        assert.equal(await page.locator('#validate').isDisabled(), true);
    } finally {
        resolve();
    }
    await page.waitForFunction(() => document.querySelector('#target').textContent.includes('Block2Bot'));
    await edit('// 最初の下書き');
    assert.equal(await editor.innerText(), '// 最初の下書き');
    assert.equal(await page.locator('#validate').isEnabled(), true);
});

test('applying a new broadcast renders the sender and receiver in Scratch', async () => {
    await openEditor();
    await edit(`scratch.script({}, () => {
      scratch.event_whenflagclicked({});
      scratch.event_broadcast({BROADCAST_INPUT:scratch.event_broadcast_menu({BROADCAST_OPTION:"描画"})});
    });
    scratch.script({x:40,y:140}, () => {
      scratch.event_whenbroadcastreceived({BROADCAST_OPTION:"描画"});
      scratch.motion_setx({X:77});
    });`);
    await page.locator('#validate').click();
    assert.match(await page.locator('#preview').innerText(), /新しく作るメッセージ：1個/);
    await page.locator('#apply').click();
    await page.waitForFunction(() => document.querySelector('#status').textContent.includes('反映しました'));

    const rendered = await page.evaluate(() => {
        const {vm, getController} = document.querySelector('#scratch-frame').contentWindow.scratchNative;
        const workspace = getController().workspace;
        return Object.values(vm.editingTarget.blocks._blocks)
            .filter(block => !workspace.getBlockById(block.id))
            .map(block => block.opcode);
    });
    assert.deepEqual(rendered, [], 'Every applied block must appear in the Scratch workspace');

    await page.frameLocator('#scratch-frame').locator('[class*="green-flag_green-flag_"]').click();
    await page.waitForFunction(() => document.querySelector('#scratch-frame').contentWindow.scratchNative.vm.editingTarget.x === 77);
});

test('replacing a running forever loop keeps the stage drawing after apply and undo', async () => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await openEditor();
    await page.evaluate(() => {
        const {vm} = document.querySelector('#scratch-frame').contentWindow.scratchNative;
        window.vm = vm;
        const renderer = vm.runtime.renderer;
        const draw = renderer.draw.bind(renderer);
        renderer.draw = () => { window.framesDrawn++; return draw(); };
        window.framesDrawn = 0;
    });
    for (const x of [120, 50]) {
        await edit(`scratch.script({x:30,y:20},()=>{
            scratch.event_whenflagclicked({});
            scratch.motion_setx({X:${x}});
            scratch.control_forever({SUBSTACK:()=>{scratch.control_wait({DURATION:1});}});
        });`);
        await page.click('#validate');
        await page.click('#apply');
        await page.waitForFunction(() => document.querySelector('#status').textContent.includes('反映しました'));
        await page.click('#run');
        await page.waitForFunction(value => vm.editingTarget.x === value, x, {timeout:5000});
        await page.waitForTimeout(200);
        assert.equal(errors[0], undefined);
        await page.waitForFunction(() => vm.runtime._scriptGlowsPreviousFrame.length > 0);
    }
    await page.click('#undo');
    await page.evaluate(() => { window.framesDrawn = 0; });
    await page.waitForFunction(() => window.framesDrawn >= 3, null, {timeout:5000});
    assert.equal(errors[0], undefined);
});

test('student apply can reset reused data and sprite state, undo it, or keep it', async () => {
    await openEditor();
    const state = () => page.evaluate(() => {
        const t = document.querySelector('#scratch-frame').contentWindow.scratchNative.vm.editingTarget;
        const values = Object.fromEntries(Object.values(t.variables).map(v=>[v.name,v.value]));
        return [t.x,t.y,t.direction,t.visible,values.済,values.履歴,values.教材];
    });
    async function apply() {
        await page.click('#apply');
        await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('反映しました'));
    }
    await edit(`scratch.script({},()=>{
        scratch.event_whenflagclicked({});
        scratch.data_setvariableto({VARIABLE:"済",VALUE:1});
        scratch.data_addtolist({LIST:"履歴",ITEM:55});
        scratch.data_addtolist({LIST:"教材",ITEM:99});
        scratch.motion_setx({X:120});
        scratch.motion_pointindirection({DIRECTION:45});
        scratch.looks_hide({});
    });`);
    await page.click('#validate');
    await apply();
    await page.click('#run');
    await page.waitForFunction(()=>!document.querySelector('#scratch-frame').contentWindow.scratchNative.vm.editingTarget.visible);
    const before = await state();
    assert.deepEqual(before,[120,0,45,false,1,[55],[99]]);
    const replacement = `scratch.script({},()=>{
        scratch.event_whenflagclicked({});
        scratch.data_changevariableby({VARIABLE:"済",VALUE:1});
        scratch.data_addtolist({LIST:"履歴",ITEM:77});
    });`;
    await edit(replacement);
    await page.click('#validate');
    assert.ok(await page.isChecked('#reset-apply'));
    assert.match(await page.innerText('#preview'),/履歴/);
    assert.deepEqual(await state(),before);
    await apply();
    assert.deepEqual(await state(),[0,0,90,true,0,[],[99]]);
    await page.click('#run');
    await page.waitForFunction(()=>Object.values(document.querySelector('#scratch-frame').contentWindow.scratchNative.vm.editingTarget.variables).some(v=>v.name==='済' && v.value===1));
    assert.deepEqual(await state(),[0,0,90,true,1,[77],[99]]);
    await page.click('#undo');
    assert.deepEqual(await state(),before);
    await edit(replacement);
    await page.click('#validate');
    await page.uncheck('#reset-apply');
    await apply();
    assert.deepEqual(await state(),before);
});
