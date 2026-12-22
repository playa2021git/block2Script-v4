// Run with the path to a checkout of block2script-prompt-builder.
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const root=resolve(process.argv[2]);
const {generatePrompt,sampleState,wateringSampleState,emptyState,makeItem}=await import(pathToFileURL(resolve(root,'core.js')));
const {securityState}=await import(pathToFileURL(resolve(root,'tests/fixtures/security.mjs')));
const lesson=(sensors,actuators,purpose,behavior)=>({...emptyState(),purpose,behavior,
    sensors:sensors.map((id,i)=>makeItem(id,'s'+i)),actuators:actuators.map((id,i)=>makeItem(id,'a'+i))});
const light=sampleState();
light.sensors[1].connections.signal='P0';
const conflict=wateringSampleState();
conflict.sensors[1].connections.signal='P0';
assert.throws(()=>generatePrompt(conflict),/P0/);
const cases={
    '01-light':light,
    '02-missing':sampleState(),
    '03-scale':lesson(['scale','buttons'],['led'],'量りの表示','旗で開始。接続中だけ0.25秒ごとに重さが200g以上なら月、他は消灯。未接続も消灯。Aで風袋引き。'),
    '04-music':lesson(['buttons'],['speaker','led'],'月のチャイム','Aで月を表示し、音量40%、120 BPMで真ん中のドを半拍、半拍休んでソを1拍。終了後消灯。'),
    '05-radio':lesson(['scale','buttons'],['led'],'2台で重さを知らせる','無線グループ2。送信側はAを押したとき重量センサ接続中ならgの数値を送る。受信側は200g以上でハート、それ以外は消灯。別々の作品にして。'),
    '06-precise':securityState('precise'),'07-auto':securityState(),'08-pump':wateringSampleState(),
    '09-distance':lesson(['distance'],['led'],'距離で合図','10cmより近ければ星を表示する。'),
    '10-long':lesson(['buttons'],['led'],'無線で連絡','Aで「体育館に集合です」を文字列で無線送信する。グループ3。')
};
for(const [key,state] of Object.entries(cases)){
    const prompt=generatePrompt(state);
    assert.ok(prompt.includes('【目的】')&&prompt.includes('【動作条件】')&&prompt.includes('【Gemへの進め方】'));
    await writeFile('docs/gem-kit/cases/'+key+'.txt',prompt+'\n');
}
