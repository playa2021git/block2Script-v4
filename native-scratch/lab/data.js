import {catalog} from './sensors.js';

export const label=(k,defs=catalog)=>{
    const d=defs[k]||catalog[k];
    return d.name+(d.unit?'（'+d.unit+'）':'')+(d.kind==='実測'?'':'［'+d.kind+'］');
};
export const round=x=>Number.isFinite(x)?+x.toFixed(3):'—';

// Keep the sensor samples intact. Each trial owns its display reference in grams.
export function referenced(value,key,info){
    return key==='weight' && Number.isFinite(value) && Number.isFinite(info?.zeroGrams)
        ? value-info.zeroGrams : value;
}

export function recentRange(rows,seconds){
    const end=rows.at(-1)?.t??0;
    return [Math.max(0,end-seconds),end];
}

export class Trial {
    constructor(name,source,interval,start=Date.now()){
        this.info={id:crypto.randomUUID(),name,source,interval,start,defs:{},events:[]};
        this.rows=[];
        this.cells=0;
        this.next=start;
        this.pending={};
        this.times={};
    }
    mark(note,now=Date.now(),gap=false){
        if(this.info.events.length<5000) this.info.events.push({t:(now-this.info.start)/1000,note,gap});
        if(gap){
            this.pending={};
            this.times={};
            this.break=true;
        }
    }
    sample(values,at,keys,now){
        if(this.full) return;
        for(const k of keys){
            if(values[k]===null){delete this.pending[k];delete this.times[k];}
            if(!Number.isFinite(values[k])) continue;
            this.info.defs[k]??=catalog[k];
            this.pending[k]=values[k];
            if(at[k]!=null) this.times[k]=at[k];
        }
        if(now<this.next || !Object.keys(this.pending).length) return;
        const {interval,start}=this.info;
        this.rows.push({t:(now-start)/1000,v:this.pending,at:this.times,gap:this.break});
        this.cells+=Object.keys(this.pending).length;
        this.full=this.rows.length>=100000 || this.cells>=1000000;
        this.pending={};
        this.times={};
        this.break=false;
        // Keep a fixed sampling grid, but never invent rows for missed deadlines.
        if(interval) this.next+=interval*(1+Math.floor((now-this.next)/interval));
    }
}

export function stats(points){
    const a=points.map(p=>p.y).sort((a,b)=>a-b), n=a.length;
    if(!n) return 'データなし';
    const mean=a.reduce((s,v)=>s+v,0)/n;
    const sd=Math.sqrt(a.reduce((s,v)=>s+(v-mean)**2,0)/n);
    return '最小 '+round(a[0])+'　最大 '+round(a.at(-1))+'　平均 '+round(mean)+'　中央値 '+round((a[(n-1)>>1]+a[n>>1])/2)+'　標準偏差 '+round(sd)+'　'+n+' 件　'+round(points.at(-1).t-points[0].t)+' 秒';
}

export function series(rows,k,x='',step=0,info){
    const result=[];
    let next=0,gap=false;
    for(const row of rows){
        if(row.gap) gap=true;
        const y=referenced(row.v[k],k,info), horizontal=x?referenced(row.v[x],x,info):row.t;
        if(!Number.isFinite(y)||!Number.isFinite(horizontal)||row.t<next) continue;
        result.push({x:horizontal,y,t:row.t,gap});
        gap=false;
        if(step) next+=step*(1+Math.floor((row.t-next)/step));
    }
    return result;
}

export function table(info,rows,keys,details,from,to,limit=Infinity){
    const header=['経過時間（秒）',...keys.map(k=>label(k,info.defs)),'取得元'];
    if(details) header.push('実験名','時刻（UTC）','目印',...keys.map(k=>label(k,info.defs)+' 受信時刻（UTC）'));
    if(keys.includes('weight') && Number.isFinite(info.zeroGrams)){
        header[1+keys.indexOf('weight')]='重量（g）［0 g 基準 '+info.zeroGrams+' g］';
    }
    const items=details?[...rows,...info.events.filter(e=>e.t>=from&&e.t<=to)].sort((a,b)=>a.t-b.t):rows;
    return [header,...items.slice(0,limit).map(r=>{
        const cells=[round(r.t),...keys.map(k=>referenced(r.v?.[k],k,info)??''),info.source];
        if(details) cells.push(info.name,new Date(info.start+r.t*1000).toISOString(),r.note||'',
            ...keys.map(k=>r.at?.[k]!=null?new Date(r.at[k]).toISOString():''));
        return cells;
    })];
}

export function serialize(grid,sep='\t'){
    return grid.map(row=>row.map(value=>{
        if(typeof value==='number') return String(value);
        let s=String(value).replace(/[\x00-\x1f\x7f\u2028\u2029]/g,' ');
        if(/^[\s\u200b]*[=+@\-＝＋＠－]/u.test(s)) s="'"+s;
        if(sep===',') return '"'+s.replaceAll('"','""')+'"';
        return s;
    }).join(sep)).join('\r\n');
}

// Persist only changed chunks. Keep unloaded trials out of the JS heap.
const chunk=256;
export async function archive(){
    const db=await new Promise((resolve,reject)=>{
        const req=indexedDB.open('block2script-v4-lab',1);
        req.onupgradeneeded=()=>{req.result.createObjectStore('index');req.result.createObjectStore('data');};
        req.onerror=()=>reject(req.error);
        req.onsuccess=()=>resolve(req.result);
    });
    const range=id=>IDBKeyRange.bound([id,0],[id,Infinity]);
    const read=req=>new Promise((resolve,reject)=>{
        req.onsuccess=()=>resolve(req.result);
        req.onerror=()=>reject(req.error);
    });
    return {
        list:()=>read(db.transaction('index').objectStore('index').getAll()),
        load:async info=>({info,rows:(await read(db.transaction('data').objectStore('data').getAll(range(info.id)))).flat()}),
        write(trial,remove=false){
            return new Promise((resolve,reject)=>{
                const tx=db.transaction(['index','data'],'readwrite');
                const {info,rows}=trial;
                const data=tx.objectStore('data'),index=tx.objectStore('index');
                tx.onabort=()=>reject(tx.error);
                tx.oncomplete=resolve;
                if(remove){index.delete(info.id);data.delete(range(info.id));return;}
                index.put(info,info.id);
                for(let i=Math.floor((trial.saved||0)/chunk)*chunk;i<rows.length;i+=chunk)
                    data.put(rows.slice(i,i+chunk),[info.id,i]);
                const n=rows.length;
                tx.oncomplete=()=>{trial.saved=n;resolve();};
            });
        }
    };
}
