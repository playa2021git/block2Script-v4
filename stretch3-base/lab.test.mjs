import {chromium} from './qa/node_modules/playwright/index.mjs';
import {stripTypeScriptTypes} from 'node:module';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {boardModel} from '../tests/board-model.mjs';
const source=stripTypeScriptTypes(await readFile('firmware/pxt_modules/radio/radio.ts','utf8'),{mode:'transform'})+
    '\n'+stripTypeScriptTypes(await readFile('firmware/main.ts','utf8'));
const browser=await chromium.launch({executablePath:process.env.BLOCK2SCRIPT_BROWSER});
const context=await browser.newContext({viewport:{width:1366,height:768},permissions:['clipboard-read','clipboard-write']});
const page=await context.newPage(),errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.setDefaultTimeout(20000);
const lab=page.locator('#lab-host');
const el=id=>lab.locator('#'+id);
const click=id=>el(id).click();
const check=key=>lab.locator('input[value="'+key+'"]').check();
const copy=async()=>{
    await click('copy');
    await page.waitForTimeout(200);
    return page.evaluate(()=>navigator.clipboard.readText());
};
const setup=async()=>{
    await lab.waitFor();
    await page.evaluate(()=>{
        window.vm=document.querySelector('#scratch-frame').contentWindow.scratchNative.vm;
        window.board=vm.runtime.b2s.board;
        window.lab=id=>document.querySelector('#lab-host').shadowRoot.getElementById(id);
    });
};
try{
    await page.goto((process.env.BLOCK2SCRIPT_TEST_URL||'http://127.0.0.1:5175/block2Script-v4/')+'?monitor');
    await setup();
    await page.waitForFunction(()=>lab('summary').textContent.includes('仮想'));
    assert.equal(await page.evaluate(()=>vm.runtime.targets.every(t=>!t.blocks._scripts.length)),true);
    await check('temp');
    assert.equal(await lab.locator('canvas').count(),2);
    await el('interval').selectOption('0');
    await el('name').fill('=Danger');
    await click('start');
    await page.waitForFunction(()=>lab('recordStatus').textContent.includes('記録中'));
    await lab.locator('#simulation summary').click();
    await el('sim-light').evaluate(e=>{e.value=0;e.dispatchEvent(new Event('input'));});
    await el('memo').fill('+123');await click('mark');
    await click('pause');await page.waitForTimeout(450);
    const status=await el('recordStatus').textContent();
    await page.waitForTimeout(450);assert.equal(await el('recordStatus').textContent(),status);
    await click('pause');
    await click('closeLab');await page.click('#run');await page.click('#halt');
    await page.click('#toggle');await page.waitForTimeout(500);await page.click('#lab');
    await click('stop');await el('details').check();
    const tsv=await copy();
    assert.match(tsv,/緑の旗/);assert.match(tsv,/停止/);assert.match(tsv,/'\+123/);assert.match(tsv,/'=Danger/);
    assert.match(tsv,/\t0\t24\t仮想/);
    assert.ok(tsv.split('\r\n').filter(r=>r.includes('\t0\t24')).length>3);
    for(const type of ['散布','分布','棒','階段','面','数値','メーター','線']) await el('type').selectOption(type);
    await click('analysis');await el('threshold').fill('20');await click('zoom');await el('limited').check();
    await el('columns').selectOption('selected');await lab.locator('input[value="temp"]').uncheck();
    assert.doesNotMatch(await copy(),/温度/);
    await click('labPreview');assert.ok(await lab.locator('tr').count()>1);await click('closeTable');
    await lab.getByText('画像コピー',{exact:true}).click();
    await page.waitForFunction(()=>lab('labNotice').textContent.includes('画像をコピーしました'));
    const download=page.waitForEvent('download');await click('csv');
    assert.match(await readFile(await (await download).path(),'utf8'),/経過時間/);
    await click('split');await click('split');
    await page.reload();await setup();
    await page.waitForFunction(()=>lab('history').options.length>1);
    await el('history').selectOption({index:1});
    await page.waitForFunction(()=>lab('events').textContent.includes('+123'));
    await el('history').selectOption({index:0});
    console.log('Direct entry, virtual, recording, flag/stop, views, graphs, clipboard, CSV and recovery passed.');
    await page.evaluate(([model,src])=>{
        const hw=window.hw=new Function('return '+model)()(src);
        hw.scale=true;
        Object.defineProperty(navigator,'serial',{value:{
            getPorts:async()=>hw.chosen?[hw.port]:[],
            requestPort:async()=>{hw.chosen++;return hw.port}
        }});
    },[boardModel.toString(),source]);
    await click('connectLab');
    await page.waitForFunction(()=>board.mode==='sync');
    await page.waitForFunction(()=>lab('connectionStatus').textContent.includes('USB'));
    await click('start');
    await lab.locator('details[data-group="重量"] summary').click();await check('weight');
    await page.evaluate(()=>vm.runtime.peripheralExtensions.microbitMore._ble.command([34,0,0,2]));
    await page.waitForFunction(()=>hw.levels[100]===512);
    await lab.locator('details[data-group="端子 P0"] summary').click();
    await check('adc0');await check('out0');
    await page.waitForTimeout(850);
    assert.deepEqual(await page.evaluate(()=>[hw.levels[100],hw.frames.some(b=>[2,176,224,225,226].includes(b[5]))]),[512,false]);
    await page.evaluate(()=>vm.stopAll());
    await page.waitForFunction(()=>hw.levels[100]===0);
    await page.evaluate(()=>hw.drop());
    await page.waitForFunction(()=>board.mode==='lost');
    await page.click('#connect');
    await page.waitForFunction(()=>board.mode==='sync'&&hw.opened===2);
    await page.waitForTimeout(700);
    assert.equal(await page.evaluate(()=>hw.chosen),1);
    await click('stop');await el('details').check();
    const usb=await copy();
    assert.match(usb,/接続切れ/);
    assert.match(usb,/\t51\t22\t/);assert.match(usb,/\t315\t/);assert.match(usb,/\t50\tUSB/);
    assert.doesNotMatch(usb,/仮想/);
    assert.deepEqual(errors,[]);
    console.log('Passive USB, PWM, safe stop, drop and reconnect passed.');
}finally{await browser.close();}
