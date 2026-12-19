import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {music,frequency} from '../native-scratch/music.js';
import Music from '../native-scratch/music.cjs';
import {patterns} from '../native-scratch/pickers.js';

test('icons encode 45 distinct 5×5 patterns',()=>{
    const rows=Object.values(patterns);
    assert.equal(new Set(rows.map(String)).size,45);
    assert.ok(rows.every(r=>r.length===5 && r.every(n=>Number.isInteger(n) && n>=0 && n<32)));
});

test('pitch, tempo, duration, live volume, retries and cancellation',async()=>{
    const runtime=new EventEmitter(),events=[];
    let busy=true;
    const device={
        playTone(hz,volume){
            if(busy){busy=false;return;}
            events.push([hz,volume]);
            return Promise.resolve();
        },
        async stopTone(){events.push([0]);}
    };
    runtime.b2s={music:music(runtime,device)};
    const blocks=new Music(runtime);
    assert.deepEqual(['A4','C4','C#4','C6','-','B6'].map(frequency),[440,262,277,1047,0,0]);
    blocks.setTempo({BPM:110});
    blocks.changeTempo({DELTA:10});
    assert.equal(blocks.tempo(),120);
    const start=performance.now();
    await blocks.playNote({NOTE:'A4',BEATS:'1/4'});
    assert.ok(performance.now()-start>=115);
    assert.deepEqual(events,[[440,60],[0]]);
    await blocks.startTone({HZ:330});
    await blocks.setVolume({LEVEL:0});
    await blocks.setVolume({LEVEL:40});
    assert.deepEqual(events.slice(-3),[[330,60],[0],[330,40]]);
    assert.equal(blocks.melody({SONG:'C4 E4',BPM:300,MODE:'background'}),undefined);
    await blocks.stop({});
    await blocks.rest({BEATS:'1/4'});
    assert.deepEqual(events.slice(-3),[[262,40],[0],[0]]);
    runtime.emit('PROJECT_LOADED');
    assert.equal(blocks.volume(),60);
});
