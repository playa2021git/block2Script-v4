import {chromium} from './qa/node_modules/playwright/index.mjs';
import {stripTypeScriptTypes} from 'node:module';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {boardModel} from '../tests/board-model.mjs';
const source=stripTypeScriptTypes(await readFile('firmware/main.ts','utf8'));
const browser=await chromium.launch({executablePath:process.env.BLOCK2SCRIPT_BROWSER});
const p=await browser.newPage({viewport:{width:1366,height:768}});
p.setDefaultTimeout(8000);
const errors=[];
p.on('pageerror',err=>{errors.push(err.message);console.error(err.message)});
try {
    await p.goto(process.env.BLOCK2SCRIPT_TEST_URL||'http://127.0.0.1:5175/block2script-v3/');
    await p.waitForSelector('#link');
    await p.evaluate(([model,src])=>{
        const create=new Function('return '+model)();
        const hw=window.hw=create(src);
        hw.other=create(src);
        hw.other.other=hw;
        window.vm=document.querySelector('#scratch-frame').contentWindow.scratchNative.vm;
        window.unit=vm.runtime.b2s;
        window.device=vm.runtime.peripheralExtensions.microbitMore;
        Object.defineProperty(navigator,'serial',{value:{
            getPorts:async()=>hw.chosen?[hw.port]:[],
            requestPort:async()=>{hw.chosen++;return hw.port}
        }});
        hw.old=true;
    },[boardModel.toString(),source]);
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
    await call('setAnalogOut',{PIN:'0',LEVEL:100});
    await call('playTone',{FREQ:440,VOL:100});
    await p.waitForFunction(()=>hw.levels[100]===1023 && hw.tone===440);
    assert.equal(await call('getAnalogValue',{PIN:'1'}),50);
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
    await p.click('#halt');
    await p.waitForFunction(()=>hw.levels[100]===0 && hw.tone===0);
    await p.click('#run');
    await call('setDigitalOut',{PIN:'1',LEVEL:'true'});
    await p.waitForFunction(()=>hw.levels[101]===1);
    await p.evaluate(()=>hw.drop());
    await p.waitForFunction(()=>hw.levels[101]===0 && unit.board.mode==='lost');
    assert.deepEqual(errors,[]);
    console.log('USB handshake, version rejection, reconnect, More I/O, Mini Scales, Radio, emergency stop and watchdog passed (mock hardware).');
} finally {await browser.close()}
