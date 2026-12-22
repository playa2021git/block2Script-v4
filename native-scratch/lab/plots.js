import {catalog} from './sensors.js';
import {referenced,series,round,stats,label} from './data.js';
import {draw} from './plot.js';

const colors=['#1866c4','#047c66','#b44419','#8545b0','#a31f58'];
const reference=(k,info)=>k==='weight'&&Number.isFinite(info.zeroGrams)?'［基準 '+info.zeroGrams+' g］':'';
export function download(blob,name){
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob);a.download=name;a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
export function plots(root,$,tell){
    const cards=new Map(),styles=new Map();
    let signature;
    function card(key){
        const el=document.createElement('article');
        el.innerHTML='<div class="heading"><strong></strong><output></output><div class="spacer"></div><input type="color" title="グラフの色"><select aria-label="線種"><option>実線</option><option>破線</option></select></div><canvas></canvas><div class="foot"><span>カーソルで値を確認</span><div class="spacer"></div><button>PNG 保存</button><button>画像コピー</button></div><div class="stats"></div><details><summary>何を測っている？</summary><span></span></details>';
        const get=s=>el.querySelector(s);
        const canvas=get('canvas');
        const style=styles.get(key),color=get('input'),dash=get('select');
        color.value=style.color;dash.selectedIndex=Number(style.dash);
        color.onchange=()=>style.color=color.value;
        dash.onchange=()=>style.dash=!!dash.selectedIndex;
        canvas.onpointermove=e=>get('.foot span').textContent=canvas.probe?.(e.offsetX,e.offsetY)||'';
        const [save,copy]=el.querySelectorAll('button');
        save.onclick=()=>canvas.toBlob(blob=>download(blob,catalog[key].name+'.png'));
        copy.onclick=async()=>{
            try{
                const blob=new Promise(resolve=>canvas.toBlob(resolve));
                await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);
                tell('グラフの画像をコピーしました。');
            }catch{tell('画像をコピーできません。PNG 保存をお試しください。');}
        };
        $('charts').append(el);
        cards.set(key,{get,canvas});
    }
    return (keys,rows,info,events,compare,from,to,latest)=>{
        const type=$('type').value,scatter=type==='散布',x=scatter?$('x').value:'';
        const overlay=$('overlay').checked;
        const multiple=['線','階段','散布'].includes(type);
        const step=Number($('step').value);
        const def=k=>info.defs[k]||catalog[k];
        const warnings=[];
        if(!keys.length) warnings.push('左から調べたいセンサを選んでください。');
        if(scatter && (!x||!keys.some(k=>k!==x))) warnings.push('散布図には2項目を選択し、横軸を指定してください。');
        if(!multiple&&(overlay||compare||step)) warnings.push('重ね合わせ・比較には折れ線、階段、散布図を選んでください。');
        if(overlay&&multiple&&keys.length>1&&(!def(keys[0]).unit||new Set(keys.map(k=>def(k).unit)).size>1)) warnings.push('単位が違う、または単位のない項目は別々に表示します。');
        if(type==='分布'&&keys.some(k=>def(k).range?.[1]===1)) warnings.push('ON・OFF の時刻は階段グラフで調べられます。');
        if(to<from) warnings.push('終了秒を開始秒以上にしてください。');
        const groups=new Map();
        for(const k of keys){
            if(scatter&&(!x||k===x)) continue;
            const id=overlay&&multiple&&def(k).unit?def(k).unit:k;
            if(!groups.has(id)) groups.set(id,[]);
            groups.get(id).push(k);
            if(!styles.has(k)) styles.set(k,{color:colors[styles.size%colors.length],dash:false});
        }
        const sig=JSON.stringify([...groups.values()]);
        if(sig!==signature){
            $('charts').replaceChildren();cards.clear();signature=sig;
            for(const [key] of groups.values()) card(key);
        }
        for(const group of groups.values()){
            const key=group[0],d=def(key),{get,canvas}=cards.get(key);
            get('strong').textContent=group.map(k=>label(k,info.defs)).join(' ・ ');
            get('details span').textContent=group.map(k=>def(k).hint).join('　');
            const lines=[],results=[];
            for(const k of group){
                const name=def(k).name+reference(k,info);
                const points=series(rows,k,x,0,info);
                const item=latest?.[k];
                const value=latest?(item&&Date.now()-item.now<1000?referenced(item.value,k,info):null):points.at(-1)?.y;
                results.push(name+' '+stats(points));
                if(k===key) get('output').textContent=(latest?'現在 ':'末尾 ')+round(value)+' '+d.unit;
                lines.push({name,points,...styles.get(k)});
                if(step&&multiple) lines.push({name:name+' / '+step+' s',points:series(rows,k,x,step,info),color:'#c03b70',dash:true});
                if(compare&&multiple){
                    const other=series(compare.rows.filter(r=>r.t>=from&&r.t<=to),k,x,0,compare.info);
                    if(!other.length) warnings.push('比較先に '+name+' の対応データがありません。');
                    else lines.push({name:compare.info.name+'（'+compare.info.source+'） '+def(k).name+reference(k,compare.info),points:other,dash:true,color:'#a55510'});
                }
            }
            get('.stats').textContent=results.join(' ｜ ');
            const num=id=>Number.isFinite($(id).valueAsNumber)?$(id).valueAsNumber:undefined;
            draw(canvas,lines,{type,events,timeRange:Number($('timeWindow').value)>0?[from,to]:null,threshold:num('threshold'),min:num('low'),max:num('high'),
                source:info.source+' ・ '+info.name,xLabel:x?label(x,info.defs)+reference(x,info):'経過時間（秒）',unit:d.unit,range:d.range});
        }
        $('guide').textContent=warnings.join('　');
    };
}
