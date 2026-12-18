import {chromium} from './qa/node_modules/playwright/index.mjs';
import {stripTypeScriptTypes} from 'node:module';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {boardModel} from '../tests/board-model.mjs';
const source=stripTypeScriptTypes(await readFile('firmware/main.ts','utf8'));
const browser=await chromium.launch({executablePath:process.env.BLOCK2SCRIPT_BROWSER});
const context=await browser.newContext({viewport:{width:1366,height:768}});
const errors=[];
async function station() {
    const p=await context.newPage();
    p.setDefaultTimeout(15000);
    p.on('pageerror',err=>{errors.push(err.message);console.error(err.message)});
    await p.goto(process.env.BLOCK2SCRIPT_TEST_URL||'http://127.0.0.1:5175/block2script-v3/');
    await p.waitForSelector('#link');
    await p.evaluate(([model,src])=>{
        const create=new Function('return '+model)();
        const hw=window.hw=create(src);
        // Only RF propagation is shared. USB, firmware, VM and user inputs are separate.
        const air=new BroadcastChannel('b2s-test-radio');
        air.onmessage=({data})=>{
            if(hw.group===data.group) hw[data.type](...data.args);
        };
        hw.transmit=(type,args)=>air.postMessage({type,args,group:hw.group});
        window.vm=document.querySelector('#scratch-frame').contentWindow.scratchNative.vm;
        window.unit=vm.runtime.b2s;
        window.device=vm.runtime.peripheralExtensions.microbitMore;
        Object.defineProperty(navigator,'serial',{value:{
            getPorts:async()=>hw.chosen?[hw.port]:[],
            requestPort:async()=>{hw.chosen++;return hw.port}
        }});
    },[boardModel.toString(),source]);
    return p;
}

async function pairedRadio(p,q) {
    const sb3=(await readFile('examples/radio.sb3')).toString('base64');
    for(const page of [p,q]) {
        await page.evaluate(async data=>{
            const Bytes=document.querySelector('#scratch-frame').contentWindow.Uint8Array;
            await vm.loadProject(Bytes.from(atob(data),c=>c.charCodeAt(0)));
            vm.emitWorkspaceUpdate();
            window.said=[];
            vm.runtime.on('SAY',(target,type,text)=>said.push(String(text)));
        },sb3);
        await page.click('#run');
        await page.waitForFunction(()=>hw.group===1 && hw.power===6 && unit.board.mode==='sync' && !unit.peer);
    }
    for(const [sender,receiver] of [[p,q],[q,p]]) {
        await sender.evaluate(()=>hw.down[1]=true);
        await receiver.waitForFunction(()=>said.includes('42') && hw.pixel.filter(Boolean).length===16);
        assert.equal(await receiver.evaluate(()=>unit.read('Number').rssi),-57);
        await sender.evaluate(()=>hw.down[1]=false);
    }
    await q.evaluate(()=>unit.setGroup(77));
    await q.waitForFunction(()=>hw.group===77);
    await p.evaluate(()=>unit.send('String','different'));
    await p.waitForFunction(()=>hw.sent[1]==='different');
    await q.waitForTimeout(220);
    assert.equal(await q.evaluate(()=>unit.read('String').data),undefined);
    await p.evaluate(()=>unit.setGroup(77));
    await p.evaluate(()=>unit.send('String','グラム'));
    await q.waitForFunction(()=>unit.read('String').data==='グラム');
    await q.evaluate(()=>unit.send('Value',-3.5,'mass'));
    await p.waitForFunction(()=>unit.read('Value').name==='mass' && unit.read('Value').data===-3.5);
    console.log('Two independent USB sessions with the same firmware and radio.sb3 exchanged button events, LEDs, numbers, strings and named values.');
}

// Exercise the same port while Chrome still owns its previous reader and writer.
async function reopen(p) {
    await p.evaluate(()=>hw.closeDelay=180);
    await p.click('#usb');
    await p.click('#connect');
    await p.waitForFunction(()=>hw.opened===3 && unit.board.mode==='sync');
    assert.deepEqual(await p.evaluate(()=>[hw.chosen,hw.levels[100],hw.tone]),[1,0,0]);
    assert.equal(await p.locator('#output-log').textContent(),'');
    await p.evaluate(()=>hw.closeDelay=0);
}

async function checkPassiveReads(p) {
    const values=await p.evaluate(async()=>{
        const blocks=vm.runtime._primitives;
        const monitor={thread:{updateMonitor:true}};
        const click={thread:{stackClick:true,target:{blocks:{getBlock:()=>({opcode:'microbitMore_getAnalogValue'})}}}};
        const pin={PIN:'0'};
        const start=hw.frames.length;
        return [
            await blocks.microbitMore_getAnalogValue(pin,monitor),
            await blocks.microbitMore_getAnalogValue(pin,click),
            await blocks.microbitMore_whenTouchEvent({NAME:'P0',EVENT:'DOWN'},monitor),
            await blocks.microbitMore_isPinTouched({NAME:'P0'},monitor),
            hw.frames.slice(start).some(b=>b[5]===224 || b[5]===2),hw.modes[100]
        ];
    });
    assert.deepEqual(values,['出力中','出力中',false,false,false,'digital']);
}

try {
    const p=await station();
    await p.evaluate(()=>hw.old=true);
    await p.click('#usb');
    await p.waitForFunction(()=>document.querySelector('#usb-message').textContent.includes('ファームウェア'));
    await p.evaluate(()=>hw.old=false);
    await p.click('#connect');
    await p.waitForFunction(()=>unit.board.mode==='sync');
    assert.deepEqual(await p.evaluate(()=>[hw.chosen,hw.opened,unit.scaleConnected(),device.readTemperature()]),[1,2,false,22]);
    await p.click('#run');
    const call=async(name,args)=>{
        await p.waitForFunction(()=>!device.bleBusy);
        return p.evaluate(([name,args])=>vm.runtime._primitives['microbitMore_'+name](args,{yield(){throw Error('retry')}}),[name,args]);
    };
    assert.deepEqual(await p.evaluate(()=>[hw.speaker,hw.audioPin]),[true,false]);
    await call('setAnalogOut',{PIN:'0',LEVEL:100});
    await call('playTone',{FREQ:440,VOL:100});
    await p.waitForFunction(()=>hw.modes[100]==='digital' && hw.levels[100]===1 && hw.tone===440);
    assert.equal(await call('getAnalogValue',{PIN:'1'}),50);
    await checkPassiveReads(p);
    // Longer than both the 2.5 s output guard and the 4.5 s upstream timeout.
    const burst=await p.evaluate(async()=>{
        const start=hw.frames.length;
        for(let n=0;n<48;n++) {
            if(n===5) hw.down[2]=true;
            await device.setPinPWM(0,500+n);
        }
        hw.down[2]=false;
        return [hw.frames.slice(start).filter(b=>b[5]===34).length,
            hw.levels[100],device.isButtonPressed('B'),unit.board.mode];
    });
    assert.deepEqual(burst,[48,547,true,'sync']);
    // An explicit analog read in a program still selects input mode.
    assert.equal(await call('getAnalogValue',{PIN:'0'}),50);
    assert.equal(await p.evaluate(()=>hw.modes[100]),'input');
    await call('setAnalogOut',{PIN:'0',LEVEL:100});
    await reopen(p);
    await p.evaluate(()=>{hw.scale=true;hw.down[1]=true});
    await p.waitForFunction(()=>unit.scaleConnected() && device.isButtonPressed('A'));
    assert.equal(await p.evaluate(()=>unit.weight()),315);
    await p.evaluate(()=>unit.tare());
    await p.waitForFunction(()=>unit.weight()===0 && hw.zero===hw.load);
    await p.evaluate(()=>{hw.load+=100});
    await p.waitForFunction(()=>unit.weight()===100);
    await p.evaluate(async()=>{
        await unit.setGroup(7);await unit.setPower(3);
        await unit.send('Number',42);await unit.send('Value',7.5,'mass');
    });
    await p.waitForFunction(()=>hw.sent?.[0]==='value');
    assert.deepEqual(await p.evaluate(()=>[hw.group,hw.power,hw.sent]),[7,3,['value','mass',7.5]]);
    await p.evaluate(()=>{hw.string('日本');hw.number(21);hw.value('abc',9.2)});
    await p.waitForFunction(()=>unit.read('Value').name==='abc');
    assert.deepEqual(await p.evaluate(()=>[unit.read('String').data,unit.read('Number').data,unit.read('Value').data,unit.read('last').rssi]),['日本',21,9.2,-57]);
    await p.evaluate(()=>hw.down[1]=false);
    const q=await station();
    await q.click('#usb');
    await q.waitForFunction(()=>unit.board.mode==='sync');
    await pairedRadio(p,q);
    await q.close();
    // Reproduce the original classroom program using real VM hats and USB packets.
    await p.evaluate(async data=>{
        const Bytes=document.querySelector('#scratch-frame').contentWindow.Uint8Array;
        await vm.loadProject(Bytes.from(atob(data),c=>c.charCodeAt(0)));
        vm.emitWorkspaceUpdate();
    },(await readFile('examples/io.sb3')).toString('base64'));
    await p.waitForFunction(()=>hw.levels[100]===0 && unit.board.mode==='sync');
    await p.evaluate(()=>hw.down[2]=true);
    await p.waitForFunction(()=>hw.modes[100]==='digital' && hw.levels[100]===1);
    await p.evaluate(()=>{hw.down[2]=false; hw.down[1]=true;});
    await p.waitForFunction(()=>hw.levels[100]===0);
    // USB is synchronized but the flag has not been pressed since the load.
    await p.evaluate(()=>{hw.down[1]=false; hw.down[121]=true;});
    await p.waitForFunction(()=>hw.tone===440);
    await p.waitForFunction(()=>hw.tone===0);
    await p.evaluate(()=>hw.down[121]=false);
    console.log('io.sb3 passed with simulated A, B and logo even before the flag.');
    await p.evaluate(async data=>{
        const Bytes=document.querySelector('#scratch-frame').contentWindow.Uint8Array;
        await vm.loadProject(Bytes.from(atob(data),c=>c.charCodeAt(0)));
        vm.emitWorkspaceUpdate();
    },(await readFile('examples/outputs.sb3')).toString('base64'));
    await p.waitForFunction(()=>!device.isTouched('LOGO'));
    await p.evaluate(()=>hw.events.g11());
    await p.waitForFunction(()=>hw.letter==='HELLO' && hw.speed===100);
    await p.click('#run');
    await p.waitForFunction(()=>hw.pixel.filter(Boolean).length===16);
    await p.waitForFunction(()=>hw.modes[100]==='pwm' && hw.levels[100]===512);
    assert.equal(await p.evaluate(()=>hw.pixel.map(x=>Number(!!x)).join('')),'0101011111111110111000100');
    await p.evaluate(()=>hw.down[2]=true);
    await p.waitForFunction(()=>hw.modes[100]==='digital' && hw.levels[100]===1);
    await checkPassiveReads(p); // The guard must survive SB3 loads.
    await p.evaluate(()=>{hw.down[2]=false; hw.down[121]=true});
    await p.waitForFunction(()=>hw.tone===440 && hw.volume===153);
    await p.evaluate(()=>hw.down[121]=false);
    await p.waitForFunction(()=>hw.tone===0);
    assert.deepEqual(await p.evaluate(()=>[hw.speaker,hw.audioPin,hw.modes[100],hw.levels[100]]),[true,false,'digital',1]);
    await p.evaluate(()=>hw.down[1]=true);
    await p.waitForFunction(()=>hw.modes[100]==='digital' && hw.levels[100]===0);
    await p.evaluate(()=>{hw.down[1]=false; hw.letter=''; hw.events.g11()});
    await p.waitForFunction(()=>hw.letter==='HELLO');
    await p.click('#usb');
    await p.waitForSelector('#output-count');
    const log=await p.locator('#output-log').textContent();
    for(const entry of ['画面 16点','P0 100%','音 440 Hz（60%）','音を停止','P0 50%','P0 0%','文字 5字']) assert.ok(log.includes(entry),log);
    const counts=(await p.locator('#output-count').textContent()).match(/\d+/g);
    assert.equal(counts[0],counts[1]);
    await p.click('#connection form button');
    console.log('outputs.sb3 passed. Board replies:',log);
    await call('displayText',{TEXT:'123456789012345678',DELAY:10});
    assert.equal(await p.evaluate(()=>hw.letter),'123456789012345678');
    await call('displayText',{TEXT:'Ａあ🌸',DELAY:10});
    assert.equal(await p.evaluate(()=>hw.letter),'A??');
    // A missing, stale or interrupted half-frame must never change a prior picture.
    await p.evaluate(async()=>{
        await device._ble.command([66,...Array(15).fill(255)]);
        await device._ble.command([64]);
        await device._ble.command([67,...Array(10).fill(255)]);
    });
    await p.waitForFunction(()=>document.querySelector('#output-log').textContent.endsWith('画面 0点'));
    await p.waitForTimeout(150);
    assert.ok(await p.evaluate(()=>hw.pixel.every(n=>n===0)));
    await p.evaluate(()=>device._ble.command([66,...Array(15).fill(255)]));
    await p.waitForTimeout(650);
    await p.evaluate(()=>device._ble.command([67,...Array(10).fill(255)]));
    await p.waitForTimeout(150);
    assert.ok(await p.evaluate(()=>hw.pixel.every(n=>n===0)));
    await call('setAnalogOut',{PIN:'0',LEVEL:50});
    await call('playTone',{FREQ:440,VOL:50});
    await p.waitForFunction(()=>hw.levels[100]===512 && hw.tone===440);
    await p.click('#halt');
    await p.waitForFunction(()=>hw.modes[100]==='digital' && hw.levels[100]===0 && hw.tone===0);
    await p.click('#run');
    await p.waitForFunction(()=>hw.levels[100]===512);
    await call('setDigitalOut',{PIN:'1',LEVEL:'true'});
    await p.waitForFunction(()=>hw.levels[101]===1);
    await p.evaluate(()=>hw.drop());
    await p.waitForFunction(()=>hw.levels[100]===0 && hw.levels[101]===0 && unit.board.mode==='lost');
    assert.deepEqual(errors,[]);
    console.log('USB handshake, version rejection, reconnect, More I/O, Mini Scales, Radio, emergency stop and watchdog passed (mock hardware).');
} finally {await browser.close()}
