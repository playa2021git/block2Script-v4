// Each VM has one monophonic speaker. Capture the initiating thread, never
// Scratch's shared BlockUtility object, across asynchronous note boundaries.
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,Number(n)||0));
const bpm=n=>clamp(n,30,300);
export function frequency(note) {
    const m=/^([A-G])(#?)([3-6])$/.exec(String(note).toUpperCase());
    if(!m || (m[3]==="6" && m[0]!=="C6")) return 0;
    const semitones={C:0,D:2,E:4,F:5,G:7,A:9,B:11}[m[1]]+(m[2]?1:0)+12*(Number(m[3])-4);
    return Math.round(440*2**((semitones-9)/12));
}
export function music(runtime,device) {
    const tone=device.playTone.bind(device), quiet=device.stopTone.bind(device);
    let generation=0,wake,current=0;
    function cancel(){
        generation++;
        current=0;
        if(wake) wake();
    }
    // Also let the original Microbit More blocks interrupt an accompaniment.
    device.playTone=(...args)=>{cancel();return tone(...args);};
    device.stopTone=(...args)=>{cancel();return quiet(...args);};
    const pause=ms=>new Promise(resolve=>{
        const timer=setTimeout(()=>done(),ms);
        const done=()=>{clearTimeout(timer);wake=null;resolve();};
        wake=done;
    });
    const player={
        tempo:120,volume:60,frequency,
        setTempo(n){player.tempo=bpm(n);},
        setVolume(n,util){
            player.volume=Math.round(clamp(n,0,100));
            if(current) return player.volume ? tone(current,player.volume,util) : quiet(util);
        },
        melody(args,util){
            const notes=String(args.SONG).trim().split(/[ ,]+/).slice(0,64).map(frequency);
            return player.play(notes,{...args,BEATS:'1/2'},util);
        },
        play(notes,args,util,hold=false){
            cancel();
            const id=generation;
            const ctx={thread:util?.thread,yield(){}};
            const [beats,denominator=1]=String(args.BEATS||1).split('/').map(Number);
            const duration=60000*clamp(beats/denominator,0.125,8)/bpm(args.BPM??player.tempo);
            const issue=async hz=>{
                while(id===generation) {
                    const result=hz && player.volume ? tone(hz,player.volume,ctx) : quiet(ctx);
                    if(result) {current=hz;await result;return;}
                    // A busy USB batch yields. Retry only for this generation.
                    await pause(8);
                }
            };
            const perform=async()=>{
                for(const [i,n] of notes.entries()) {
                    if(id!==generation) return;
                    const hz=n>0?clamp(n,20,20000):0;
                    const start=performance.now();
                    await issue(hz);
                    if(hold || id!==generation) return;
                    // Give consecutive identical notes a separate attack.
                    if(hz && notes[i+1]===n && duration>=100){
                        const sustain=duration-30-(performance.now()-start);
                        if(sustain>0) await pause(sustain);
                        if(id!==generation) return;
                        await issue(0);
                        if(id!==generation) return;
                    }
                    const wait=duration-(performance.now()-start);
                    if(wait>0) await pause(wait);
                }
                if(id===generation && current) await issue(0);
            };
            const task=perform();
            if(args.MODE!=='background') return task;
        }
    };
    runtime.on('PROJECT_STOP_ALL',cancel);
    runtime.on('PROJECT_LOADED',()=>{cancel();player.tempo=120;player.volume=60;});
    runtime.on('RUNTIME_DISPOSED',cancel);
    return player;
}
