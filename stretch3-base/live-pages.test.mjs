// Smoke-test the deployed site with a fresh Chromium profile and no device access.
import assert from 'node:assert/strict';
import {chromium} from './qa/node_modules/playwright/index.mjs';

const site=new URL(process.env.BLOCK2SCRIPT_TEST_URL);
const browser=await chromium.launch({executablePath:process.env.BLOCK2SCRIPT_BROWSER});
try {
    const page=await browser.newPage({viewport:{width:1366,height:768}});
    page.setDefaultTimeout(90000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    assert.equal((await page.goto(site.href)).status(),200);
    await page.locator('#lab').waitFor();
    assert.equal(await page.locator('header .brand').innerText(),'Block2Script V4');
    assert.ok(await page.locator('#lab-host').isHidden());
    console.log('Published editor initialized.');

    assert.equal((await page.goto(new URL('?monitor',site).href)).status(),200);
    const lab=page.locator('#lab-host');
    await lab.waitFor();
    assert.equal(await lab.locator('#connectionStatus').innerText(),'仮想');
    await lab.locator('input[value="temp"]').check();
    await lab.locator('canvas').nth(1).waitFor();
    await lab.locator('#simulation summary').click();
    const light=lab.locator('#sim-light');
    await light.press('End');
    await lab.locator('#start').click();
    const output=lab.locator('.heading output').first();
    await output.filter({hasText:'255'}).waitFor();
    await lab.locator('.stats').first().filter({hasText:'最大 255'}).waitFor();
    await light.press('Home');
    await output.filter({hasText:/現在\s+0\b/}).waitFor();
    await lab.locator('.stats').first().filter({hasText:/最小 0.*最大 255/}).waitFor();
    await lab.locator('#stop').click();
    await lab.locator('#labPreview').click();
    const rows=await lab.locator('tr').evaluateAll(items=>items.map(row=>Array.from(row.cells,c=>c.textContent)));
    assert.match(rows[0][1],/明るさ/);
    assert.match(rows[0][2],/温度/);
    for(const brightness of ['255','0']){
        assert.ok(rows.some(r=>r[1]===brightness && r[2]==='24' && r[3]==='仮想'));
    }
    assert.deepEqual(errors,[]);
    console.log('Published monitor recorded two simulated sensors, including a measured zero.');
} finally {
    await browser.close();
}
