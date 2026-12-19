import {frequency} from './music.js';

// Five rows, most significant bit on the left. Save ordinary matrix values
// so projects using only the icon picker need no new extension.
export const patterns={
    ハート:[10,31,31,14,4],小さいハート:[0,10,14,4,0],チェック:[0,1,2,20,8],バツ:[17,10,4,10,17],笑顔:[0,10,0,17,14],
    にっこり:[0,10,0,14,0],悲しい:[0,10,0,14,17],怒り:[17,10,0,14,17],驚き:[10,0,14,10,14],眠い:[0,27,0,6,0],
    ウインク:[0,11,0,17,14],泣き顔:[10,0,1,14,17],メガネ:[0,31,27,0,14],おばけ:[14,21,31,31,21],ロボット:[4,31,21,31,10],
    上:[4,14,21,4,4],右:[4,2,31,2,4],下:[4,4,21,14,4],左:[4,8,31,8,4],矢印両方向:[0,10,31,10,0],
    丸:[14,17,17,17,14],四角:[31,17,17,17,31],三角:[4,10,10,17,31],ひし形:[4,10,17,10,4],星:[4,31,14,10,17],
    太陽:[21,14,27,14,21],月:[6,12,12,13,6],雨:[14,31,0,10,20],傘:[4,14,31,4,12],雪:[21,10,31,10,21],
    音符:[7,5,4,28,28],連符:[15,9,9,27,27],家:[4,14,31,21,21],木:[4,14,31,4,4],花:[4,14,4,21,14],
    ネコ:[17,31,21,31,14],ウサギ:[10,10,31,21,14],魚:[2,21,31,21,2],チョウ:[17,27,14,27,17],アヒル:[12,29,15,14,0],
    プラス:[0,4,14,4,0],マイナス:[0,0,14,0,0],電波:[0,1,5,21,21],全点灯:[31,31,31,31,31],消灯:[0,0,0,0,0]
};
const elem=(tag,parent,text)=>{
    const el=document.createElement(tag);
    if(text!==undefined) el.textContent=text;
    parent.append(el);
    return el;
};
function button(parent,label,click){
    const el=elem('button',parent,label);
    el.type='button';
    el.onclick=click;
    return el;
}
function panel(title,kind){
    const d=elem('dialog',document.body);
    d.className='board-picker '+kind;
    d.setAttribute('aria-label',title);
    const bar=elem('div',d);
    bar.className='picker-bar';
    elem('h2',bar,title);
    button(bar,'閉じる',()=>d.close());
    d.addEventListener('close',()=>d.remove(),{once:true});
    return d;
}
function icons(field,draw){
    const d=panel('アイコンを選ぶ','icon-picker');
    const grid=elem('div',d);
    grid.className='icon-grid';
    for(const [name,rows] of Object.entries(patterns)){
        const bits=rows.map(n=>n.toString(2).padStart(5,'0')).join('');
        const tile=button(grid,'',()=>{field.setValue(bits);d.close();});
        tile.setAttribute('aria-label',name);
        tile.setAttribute('aria-pressed',String(field.getValue()===bits));
        const face=elem('span',tile);
        for(const bit of bits) elem('i',face).className=bit==='1'?'lit':'';
        elem('small',tile,name);
    }
    button(d,'自分で描く・手直しする',()=>{d.close();draw();}).className='picker-primary';
    d.showModal();
}
const scale=['C5','B4','A4','G4','F4','E4','D4','C4','-'];
const labels=['高いド','シ','ラ','ソ','ファ','ミ','レ','ド','休符'];
const tunes={
    ドレミ:'C4 D4 E4 G4 C5 G4 E4 -',
    チャイム:'E4 C4 D4 G4 - G4 D4 E4',
    レベルアップ:'C4 E4 G4 C5 - G4 C5 -',
    クリア:'- - - - - - - -'
};
function melody(field,parent){
    const d=panel('メロディを作る','melody-picker');
    const bpm=Math.min(300,Math.max(30,Number(parent.getInputTargetBlock('BPM')?.getFieldValue('NUM'))||120));
    elem('p',d,'左から順に、1マス ＝ ½ 拍。同じ音をもう一度押すと休符になります。');
    const samples=elem('div',d);
    samples.className='picker-bar';
    const grid=elem('div',d);
    grid.className='song-grid';
    const score=elem('input',d);
    score.setAttribute('aria-label','音名を空白で区切る');
    score.value=field.getValue();
    const tokens=()=>score.value.trim().toUpperCase().split(/[ ,]+/);
    const bar=elem('div',d);
    bar.className='picker-bar';
    let audio;
    function stop(){
        if(audio) {audio.close().catch(()=>{});audio=null;}
        for(const el of grid.querySelectorAll('.playing')) el.classList.remove('playing');
    }
    const preview=button(bar,'▶ 試聴  '+bpm+' BPM',()=>{
        stop();
        const context=audio=new AudioContext();
        const interval=30/bpm;
        const start=context.currentTime;
        tokens().forEach((name,i)=>{
            if(i<8) setTimeout(()=>{
                if(context!==audio) return;
                for(const el of grid.querySelectorAll('button')) el.classList.toggle('playing',Number(el.dataset.step)===i);
            },1000*interval*i);
            if(name==='-') return;
            const osc=context.createOscillator(),gain=context.createGain(),t=start+i*interval;
            osc.frequency.value=frequency(name);
            gain.gain.setValueAtTime(0,t);
            gain.gain.linearRampToValueAtTime(0.12,t+0.01);
            gain.gain.linearRampToValueAtTime(0,t+interval*0.96);
            osc.connect(gain).connect(context.destination);
            osc.start(t);osc.stop(t+interval);
        });
        setTimeout(()=>{if(context===audio) stop();},1000*interval*tokens().length);
    });
    button(bar,'停止',stop);
    const apply=button(bar,'決定',()=>{field.setValue(tokens().join(' '));d.close();});
    apply.className='picker-primary';
    const info=elem('small',d);
    function render(){
        const items=tokens();
        const valid=items.length<=64 && items.every(n=>n==='-' || frequency(n));
        apply.disabled=preview.disabled=!valid;
        info.textContent=valid?'音名 C3〜C6・休符 - を空白で入力できます。盤面は先頭8音です。':'音名を確認してください（例 C4 D4 F#4 - ／ 最大64音）。';
        for(const b of grid.querySelectorAll('button')){
            b.setAttribute('aria-pressed',String((items[b.dataset.step]||'-')===b.dataset.note));
        }
    }
    for(const [name,pattern] of Object.entries(tunes)){
        button(samples,name,()=>{stop();score.value=pattern;render();});
    }
    elem('span',grid);
    for(let col=1;col<=8;col++) elem('span',grid,col);
    scale.forEach((note,index)=>{
        elem('span',grid,labels[index]);
        for(let col=0;col<8;col++){
            const b=button(grid,'',()=>{
                stop();
                const items=tokens();
                while(items.length<8) items.push('-');
                items[col]=items[col]===note?'-':note;
                score.value=items.join(' ');
                render();
            });
            b.dataset.note=note;b.dataset.step=col;
            b.setAttribute('aria-label',(col+1)+'列目 '+labels[index]);
            b.style.setProperty('--hue',String(265-index*33));
        }
    });
    score.oninput=()=>{stop();render();};
    d.onclose=stop;
    render();
    d.showModal();
}
export function installPickers(sb){
    const matrix=sb.FieldMatrix.prototype;
    const edit=matrix.showEditor_;
    matrix.showEditor_=function(...args){
        if(this.sourceBlock_?.getParent()?.type!=='microbitMore_displayMatrix') return edit.apply(this,args);
        icons(this,()=>edit.apply(this,args));
    };
    const text=sb.FieldTextInput.prototype;
    const original=text.showEditor_;
    text.showEditor_=function(...args){
        const parent=this.sourceBlock_?.getParent();
        if(parent?.type==='b2smusic_melody' && parent.getInputTargetBlock('SONG')===this.sourceBlock_) {
            return melody(this,parent);
        }
        return original.apply(this,args);
    };
}
