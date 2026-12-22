import test from 'node:test';
import assert from 'node:assert/strict';
import {Probe} from '../native-scratch/lab/sensors.js';
import {Trial,stats,table,serialize,series,recentRange} from '../native-scratch/lab/data.js';
import {histogram,thin} from '../native-scratch/lab/plot.js';

test('firmware frame units, unavailable inputs and output modes',()=>{
    const p=new Probe(),state=Uint8Array.of(1,0,0,41,0,125,31);
    assert.deepEqual(p.decode(1,state),{temp:-3,light:0,A:1,B:0,LOGO:1});
    p.command([1,1]);p.command([36,0,0]);
    assert.equal(p.decode(1,state).sound,31);
    assert.equal(p.decode(1,state).din0,1);
    p.command([34,0,0,2]);
    assert.equal(p.outputs.out0,50);
    assert.equal(p.decode(1,state).din0,undefined);
    p.command([35,0,90,0,0,0,0,0]);
    assert.deepEqual(p.outputs,{servo0:90});
    p.command([241]);assert.deepEqual(p.outputs,{});
    p.command([2,0,1]);assert.equal(p.decode(1,state).touch0,1);
    assert.equal(p.decode(50,new Uint8Array(5)).weight,null);
    assert.equal(p.decode(50,Uint8Array.of(1,0,0,0,0)).weight,0);
    assert.equal(p.decode(49,Uint8Array.of(1,199,0,0,0,0,0,0,0,0)).rssi,-57);
    const b=new Uint8Array(18),view=new DataView(b.buffer);
    view.setInt16(4,-1024,true);view.setInt16(12,3,true);view.setInt16(14,-4,true);
    const m=p.decode(2,b);
    assert.equal(m.ax,-1000);assert.equal(m.asum,1000);assert.equal(m.msum,5);
    assert.equal(m.heading,undefined);
});
test('sparse values, changes of selection, actual time and spreadsheet safety',()=>{
    const t=new Trial('=1+2','USB 実機',250,0);
    t.sample({temp:0},{temp:0},['temp'],0);
    t.sample({weight:50},{weight:95},['weight'],100);
    t.sample({temp:-1},{temp:252},['temp'],260);
    t.mark('  @SUM()\n,x',300);
    t.sample({temp:-2},{temp:560},['temp'],560);
    assert.equal(t.rows[2].v.weight,undefined);
    const grid=table(t.info,t.rows,['temp','weight'],true,0,1);
    assert.equal(grid[2][2],50);assert.match(grid[2].at(-1),/\.095Z/);
    const tsv=serialize(grid);
    assert.match(tsv,/0\t0\t\tUSB/);assert.match(tsv,/\t-1\t50/);assert.match(tsv,/'=1\+2/);
    assert.equal(tsv.split('\r\n').length,5);
    assert.match(serialize(grid,','),/"'  @SUM\(\) ,x"/);
    assert.match(stats(series(t.rows,'temp')),/中央値 -1/);
});
test('100,000 readings preserve peaks and raw rows under display reduction and resampling',()=>{
    const t=new Trial('長時間','仮想',0,0);
    for(let i=0;i<100010;i++) t.sample({light:i===257?255:i%10},{},['light'],i*80);
    assert.equal(t.rows.length,100000);assert.ok(t.full);
    const a=series(t.rows,'light'),b=thin(a,600);
    assert.ok(b.length<=1200&&b.some(p=>p.y===255));
    assert.equal(histogram(a).reduce((s,p)=>s+p.y,0),100000);
    assert.equal(series(t.rows,'light','',1).length,8000);
    assert.equal(t.rows[257].v.light,255);
});

test('a moving time window preserves all rows and includes its lower edge',()=>{
    const rows=[0,5,15].map(t=>({t}));
    assert.deepEqual(recentRange([],10),[0,0]);
    assert.deepEqual(recentRange(rows,10),[5,15]);
    rows.push({t:20});
    assert.deepEqual(recentRange(rows,10),[10,20]);
    assert.deepEqual(recentRange(rows,30),[0,20]);
    assert.equal(rows.length,4);
});

test('weight correction is local to one trial, including scatter axes and exported values',()=>{
    const t=new Trial('差分','USB 実機',0,0);
    for(const [i,v] of [-31,80,undefined,0].entries())
        t.sample({weight:v,temp:21},{},['temp','weight'],100*i);
    const raw=structuredClone(t.rows);
    t.info.zeroGrams=-31;
    assert.deepEqual(series(t.rows,'weight','',0,t.info).map(p=>p.y),[0,111,31]);
    assert.deepEqual(series(t.rows,'temp','weight',0,t.info).map(p=>p.x),[0,111,31]);
    const grid=table(t.info,t.rows,['temp','weight'],false,0,1);
    assert.match(grid[0][2],/基準 -31 g/);
    assert.deepEqual(grid.slice(1).map(r=>r[2]),[0,111,'',31]);
    assert.deepEqual(t.rows,raw);
    assert.deepEqual(series(t.rows,'weight').map(p=>p.y),[-31,80,0]);
});
