// Scratch VM extension. The audio driver is per board, including the second VM.
const number=defaultValue=>({type:'number',defaultValue});
const menu=(menu,defaultValue)=>({type:'string',menu,defaultValue});
const command=(opcode,text,args={})=>({opcode,text,arguments:args,blockType:'command'});
const reporter=(opcode,text,args={})=>({...command(opcode,text,args),blockType:'reporter',disableMonitor:true});
const beats=menu('beats','1');
const note=menu('notes','C4');
const mode=menu('mode','wait');
const names=['ド','ド♯','レ','レ♯','ミ','ファ','ファ♯','ソ','ソ♯','ラ','ラ♯','シ'];
const notes=Array.from({length:37},(_,i)=>{
    const value=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'][i%12]+(3+Math.floor(i/12));
    return {value,text:(i===12?'真ん中のド':names[i%12])+' ('+value+')'};
});
class Music {
    constructor(runtime){this.runtime=runtime;}
    get driver(){return this.runtime.b2s.music;}
    getInfo(){
        return {id:'b2smusic',name:'基板音楽',color1:'#D74432',color2:'#BD3026',color3:'#9D241C',
            menus:{
                notes:{items:notes},
                beats:{items:['1/8','1/4','1/2','3/4','1','1.5','2','3','4','8']},
                mode:{items:[{text:'終わるまで',value:'wait'},{text:'バックグラウンド',value:'background'}]}
            },
            blocks:[
                command('playNote','[NOTE] を [BEATS] 拍鳴らす [MODE]',{NOTE:note,BEATS:beats,MODE:mode}),
                command('rest','[BEATS] 拍休む',{BEATS:beats}),
                command('melody','メロディ [SONG] をテンポ [BPM] で鳴らす [MODE]',{
                    SONG:{type:'string',defaultValue:'C4 D4 E4 G4 C5 G4 E4 -'},BPM:number(120),MODE:mode}),
                '---',
                command('setTempo','テンポを [BPM] BPM にする',{BPM:number(120)}),
                command('changeTempo','テンポを [DELTA] ずつ変える',{DELTA:number(10)}),
                reporter('tempo','テンポ (BPM)'),
                '---',
                command('playHz','[HZ] Hz を [BEATS] 拍鳴らす [MODE]',{HZ:number(440),BEATS:beats,MODE:mode}),
                command('startTone','[HZ] Hz の音を鳴らし続ける',{HZ:number(440)}),
                reporter('frequency','[NOTE] の周波数 (Hz)',{NOTE:note}),
                '---',
                command('setVolume','基板の音量を [LEVEL] % にする',{LEVEL:number(60)}),
                reporter('volume','基板の音量 (%)'),
                command('stop','基板の音を止める')
            ]};
    }
    playNote(a,u){return this.driver.play([this.frequency(a)],a,u);}
    playHz(a,u){return this.driver.play([Number(a.HZ)],a,u);}
    startTone(a,u){return this.driver.play([Number(a.HZ)],a,u,true);}
    rest(a,u){return this.driver.play([0],a,u);}
    melody(a,u){return this.driver.melody(a,u);}
    stop(a,u){return this.driver.play([0],a,u,true);}
    setTempo(a){this.driver.setTempo(a.BPM);}
    changeTempo(a){this.driver.setTempo(this.tempo()+(Number(a.DELTA)||0));}
    tempo(){return this.driver.tempo;}
    frequency(a){return this.driver.frequency(a.NOTE);}
    setVolume(a,u){return this.driver.setVolume(a.LEVEL,u);}
    volume(){return this.driver.volume;}
}
module.exports=Music;
