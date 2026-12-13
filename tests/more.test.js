import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {attachMore} from '../native-scratch/more.js';

test('simulator isolates output and new physical sessions require fresh state and run',async()=>{
    const runtime = new EventEmitter();
    let stops = 0;
    const writes = [];
    const device = {
        buttonEvents:{A:{},B:{}},
        setPinServo(){writes.push("servo");}, readDigitalLevel:()=>1,
        readLightLevel:()=>255, readTemperature:()=>20, isButtonPressed:()=>false,
        scan(){this._ble = {};},
        isConnected(){return !!this._ble;},
        disconnect(){this._ble = null;},
        async updateState(){this.buttonState = {};},
        displayPixels(){return this.sendCommandSet([{}]);},
        sendCommandSet(batch){return this.sendCommand(batch[0]);},
        sendCommand(command){writes.push(command);}
    };
    const board = attachMore({runtime,stopAll(){stops++;}},device,()=>{});
    board.simulate();
    await device.setPinServo(0,180);
    assert.equal(board.port.angle,180);
    board.selectPart('pir');
    board.port.motion = true;
    assert.equal(device.readDigitalLevel(0),1);
    assert.equal(device.readDigitalLevel(1),0);
    board.selectPart('none');
    assert.equal(device.readDigitalLevel(0),0);
    board.press('B',true);
    assert.ok(device.isButtonPressed('B'));
    board.press('B',false);
    assert.ok(device.buttonEvents.B.CLICK);
    runtime.emit('PROJECT_START');
    device.sendCommandSet([{}]);
    device.scan();
    runtime.emit('PROJECT_START');
    device.sendCommandSet([{}]);
    await device.updateState();
    device.sendCommandSet([{}]);
    assert.equal(writes.length,0);
    runtime.emit('PROJECT_START');
    const old = [{}];
    device.sendCommandSet(old);
    assert.equal(writes.length,1);
    const before = stops;
    device.disconnect();
    board.poll();
    assert.equal(board.mode,'lost');
    assert.ok(stops > before);
    device.scan();
    await device.updateState();
    runtime.emit('PROJECT_START');
    device.sendCommand(old[0]);
    device.sendCommandSet(old);
    board.simulate();
    device.sendCommandSet([{}]);
    assert.equal(writes.length,1);
});
