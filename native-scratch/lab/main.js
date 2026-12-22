import markup from './view.html?raw';
import css from './style.css?inline';
import {catalog} from './sensors.js';
import {recentRange,referenced,Trial,archive,label,round,table,serialize} from './data.js';
import {observe} from './stream.js';
import {plots,download} from './plots.js';

const modes={virtual:'仮想',sync:'USB 実機',lost:'接続切れ',connecting:'接続中',idle:'未接続'};
const intervals=[0,.1,.25,.5,1,2,5,10,30,60];

export function mountLab(vm,device,board){
    const launcher=document.querySelector('#lab');
    const host=document.createElement('div');
    host.id='lab-host';
    host.hidden=true;
    document.body.append(host);
    const root=host.attachShadow({mode:'open'});
    root.innerHTML='<style>'+css+'</style>'+markup;
    const $=id=>root.getElementById(id);
    const selected=new Set(['light']);
    const history=new Map(),cache=new Map(),indicators=new Map();
    let watchLive=false,live,record,review,compare,paused=false,db,mode,latest={},timer,revision=0;
    const current=()=>review||record||live;
    const active=()=>!host.hidden||!!record;
    const source=()=>modes[board.mode];
    const tell=msg=>{
        $('labNotice').textContent=msg;
        clearTimeout(timer);
        timer=setTimeout(()=>$('labNotice').textContent='',5000);
    };
    const warn=()=>{$('warning').textContent='端末への保存に失敗しました。ページを閉じる前に CSV を保存してください。';};
    function save(trial){
        if(!trial) return;
        if(!db) return cache.set(trial.info.id,trial);
        db.write(trial).catch(()=>{cache.set(trial.info.id,trial);warn();});
    }
    const load=id=>cache.get(id)||db.load(history.get(id));
    const graph=plots(root,$,tell);
    const displayed=()=>watchLive?live:current();
    function range(data=displayed()){
        const seconds=Number($('timeWindow').value);
        if(seconds>0) return recentRange(data.rows,seconds);
        // Live and recorded rows have different time origins. Align a manual
        // selection with the recording when exporting from the live view.
        const offset=(displayed().info.start-data.info.start)/1000;
        const until=$('to').valueAsNumber;
        return [Math.max(0,($('from').valueAsNumber||0)+offset),Number.isFinite(until)?until+offset:Infinity];
    }
    function resetRange(){
        if($('timeWindow').value==='manual') $('timeWindow').value='0';
        $('from').value=$('to').value='';
        $('limited').checked=false;
    }
    $('timeWindow').onchange=()=>{
        $('from').value=$('to').value='';
    };
    function manualRange(){
        $('timeWindow').value=$('from').value||$('to').value?'manual':'0';
    }
    $('from').onchange=$('to').onchange=manualRange;
    $('fromNow').onclick=()=>{
        const data=displayed();
        $('from').value=Math.max(0,Date.now()-data.info.start)/1000;
        $('to').value='';
        manualRange();
        tell('今からの変化を表示します。「全体」で元に戻せます。');
        render();
    };
    function render(){
        if(host.hidden) return;
        const data=displayed(), [from,to]=range();
        $('fromNow').disabled=!!review||!!(record&&paused&&!watchLive);
        updateWeight();
        const keys=[...selected];
        // Keep live redrawing and median calculation bounded. Review/export use all rows.
        const tail=data===record && from===0 && to===Infinity && data.rows.length>1500;
        const rows=tail?data.rows.slice(-1500):data.rows.filter(r=>r.t>=from&&r.t<=to);
        const defs=data.info.defs;
        const numeric=Object.keys(defs);
        const x=$('x'),previous=x.value;
        if(x.options.length!==numeric.length || numeric.some((k,i)=>x.options[i]?.value!==k)){
            x.replaceChildren(...numeric.map(k=>new Option(label(k,defs),k)));
            x.value=numeric.includes(previous)?previous:numeric[0]||'';
        }
        $('xChoice').hidden=$('type').value!=='散布';
        const span=Number.isFinite(to)||from>0?round(from)+' 〜 '+round(Number.isFinite(to)?to:Math.max(from,data.rows.at(-1)?.t??0)):round(data.rows.at(-1)?.t??0);
        $('summary').textContent=(tail?'直近 ':watchLive?'ライブ ・ ':'')+data.info.source+' ・ '+rows.length+' 行 / '+span+' 秒';
        $('reset').disabled=!review;
        $('copy').disabled=$('csv').disabled=$('labPreview').disabled=!current().rows.length;
        $('liveView').hidden=!record;
        $('liveView').textContent=watchLive?'記録を見る':'ライブを見る';
        const events=data.info.events.filter(e=>e.t>=from&&e.t<=to);
        $('events').textContent=events.slice(-10).map(e=>'◆ '+round(e.t)+' s  '+e.note).join('　');
        graph(keys,rows,data.info,events,compare,from,to,review?null:latest);
    }
    function display(kind){
        host.className=host.className===kind?'':kind;
        $('split').textContent=host.classList.contains('split')?'広げる':'分割';
        $('mini').textContent=host.classList.contains('mini')?'戻す':'小窓';
        requestAnimationFrame(render);
    }
    launcher.hidden=false;
    launcher.onclick=()=>{host.hidden=false;display('');refreshSensors();};
    $('closeLab').onclick=()=>{
        if(document.fullscreenElement===host) document.exitFullscreen();
        host.className='';host.hidden=true;
    };
    $('full').onclick=async()=>{
        display('');
        try{if(document.fullscreenElement) await document.exitFullscreen();else await host.requestFullscreen();}
        catch{tell('ブラウザの全画面キーをお試しください。');}
    };
    $('split').onclick=()=>display('split');
    $('mini').onclick=()=>display('mini');
    $('liveView').onclick=()=>{watchLive=!watchLive;resetRange();render();};
    $('analysis').onclick=()=>{$('advanced').hidden=!$('advanced').hidden;};
    $('connectLab').onclick=()=>document.querySelector('#usb').click();
    $('mic').onclick=()=>{
        if(board.mode==='sync') device.configMic(true);
        tell('マイクの有効化を要求しました。反応がない場合は再度押してください。');
    };
    $('compass').onclick=()=>{
        if(board.mode==='sync') device.readCompassHeading();
        tell('基板の表示に従って校正し、向きを変えてください。');
    };
    function event(note,now=Date.now(),gap=false){
        if(!live||!active()) return;
        if(gap) live.gap=true;
        live.info.events.push({t:(now-live.info.start)/1000,note});
        if(live.info.events.length>300) live.info.events.shift();
        if(record&&!paused) record.mark(note,now,gap);
    }
    function change(next){
        mode=next;
        latest={};
        live={info:{start:Date.now(),name:'ライブ',source:modes[next],defs:{},events:[]},rows:[]};
        record?.mark(modes[next],Date.now(),true);
        if(record && ['sync','virtual'].includes(next) && source()!==record.info.source){
            finish();
            tell('実機・仮想の切替前までを保存しました。新しい記録を開始できます。');
        }
        $('activation').hidden=next!=='sync';
        $('simulation').hidden=next!=='virtual';
        $('connectLab').disabled=next==='connecting';
        $('connectLab').textContent=next==='sync'?'USB 設定':'USB 接続';
        $('connectionStatus').textContent=modes[next];
        if(!record&&!review) resetRange();
        // Keep the same reference throughout a recording, even across a brief USB outage.
        if(record) live.info.zeroGrams=record.info.zeroGrams;
        if($('zeroDialog').open) $('zeroDialog').close();
        if(next==='lost') tell('通信が切れました。再接続まで欠測になります。');
    }
    function receive(v,at,now){
        if(host.hidden&&!record) return;
        const sample={};
        for(const k of selected){
            if(Number.isFinite(v[k])){
                latest[k]={value:v[k],now:at[k]??now};
                sample[k]=v[k];
                live.info.defs[k]??=catalog[k];
            }else if(v[k]===null) delete latest[k];
        }
        if(Object.keys(sample).length){
            live.rows.push({t:(now-live.info.start)/1000,v:sample,at,gap:live.gap});
            live.gap=false;
            if(live.rows.length>1500) live.rows.shift();
        }
        if(record&&!paused&&source()===record.info.source){
            record.sample(v,at,selected,now);
            if(record.full){
                finish();
                $('warning').textContent='記録上限に達したため終了しました。CSV を保存して新しい実験を開始してください。';
            }
        }
    }
    const variables=observe(vm,device,board,receive,event,change,active);
    function refreshSensors(){
        const groups=new Map(),open=new Set([...$('labSensors').querySelectorAll('details[open]')].map(el=>el.dataset.group));
        const vars=variables();
        const keys=new Set([...Object.keys(catalog).filter(k=>!k.startsWith('var:')),...vars,...Object.keys(current().info.defs)]);
        indicators.clear();
        for(const key of keys){
            const d=current().info.defs[key]||catalog[key];
            catalog[key]??=d;
            if(!groups.has(d.group)){
                const detail=document.createElement('details');
                detail.dataset.group=d.group;
                const title=document.createElement('summary');
                title.textContent=d.group;
                detail.append(title);
                detail.open=open.has(d.group)||d.group==='環境';
                groups.set(d.group,detail);
            }
            const group=groups.get(d.group);
            const row=document.createElement('label');
            row.title=d.hint;
            const check=document.createElement('input');
            check.type='checkbox';check.value=key;check.checked=selected.has(key);
            if(check.checked) group.open=true;
            check.onchange=()=>{
                if(check.checked) selected.add(key);else selected.delete(key);
                render();
            };
            const name=document.createElement('span'),value=document.createElement('small');
            name.textContent=d.name;
            indicators.set(key,value);
            row.append(check,name,value);group.append(row);
        }
        $('labSensors').replaceChildren(...groups.values());
    }
    $('variables').onclick=refreshSensors;
    $('clear').onclick=()=>{selected.clear();refreshSensors();render();};
    for(const [key,min,max] of [['light',0,255],['temp',-20,60],['pitch',-90,90],['roll',-180,180],['weight',0,5000]]){
        const row=document.createElement('label'),input=document.createElement('input');
        input.type='range';input.min=min;input.max=max;input.id='sim-'+key;
        input.value=key==='temp'?board.temperature:board[key]??0;
        input.oninput=()=>{
            if(board.mode!=='virtual') return;
            const n=+input.value;
            if(key==='weight'){
                if(!board.scale.enabled) board.mountScale(true);
                board.weigh(n);
            } else if(key==='pitch'||key==='roll') board.tilt(key==='pitch'?n:board.pitch,key==='roll'?n:board.roll);
            else board[key==='temp'?'temperature':key]=n;
        };
        row.append(catalog[key].name,input);$('sliders').append(row);
    }
    for(const n of intervals){
        $('interval').add(new Option(n?n+' 秒':'最速',n));
        $('step').add(new Option(n?n+' 秒':'比較なし',n));
    }
    $('interval').value='0.25';
    function lists(){
        const option=i=>new Option(i.name+' ・ '+i.source+' '+new Date(i.start).toLocaleTimeString(),i.id);
        const infos=[...history.values()].sort((a,b)=>b.start-a.start);
        $('history').replaceChildren(new Option(record?'記録中':'ライブ',''),...infos.map(option));
        $('history').value=review?.info.id||'';
        $('compare').replaceChildren(new Option('なし',''),...infos.map(option));
        $('compare').value=compare?.info.id||'';
    }
    archive().then(async store=>{
        db=store;
        for(const info of await db.list()) history.set(info.id,info);
        for(const trial of cache.values()) save(trial);
        lists();
    }).catch(warn);
    async function choose(){
        const rev=++revision;
        try{
            const a=$('history').value?await load($('history').value):null;
            if(rev!==revision) return;
            review=a;compare=null;$('compare').value='';
            if(review && !record){
                selected.clear();
                Object.keys(review.info.defs).forEach(k=>selected.add(k));
            }
            resetRange();refreshSensors();render();
        }catch{tell('この記録を開けませんでした。');}
    }
    $('history').onchange=choose;
    $('compare').onchange=async()=>{
        const rev=++revision;
        try{
            const other=$('compare').value?await load($('compare').value):null;
            if(rev===revision){compare=other;render();}
        }catch{tell('比較の記録を読み込めません。');}
    };
    $('reset').onclick=async()=>{
        if(!review||!confirm('「'+review.info.name+'」の記録を端末から削除しますか？')) return;
        const target=review;
        try{
            if(db) await db.write(target,true);
            cache.delete(target.info.id);history.delete(target.info.id);
            if(compare===target) compare=null;
            review=null;lists();resetRange();render();
        }catch{tell('削除できませんでした。');}
    };
    function updateControls(){
        $('name').disabled=$('interval').disabled=$('history').disabled=!!record;
        $('start').hidden=!!record;
        $('pause').hidden=$('stop').hidden=!record;
        $('pause').textContent=paused?'▶ 再開':'Ⅱ 一時停止';
        $('memo').disabled=$('mark').disabled=!record||paused;
        launcher.classList.toggle('recording',!!record);
        launcher.textContent=record?(paused?'Ⅱ 計測':'● 計測'):'計測';
        lists();render();
    }
    function start(){
        if(!selected.size) return tell('左からセンサを選んでください。');
        if(!['sync','virtual'].includes(board.mode)) return tell('接続を確認してください。');
        ++revision;
        review=compare=null;
        const name=$('name').value.trim()||'実験 '+(history.size+1);
        record=new Trial(name,source(),1000*Number($('interval').value));
        record.info.zeroGrams=live.info.zeroGrams;
        paused=false;
        resetRange();
        updateControls();
    }
    $('start').onclick=start;
    $('pause').onclick=()=>{
        paused=!paused;
        record.mark(paused?'一時停止':'再開',Date.now(),true);
        save(record);updateControls();
    };
    function finish(){
        ++revision;
        watchLive=false;
        review=record;
        record=null;
        history.set(review.info.id,review.info);
        save(review);
        $('name').value=$('memo').value='';
        updateControls();refreshSensors();
    }
    $('stop').onclick=finish;

    // The zero reference belongs only to the lab. Never issue a tare command
    // or change what Scratch, a running control loop or the board receives.
    function rawWeight(){
        const item=latest.weight;
        if(!item || Date.now()-item.now>=1000 || !vm.runtime.b2s.scaleConnected()) return null;
        return item.value;
    }
    function updateWeight(){
        $('weightTools').hidden=!selected.has('weight');
        if($('weightTools').hidden) return;
        const raw=rawWeight(),zero=live.info.zeroGrams;
        $('rawWeight').textContent=source()+' 入力 '+round(raw)+' g'+
            (Number.isFinite(zero)?' ／ 0 g 基準 '+zero+' g':'');
        $('zeroWeight').disabled=raw==null;
        $('zeroWeight').textContent=record?'0 g に合わせて再記録':review?'0 g に合わせてライブへ':'0 g に合わせる';
        $('undoZero').hidden=!Number.isFinite(zero);
        if($('zeroDialog').open){
            $('zeroReading').textContent='現在の入力 '+round(raw)+' g';
            $('confirmZero').disabled=!clearReference && raw==null;
        }
    }
    function applyZero(clear){
        const raw=rawWeight();
        if(!clear && raw==null) return tell('重量センサの次の値を待ってください。');
        const restart=!!record;
        if(restart) finish();
        ++revision;
        review=compare=null;
        live.info.zeroGrams=clear?undefined:raw;
        resetRange();
        if(restart) start();
        else {
            // Hide older live samples without deleting them or editing saved trials.
            if($('timeWindow').value==='0'){
                $('from').value=Math.max(0,(Date.now()-live.info.start)/1000);
                manualRange();
            }
            lists();render();
        }
        tell((clear?'補正を解除しました。':raw+' g を 0 g に合わせました。')+
            (restart?'前の記録を保存し、新しい記録を開始しました。':''));
    }
    let clearReference=false;
    function requestZero(clear){
        if(!record) return applyZero(clear);
        clearReference=clear;
        $('zeroTitle').textContent=clear?'補正を解除して測り直しますか？':'0 g に合わせて測り直しますか？';
        $('zeroHint').textContent=clear?'次の記録では入力値をそのまま使います。':
            'はかりに何も載せず、または空の容器だけを載せて、値が安定したら押してください。';
        $('zeroDialog').showModal();
        updateWeight();
    }
    $('zeroWeight').onclick=()=>requestZero(false);
    $('undoZero').onclick=()=>requestZero(true);
    $('cancelZero').onclick=()=>$('zeroDialog').close();
    $('confirmZero').onclick=()=>{
        $('zeroDialog').close();
        if(record) applyZero(clearReference);
    };
    $('mark').onclick=()=>{event($('memo').value.trim()||'目印');$('memo').value='';render();};
    $('memo').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing) $('mark').click();};
    setInterval(()=>save(record),2000);
    window.addEventListener('pagehide',()=>save(record));
    document.addEventListener('visibilitychange',()=>{if(document.hidden) save(record);});
    $('all').onclick=()=>{$('timeWindow').value='0';resetRange();render();};
    for(const id of ['left','right','zoom','out']) $(id).onclick=()=>{
        const [a,b]=range(),last=(watchLive?live:current()).rows.at(-1)?.t||1;
        const end=Math.min(b,last);
        const span=Math.max(.05,end-a),width=span*({zoom:.5,out:2}[id]||1);
        const center=(a+end)/2+span*({left:-.3,right:.3}[id]||0);
        const start=Math.max(0,Math.min(last-width,center-width/2));
        $('from').value=round(start);$('to').value=round(Math.min(last,start+width));manualRange();render();
    };
    root.addEventListener('change',render);
    function grid(limit=Infinity){
        const {info,rows}=current();
        const keys=Object.keys(info.defs).filter(k=>$('columns').value==='all'||selected.has(k));
        const [a,b]=$('limited').checked?range(current()):[0,Infinity];
        return table(info,rows.filter(r=>r.t>=a&&r.t<=b),keys,$('details').checked,a,b,limit);
    }
    $('copy').onclick=async()=>{
        try{await navigator.clipboard.writeText(serialize(grid()));tell('コピーしました。スプレッドシートで Ctrl＋V を押してください。');}
        catch{tell('コピーできません。クリップボードを許可するか CSV 保存を使ってください。');}
    };
    $('csv').onclick=()=>download(new Blob(['\ufeff',serialize(grid(),',')],{type:'text/csv;charset=utf-8'}),current().info.name+'.csv');
    $('labPreview').onclick=()=>{
        const table=document.createElement('table');
        grid(100).forEach((row,i)=>{
            const tr=table.insertRow();
            for(const value of row){
                const cell=document.createElement(i?'td':'th');
                cell.textContent=value;tr.append(cell);
            }
        });
        root.querySelector('.grid').replaceChildren(table);
        $('sheet').showModal();
    };
    $('closeTable').onclick=()=>$('sheet').close();
    setInterval(()=>{
        if(record){
            const status=(paused?'Ⅱ ':'● ')+modes[mode]+' 計測';
            if(launcher.textContent!==status) launcher.textContent=status;
        }
        if(host.hidden) return;
        $('recordStatus').textContent=record?(paused?'Ⅱ 一時停止':mode==='sync'||mode==='virtual'?'● 記録中':'受信待ち')+' ・ '+record.rows.length+' 行':
            review?'記録済み':'ライブ ・ 未記録';
        $('mic').disabled=!!device._ble?.probe?.mic;
        $('compass').disabled=!!device._ble?.probe?.compass;
        for(const [k,el] of indicators){
            const item=latest[k];
            const text=selected.has(k)?(item&&Date.now()-item.now<1000?round(referenced(item.value,k,live.info))+catalog[k].unit:'—'):'';
            if(el.textContent!==text) el.textContent=text;
        }
        if(!review) render();else updateWeight();
    },250);
    new ResizeObserver(render).observe(host);
    updateControls();
    if(new URLSearchParams(location.search).has('monitor')||location.hash==='#monitor') launcher.click();
}
