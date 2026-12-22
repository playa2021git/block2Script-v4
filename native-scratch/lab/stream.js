import {virtual,catalog} from './sensors.js';

export function observe(vm,device,board,onRow,onEvent,onMode){
    const rt=vm.runtime;
    let link,mode,outputs={},lastScale;
    let pending={},times={},ai={},variables=new Map(),lastFrame=0;
    const event=text=>onEvent(text,Date.now());
    rt.on('PROJECT_START',()=>event('緑の旗'));
    rt.on('PROJECT_STOP_ALL',()=>event('停止'));
    rt.on('B2S_INFERENCE',(key,value)=>{ai[key]=value;});
    function listVariables(){
        const next=new Map();
        for(const target of rt.targets.filter(t=>t.isOriginal)){
            for(const v of Object.values(target.variables)){
                if(v.type!=='') continue;
                const id='var:'+target.id+':'+v.id;
                catalog[id]={group:'Scratch',name:target.getName()+' / '+v.name,kind:'変数',unit:'',
                    hint:'作品内の数値だけ。単位と範囲は作品次第。カウンタの変化とボタンを比べよう。'};
                next.set(id,v);
            }
        }
        variables=next;
        return [...next.keys()];
    }
    function flush(values,now){
        Object.assign(values,ai);
        ai={};
        for(const [id,v] of variables){
            if(['string','number'].includes(typeof v.value) && String(v.value).trim() && Number.isFinite(Number(v.value)))
                values[id]=Number(v.value);
        }
        for(const key of new Set([...Object.keys(outputs),...Object.keys(values)])){
            if(!/^(out|servo)\d+$/.test(key)) continue;
            if(values[key]!==outputs[key]) event(catalog[key].name+' '+(values[key]==null?'解除':+values[key].toFixed(2)+catalog[key].unit));
        }
        outputs=Object.fromEntries(Object.entries(values).filter(([key])=>/^(out|servo)\d+$/.test(key)));
        const stamp=times;
        pending={};times={};lastFrame=now;
        onRow(values,stamp,now);
    }
    function receive(ch,v,now){
        if(board.mode!=='sync'||device._ble!==link) return;
        if(ch===50 && lastScale!==(v.weight!=null)){
            lastScale=v.weight!=null;
            event('重量センサ '+(lastScale?'接続':'未接続'));
        }
        // Preserve repeated asynchronous packets (e.g. multiple radio arrivals).
        if(Object.keys(v).some(k=>k in pending)) flush({...pending,...link.probe.outputs},now);
        Object.assign(pending,v);
        for(const k in v) times[k]=now;
        if(ch===2) flush({...pending,...link.probe.outputs},now);
    }
    function poll(){
        if(mode!==board.mode || link!==device._ble){
            if(link) link.observe=null;
            mode=board.mode;
            link=device._ble;
            pending={};times={};outputs={};ai={};lastScale=undefined;
            if(mode==='sync' && link) link.observe=receive;
            onMode(mode);
        }
        const now=Date.now();
        if(mode==='virtual') flush(virtual(board,device,rt.b2s),now);
        if(mode==='sync' && now-lastFrame>160 && Object.keys(pending).length)
            flush({...pending,...link.probe.outputs},now);
    }
    setInterval(poll,100);
    poll();
    return listVariables;
}
