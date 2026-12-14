import {chromium} from './qa/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
const browser = await chromium.launch({executablePath:process.env.BLOCK2SCRIPT_BROWSER});
try {
    const page = await browser.newPage({viewport:{width:1366,height:768}});
    const errors = [];
    page.on('pageerror',error=>errors.push(error.message));
    page.setDefaultTimeout(10000);
    await page.goto(process.env.BLOCK2SCRIPT_TEST_URL || 'http://127.0.0.1:5175/block2script-v2/');
    await page.waitForSelector('#choose');
    const pick = async id=>{
        await page.click('#choose');
        await page.locator('#layouts div button').nth(id-1).click();
        await page.waitForSelector('body[data-view="'+id+'"]');
    };
    await pick(3);
    await page.evaluate(async ()=>{
        const native = document.querySelector('iframe').contentWindow.scratchNative;
        window.runtime = native.vm.runtime;
        await native.stretch.load('microbitMore');
    });
    await page.waitForSelector('#link');
    await pick(5);
    await page.click('#simulate');
    await page.waitForFunction(()=>document.querySelector('#signal').textContent.includes('仮想'));
    for (const angle of [0,90,180]) {
        await page.evaluate(ANGLE=>runtime._primitives.microbitMore_setServo({PIN:'0',ANGLE},{}),angle);
        await page.waitForFunction(value=>document.querySelector('#port0 .servo output').textContent === value,angle+'°');
        assert.ok(await page.locator('#port0 .servo').isVisible());
    }
    await page.selectOption('#part0','pir');
    const high = ()=>page.evaluate(()=>runtime._primitives.microbitMore_isPinHigh({PIN:'0'},{}));
    assert.equal(await high(),false);
    await page.click('#port0 .pir');
    assert.equal(await high(),true);
    await page.evaluate(async()=>{
        const ops = runtime._primitives;
        if (ops.microbitMore_isPinHigh({PIN:'0'},{})) {
            await ops.microbitMore_setServo({PIN:'1',ANGLE:30},{});
            await ops.microbitMore_setServo({PIN:'2',ANGLE:150},{});
        }
    });
    await page.waitForFunction(()=>document.querySelector('#port2 .servo output').value === '150°');
    assert.equal(await page.locator('#port1 .servo output').innerText(),'30°');
    assert.equal(await page.locator('#wiring path').count(),9);
    await page.selectOption('#part0','none');
    assert.equal(await page.locator('#port2 .servo output').innerText(),'150°');
    await page.selectOption('#part1','none');
    await page.selectOption('#part2','none');
    assert.equal(await high(),false);
    await page.waitForSelector('#wiring',{state:'hidden'});
    const call = (name,args)=>page.evaluate(([name,args])=>
        runtime._primitives['microbitMore_'+name](args,{}),[name,args]);
    await page.selectOption('#part0','soil');
    await page.locator('#parts input').first().fill('322');
    assert.equal(await call('getAnalogValue',{PIN:'0'}),31.4);
    await page.selectOption('#part1','pump');
    await page.waitForSelector('#shield');
    await page.selectOption('#part2','vibrator');
    await call('setDigitalOut',{PIN:'1',LEVEL:'true'});
    await call('setAnalogOut',{PIN:'2',LEVEL:60});
    await page.waitForFunction(()=>document.querySelector('#port1 .module output').value === 'ON' &&
        document.querySelector('#port2 .module output')?.value === '60%');
    assert.equal(await page.locator('#port2 .module output').innerText(),'60%');
    await page.check('#scaleToggle');
    await page.locator('#mass').fill('320');
    assert.equal(await call('getDataLabeled',{LABEL:'weight'}),320);
    await call('sendData',{LABEL:'cmd',DATA:'tare'});
    await page.locator('#mass').fill('450');
    assert.equal(await call('getDataLabeled',{LABEL:'weight'}),130);
    await page.uncheck('#shieldToggle');
    await page.waitForSelector('#shield',{state:'hidden'});
    await page.selectOption('#part0','distance');
    await page.locator('#parts input').first().fill('75');
    assert.equal(await call('getDataLabeled',{LABEL:'distance'}),75);
    assert.equal(await call('getPinEventValue',{PIN:'1',EVENT:'PULSE_HIGH'}),4350);
    await page.selectOption('#part0','none');
    for (const size of ['大','中','小']) {
        await page.getByRole('button',{name:size,exact:true}).click();
        assert.ok(await page.locator('#signal').isVisible());
        assert.equal(await page.locator('.pins b:visible').count(),5);
        assert.equal(await page.locator('#leds i:visible').count(),25);
        await page.locator('.pcb button').last().click();
        assert.ok(await page.evaluate(()=>runtime.peripheralExtensions.microbitMore.getButtonEventTimestamp('B','CLICK')));
    }
    await page.locator('#board > label input').first().fill('255');
    assert.equal(await page.evaluate(()=>runtime._primitives.microbitMore_getLightLevel({},{})),100);
    await page.evaluate(()=>{
        const {blocks} = runtime.getEditingTarget();
        function block(id,opcode,parent,next,values) {
            const inputs = {};
            for (const [name,value] of Object.entries(values)) {
                const child = id+name;
                blocks.createBlock({id:child,opcode:'text',parent:id,next:null,inputs:{},
                    fields:{TEXT:{name:'TEXT',value}},shadow:true,topLevel:false});
                inputs[name] = {name,block:child,shadow:child};
            }
            blocks.createBlock({id,opcode,parent,next,inputs,fields:{},shadow:false,topLevel:!parent,x:10,y:10});
        }
        block('logo','microbitMore_whenTouchEvent',null,'logoLed',{NAME:'LOGO',EVENT:'DOWN'});
        block('logoLed','microbitMore_displayMatrix','logo',null,{MATRIX:'0100000000000000000000000'});
        block('shake','microbitMore_whenGesture',null,'shakeLed',{GESTURE:'SHAKE'});
        block('shakeLed','microbitMore_displayMatrix','shake',null,{MATRIX:'0001000000000000000000000'});
        block('right','microbitMore_whenGesture',null,'rightLed',{GESTURE:'TILT_RIGHT'});
        block('rightLed','microbitMore_displayMatrix','right',null,{MATRIX:'0010000000000000000000000'});
        block('hat','microbitMore_whenButtonEvent',null,'led',{NAME:'A',EVENT:'DOWN'});
        block('led','microbitMore_displayMatrix','hat',null,{MATRIX:'1000000000000000000000000'});
        document.querySelector('iframe').contentWindow.scratchNative.vm.emitWorkspaceUpdate();
    });
    await page.getByRole('button',{name:'大',exact:true}).click();
    await page.click('#run');
    await page.locator('.pcb button').first().click();
    await page.waitForFunction(()=>document.querySelector('#leds i').style.opacity === '1');
    assert.ok(await page.evaluate(()=>runtime.peripheralExtensions.microbitMore.getButtonEventTimestamp('A','CLICK')));
    assert.equal(await page.locator('#leds i').first().evaluate(el=>el.style.opacity),'1');
    assert.equal(await page.evaluate(()=>runtime._primitives.microbitMore_getTemperature({},{})),24);
    await page.locator('.touch-pad').hover();
    await page.mouse.down();
    assert.equal(await call('isPinTouched',{NAME:'LOGO'}),true);
    await page.waitForFunction(()=>document.querySelectorAll('#leds i')[1].style.opacity==='1');
    await page.mouse.up();
    assert.equal(await call('isPinTouched',{NAME:'LOGO'}),false);
    const pcb = page.locator('.pcb');
    const {x,y,width,height} = await pcb.boundingBox();
    await page.mouse.move(x+width/2,y+height/2);
    await page.mouse.down();
    await page.mouse.move(x+width*.9,y+height/2);
    assert.equal(await call('getRoll',{}),60);
    assert.equal(await call('getAcceleration',{AXIS:'x'}),866);
    assert.ok(await pcb.evaluate(el=>el.style.transform.includes('rotateY')));
    await page.waitForFunction(()=>document.querySelectorAll('#leds i')[2].style.opacity==='1');
    await page.mouse.up();
    assert.equal(await call('getAcceleration',{AXIS:'z'}),-1000);
    assert.equal(await page.evaluate(()=>runtime.peripheralExtensions.microbitMore.getGestureEventTimestamp('SHAKE')),null);
    await page.mouse.move(x+width/2,y+height/2);
    await page.mouse.down();
    for (const offset of [.65,.35,.65]) await page.mouse.move(x+width*offset,y+height/2,{steps:3});
    await page.mouse.up();
    await page.waitForFunction(()=>document.querySelectorAll('#leds i')[3].style.opacity==='1');
    const shakeTime = ()=>page.evaluate(()=>runtime.peripheralExtensions.microbitMore.getGestureEventTimestamp('SHAKE'));
    const firstShake = await shakeTime();
    await page.waitForTimeout(550); // Allow a second distinct shake.
    await page.mouse.move(x+width/2,y+height/2);
    await page.mouse.down();
    for (const offset of [.68,.32,.68]) await page.mouse.move(x+width/2,y+height*offset);
    await page.mouse.up();
    assert.ok(await shakeTime()>firstShake);
    await pcb.focus();
    await page.keyboard.down('ArrowUp');
    assert.equal(await call('getPitch',{}),60);
    await page.keyboard.up('ArrowUp');
    assert.equal(await call('getPitch',{}),0);
    await page.click('#sensors summary');
    await page.fill('#heading','271');
    await page.fill('#sound','73');
    assert.equal(await page.locator('#sensors input').count(),3);
    await page.fill('#magnetic','130');
    assert.equal(await call('getCompassHeading',{}),271);
    assert.equal(await call('getSoundLevel',{}),73);
    assert.equal(await call('getMagneticForce',{}),130);
    assert.equal(await call('getMagneticForce',{AXIS:'absolute'}),130);
    await page.evaluate(()=>{
        const engine = runtime.audioEngine;
        const meter = engine.audioContext.createAnalyser();
        engine.inputNode.connect(meter);
        window.peakHz = ()=>{
            const bins = new Uint8Array(meter.frequencyBinCount);
            meter.getByteFrequencyData(bins);
            return bins.indexOf(Math.max(...bins))*meter.context.sampleRate/meter.fftSize;
        };
        meter.smoothingTimeConstant = 0;
    });
    await call('playTone',{FREQ:440,VOL:50});
    await page.waitForFunction(()=>Math.abs(peakHz()-440)<15);
    await page.waitForFunction(()=>document.querySelector('#speaker').value.includes('440 Hz'));
    await call('stopTone',{});
    await page.waitForFunction(()=>peakHz()===0);
    await call('playTone',{FREQ:880,VOL:30});
    await page.waitForFunction(()=>Math.abs(peakHz()-880)<15);
    await page.click('#halt');
    await page.waitForFunction(()=>peakHz()===0);
    for (const id of [6,4,2,3,1]) {
        await pick(id);
        assert.equal(await page.evaluate(()=>document.body.scrollWidth),1366);
        if (id === 3) assert.equal(await page.evaluate(()=>document.querySelector('iframe').contentDocument
            .querySelector('[class*="gui_editor-wrapper_"]').offsetWidth),683);
    }
    await call('playTone',{FREQ:440,VOL:25});
    await page.waitForFunction(()=>Math.abs(peakHz()-440)<15);
    await page.click('#link');
    await page.click('#disconnect');
    await page.waitForFunction(()=>peakHz()===0);
    assert.deepEqual(errors,[]);
} finally {
    await browser.close();
}
