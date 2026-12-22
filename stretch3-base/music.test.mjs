import {chromium} from './qa/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
const url=process.env.BLOCK2SCRIPT_TEST_URL||'http://127.0.0.1:5175/block2Script-v4/';
const browser=await chromium.launch({executablePath:process.env.BLOCK2SCRIPT_BROWSER});
const page=await browser.newPage({viewport:{width:1366,height:768},locale:'ja-JP'});
const errors=[];
page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)});
page.setDefaultTimeout(15000);
const evaluate=(fn,arg)=>page.evaluate(fn,arg);
const wait=fn=>page.waitForFunction(fn);
const edit=async code=>{
    await page.locator('.cm-content').click();
    await page.keyboard.press('Control+a');
    await page.keyboard.insertText(code);
};
const apply=async()=>{
    await page.click('#validate');
    assert.ok(await page.locator('#apply').isEnabled(),await page.locator('#status').textContent());
    await page.click('#apply');
    await wait(()=>document.querySelector('#status').textContent.includes('反映しました'));
    await page.click('#verify');
    assert.match(await page.locator('#status').textContent(),/差はありません/);
};
const save=async name=>{
    const bytes=Buffer.from(await evaluate(async()=>Array.from(new Uint8Array(await (await vm.saveProjectSb3()).arrayBuffer()))));
    if(name && [name,"1"].includes(process.env.WRITE_EXAMPLES)) await writeFile('examples/'+name+'.sb3',bytes);
    return bytes.toString('base64');
};
const load=async data=>evaluate(async encoded=>{
    const Bytes=document.querySelector('#scratch-frame').contentWindow.Uint8Array;
    await vm.loadProject(Bytes.from(atob(encoded),c=>c.charCodeAt(0)));
    vm.emitWorkspaceUpdate();
},data);
try {
    await page.goto(url);
    await wait(()=>document.querySelector('#target')?.textContent.includes('Block2Bot'));
    await evaluate(()=>{
        const n=document.querySelector('#scratch-frame').contentWindow.scratchNative;
        window.vm=n.vm;window.ws=n.getController().workspace;
    });
    await wait(()=>vm.extensionManager.isExtensionLoaded('b2smusic'));
    const frame=page.frameLocator('#scratch-frame');
    await page.waitForTimeout(300);
    await frame.getByText('基板音楽',{exact:true}).first().click();
    await page.waitForTimeout(300);
    await edit(await readFile('examples/music.b2s','utf8'));
    await apply();
    const bytes=await save('music');

    await load(bytes);
    await wait(()=>ws.getAllBlocks(false).some(b=>b.type==='b2smusic_melody'));
    await page.click('#toggle');
    await page.waitForTimeout(400);
    const field=async(type,input)=>{
        const id=await evaluate(([type,input])=>ws.getAllBlocks(false).find(b=>b.type===type).getInputTargetBlock(input).id,[type,input]);
        const el=frame.locator('g[data-id="'+id+'"]').first();
        await el.click();
    };
    await field('microbitMore_displayMatrix','MATRIX');
    await page.waitForSelector('.icon-picker');
    assert.equal(await page.locator('.icon-grid button').count(),45);
    await page.getByRole('button',{name:'星',exact:true}).click();
    await wait(()=>ws.getAllBlocks(false).some(b=>b.type==="matrix" && b.getFieldValue("MATRIX")==="0010011111011100101010001"));
    await page.click('#run');
    await wait(()=>vm.runtime.b2s.board.tone.startsWith('262 Hz'));
    await page.click('#halt');
    await evaluate(()=>ws.zoomToFit());
    await page.waitForTimeout(400);
    await field('b2smusic_melody','SONG');
    await page.waitForSelector('.melody-picker');
    await page.getByRole('button',{name:'チャイム'}).click();
    await page.locator('.song-grid button[data-step="0"][data-note="C4"]').click();
    await page.getByRole('button',{name:/試聴/}).click();
    await page.waitForSelector('.song-grid .playing');
    await page.getByRole('button',{name:'決定'}).click();
    await wait(()=>ws.getAllBlocks(false).some(b=>b.getFieldValue('TEXT')==='C4 C4 D4 G4 - G4 D4 E4'));
    await page.waitForTimeout(250);
    await load(await save());
    await wait(()=>ws.getAllBlocks(false).some(b=>b.getFieldValue('TEXT')==='C4 C4 D4 G4 - G4 D4 E4'));
    await wait(()=>ws.getAllBlocks(false).some(b=>b.getFieldValue('MATRIX')==='0010011111011100101010001'));
    console.log('Icon and melody selection, preview, Script and SB3 round trip passed.');
    assert.deepEqual(errors,[]);
}finally{await browser.close()}
