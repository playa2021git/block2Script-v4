// Inject MakeCode peripherals only; run the actual firmware TypeScript on each board.
export function boardModel(source) {
    class Bytes extends Uint8Array {
        slice(start=0,length=this.length-start){return super.slice(start,start+length);}
        write(i,bytes) {this.set(bytes,i);}
        getNumber(fmt,i){return new DataView(this.buffer,this.byteOffset)['get'+fmt](i,true);}
        setNumber(fmt,i,n){new DataView(this.buffer,this.byteOffset)['set'+fmt](i,n,true);}
        toString(){return new TextDecoder().decode(this);}
    }
    const fmt={};
    for(const name of ['UInt16','UInt32','Int16','Int32','Float32','Float64']) fmt[name+'LE']=name.replace('UInt','Uint');
    const fibers=[],incoming=[],down={},pixel=Array(25).fill(0),levels={},modes={},events={};
    const hw={pixel,levels,modes,down,opened:0,chosen:0,group:0,tone:0,load:314.6,zero:0,scale:false,frames:[],events};
    let controller,port,paused=false,inUse=false;
    const serial={
        redirectToUSB(){},setRxBufferSize(){},
        readBuffer:()=>new Bytes(incoming.splice(0,12)),
        writeBuffer(b){
            if(!controller || paused) return;
            const buf=b.slice();
            if(hw.old && buf[3]===0){buf[15]=2;buf[buf.length-1]--;}
            // Split every frame to exercise the actual Web Serial decoder.
            controller.enqueue(buf.slice(0,3));
            controller.enqueue(buf.slice(3));
        }
    };
    // The MakeCode packet codec runs inside source. Only model the native
    // datagram boundary here, including CODAL's header and local RSSI slot.
    const inbox=[];
    hw.arrive=bytes=>{
        const packet=new Bytes(36);
        packet.write(0,bytes);
        packet.setNumber('Int32',32,-57);
        inbox.push(packet);
    };
    const utf8=s=>new TextEncoder().encode(s);
    hw.number=n=>{
        const b=new Bytes(13);
        b.setNumber('Int32',9,n);
        hw.arrive(b);
    };
    hw.string=s=>hw.arrive([2,...Array(8).fill(0),utf8(s).length,...utf8(s)]);
    hw.value=(key,n)=>{
        const b=new Bytes([5,...Array(16).fill(0),utf8(key).length,...utf8(key)]);
        b.setNumber('Float64',9,n);
        hw.arrive(b);
    };
    const radio={
        setGroup(n){hw.group=n},setTransmitPower(n){hw.power=n},
        readRawPacket:()=>inbox.shift(),
        sendRawPacket(buf){
            const bytes=buf.slice(0,buf.length-4);
            if(bytes.length+3>32) throw Error('Radio datagram exceeds MAXLEN');
            hw.sent=Array.from(bytes);
            hw.transmit?.(hw.sent);
        }
    };
    const input={runningTime:()=>Math.floor(performance.now()),buttonIsPressed:key=>down[key],lightLevel:()=>51,
        pinIsPressed:key=>!!down[key],temperature:()=>22,logoIsPressed:()=>!!down[121],rotation:()=>0,acceleration:()=>0,
        onGesture(id,fn){events['g'+id]=fn},soundLevel:()=>31,magneticForce:()=>0,compassHeading:()=>93};
    const pins={
        createBuffer:n=>new Bytes(n),createBufferFromArray:arr=>new Bytes(arr),
        digitalReadPin(p){modes[p]='input';return 0},analogReadPin(p){modes[p]='input';return 512},
        digitalWritePin(p,v){modes[p]='digital';levels[p]=v},
        analogWritePin(p,v){modes[p]='pwm';levels[p]=v},servoSetPulse(p,v){modes[p]='servo';levels[p]=v},
        setAudioPinEnabled(on){hw.audioPin=on},setPull(){},setEvents(){},analogPitch(){},pulseDuration:()=>150,
        i2cWriteBuffer(addr,b,repeat) {
            if(!hw.scale || addr!==38) return -1;
            if(b[0]===80 && b[1]===1 && !repeat) hw.zero=hw.load;
            else if(b[0]!==16 || !repeat) throw Error('wrong register');
            return 0;
        },
        i2cReadBuffer(){let b=new Bytes(4);b.setNumber('Float32',0,hw.load-hw.zero);return b;}
    };
    const api={serial,radio,input,pins,NumberFormat:fmt,Rotation:{Pitch:0,Roll:1},Button:{A:1,B:2},
        PinEventType:{},PinPullMode:{},RadioPacketProperty:{SignalStrength:2},
        music:{setBuiltInSpeakerEnabled(on){hw.speaker=on},ringTone(n){hw.tone=n},setVolume(n){hw.volume=n},stopAllSounds(){hw.tone=0}},
        // CODAL AnimatedDisplay::stopAnimation clears the entire display image.
        led:{stopAnimation(){pixel.fill(0)},plot(x,y){pixel[y*5+x]=255},
            plotBrightness(x,y,n){pixel[y*5+x]=n},pointBrightness(x,y){return pixel[y*5+x]}},
        basic:{forever(fn){fibers.push(fn)},clearScreen(){pixel.fill(0)},showString(s,speed){hw.letter=s;hw.speed=speed}},
        control:{createBuffer:n=>new Bytes(n),createBufferFromUTF8:s=>new TextEncoder().encode(s),onEvent(p,e,fn){events[p+'-'+e]=fn}}};
    new Function(...Object.keys(api),source)(...Object.values(api));
    setInterval(()=>fibers.forEach(f=>f()),15);
    hw.drop=()=>{paused=true;};
    hw.port=port={
        getInfo:()=>({usbVendorId:0x0d28,usbProductId:0x0204}),
        async open(o) {
            if(o.baudRate!==115200) throw Error('bad baud');
            if(inUse) throw new DOMException('Port is already open','InvalidStateError');
            inUse=true;
            hw.opened++;
            paused=false;
            port.readable=new ReadableStream({start(c){controller=c},cancel(){controller=null}});
            port.writable=new WritableStream({write(bytes){
                hw.frames.push([...bytes]);
                if(!paused) incoming.push(...bytes);
            }});
        },
        async close(){
            if(hw.closeDelay) await new Promise(resolve=>setTimeout(resolve,hw.closeDelay));
            controller=null;
            inUse=false;
        }
    };
    return hw;
}
