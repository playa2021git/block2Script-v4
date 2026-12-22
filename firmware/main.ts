// B2SV3 1.0.3 — MakeCode micro:bit V2. No user programs stored on the board.
// USB packet layout and Microbit More command IDs are documented in PROTOCOL.md.
let live = false
let lastHeartbeat = 0
let lastState = -100
let lastScale = -500
let previousButtons = 0
let pending: number[] = []
let lastByte = 0
let packets: Buffer[] = []
let pinList = [0,1,2,8,12,13,14,15,16]
let outputs: number[] = []
let touch = [false,false,false]
let pulseMode: number[] = []
let mic = false
let heading = false
let degrees = 0
let scaleOK = false
let grams = 0
let tareUntil = 0
let matrix = pins.createBuffer(25)
let upperAt = -1
let displayText = ""
let speed = 120
let group = 1
let power = 6
let audioActive = false

function checksum(b: Buffer) {
    let sum = 0
    for (let i=0; i<b.length-1; i++) sum += b[i]
    return sum % 255
}

function frame(op: number, ch: number, size: number): Buffer {
    let b = pins.createBuffer(size + 6)
    b[0]=255
    b[1]=op
    b[2]=1
    b[3]=ch
    b[4]=size
    return b
}

function send(b: Buffer) {
    b[b.length-1]=checksum(b)
    serial.writeBuffer(b)
}

function queue(b: Buffer) {
    if (live && packets.length < 20) packets.push(b)
}

// Report commands handled by this board. This is not an electrical measurement.
function reportOutput(id: number, detail: number, value: number) {
    let b=frame(33,51,4)
    b[5]=id
    b[6]=detail
    b.setNumber(NumberFormat.UInt16LE,7,value)
    queue(b)
}

function stopAudio() {
    if (audioActive) {
        music.stopAllSounds()
        pins.analogPitch(0,0)
        audioActive = false
    }
}

function stopOutputs() {
    stopAudio()
    for (let p of pinList) {
        if (outputs[p]) {
            pins.digitalWritePin(100+p,0)
            // Hold low until a subsequent explicit input/output configuration.
            outputs[p] = 1
        }
    }
    upperAt = -1
    displayText = ""
    led.stopAnimation()
    basic.clearScreen()
    packets = []
}

function valid() {
    return live && input.runningTime()-lastHeartbeat < 1400
}

// Separate fiber: a missing PC, a blocked serial reader, or a crashed tab must
// stop motors even when the board still has battery power.
function watchdog() {
    if (live && !valid()) {
        live=false
        stopOutputs()
        led.plot(0,0)
    }
}

function scaleRead() {
    // Unit Mini Scales, 0x26. Probe the register pointer before reading.
    let addr = pins.createBuffer(1)
    addr[0]=16
    scaleOK=false
    if (pins.i2cWriteBuffer(38,addr,true)==0) {
        let data = pins.i2cReadBuffer(38,4,false)
        if (data && data.length==4) {
            let n=data.getNumber(NumberFormat.Float32LE,0)
            if (Math.abs(n)<1000000) {
                grams=Math.round(n)
                scaleOK=true
            }
        }
    }
    let b=frame(33,50,5)
    b[5]=scaleOK ? 1 : 0
    b.setNumber(NumberFormat.Int32LE,6,scaleOK ? grams : 0)
    queue(b)
}

function tare() {
    if (!scaleOK || input.runningTime()<tareUntil) return
    let data=pins.createBuffer(2)
    data[0]=80
    data[1]=1
    if (pins.i2cWriteBuffer(38,data,false)!=0) scaleOK=false
    tareUntil=input.runningTime()+300
    lastScale=0
}

let radioTx = 0
let radioRx = 0
let radioStrength = 0
let lastRadioStatus = -500

function resetCounters() {
    radioTx=0
    radioRx=0
    radioStrength=0
    lastRadioStatus=-500
}

function reportRadio() {
    let b=frame(33,52,7)
    b[5]=group
    b[6]=power
    b.setNumber(NumberFormat.UInt16LE,7,radioTx)
    b.setNumber(NumberFormat.UInt16LE,9,radioRx)
    b[11]=radioStrength
    send(b)
    lastRadioStatus=input.runningTime()
}

// MakeCode uses bytes 0..28. CODAL adds a 3-byte datagram header to
// a MAXLEN of 32. sendRawPacket removes the final 4 RSSI placeholder bytes.
function transmit(id: number, b: Buffer, len: number) {
    let n=id==163 ? 0 : b.getNumber(NumberFormat.Float64LE,6)
    let type=id==163 ? 2 : (id==164 ? 1 : 0)
    if (n!=(n|0)) type+=4
    let packet=radio.RadioPacket.mkPacket(type)
    packet.time=input.runningTime()
    packet.serial=0
    if (id!=163) packet.numberPayload=n
    if (id==163) packet.stringPayload=b.slice(6,len-1).toString()
    if (id==164) packet.stringPayload=b.slice(14,len-9).toString()
    radio.sendRawPacket(packet.data.slice(0,33))
    radioTx=(radioTx+1)&65535
    lastRadioStatus=-500
}

// Drain the CODAL datagram queue independently of event delivery.
function pollRadio() {
    for (let i=0;i<4;i++) {
        let raw=radio.readRawPacket()
        if (!raw) return
        if (!valid() || raw.length<33) continue
        let packet=radio.RadioPacket.getPacket(raw)
        let type=packet.packetType
        if (type==0 || type==4) receive(0,packet.numberPayload,"",packet.signal)
        else if (type==2) receive(1,0,packet.stringPayload,packet.signal)
        else if (type==1 || type==5) receive(2,packet.numberPayload,packet.stringPayload,packet.signal)
    }
}

function receive(kind: number, n: number, text: string, rssi: number) {
    radioRx=(radioRx+1)&65535
    radioStrength=rssi
    lastRadioStatus=-500
    let data=control.createBufferFromUTF8(text)
    if (data.length > (kind==2 ? 8 : 19)) return
    let b=frame(33,49,10+data.length)
    b[5]=kind
    b[6]=rssi
    b.setNumber(NumberFormat.Float64LE,7,n)
    b.write(15,data)
    queue(b)
}

function action(id: number, event: number) {
    let b=frame(33,17,20)
    b[5]=1
    b[6]=id
    b[8]=event
    b.setNumber(NumberFormat.UInt32LE,9,input.runningTime()+1)
    b[24]=18
    queue(b)
}

function watchGesture(id: number) {
    input.onGesture(id,function () {
        let b=frame(33,17,20)
        b[5]=2
        b[6]=id
        b.setNumber(NumberFormat.UInt32LE,7,input.runningTime()+1)
        b[24]=18
        queue(b)
    })
}

function watchPin(p: number, event: number) {
    control.onEvent(100+p,event,function () {
        if (!live || pulseMode[p] != (event<4 ? 1 : 2)) return
        let b=frame(33,16,20)
        b[5]=p
        b[6]=event
        b.setNumber(NumberFormat.UInt32LE,7,event<4 ? input.runningTime() : pins.pulseDuration())
        b[24]=17
        queue(b)
    })
}

function buttons() {
    let result=(input.buttonIsPressed(Button.A)?8:0)+(input.buttonIsPressed(Button.B)?16:0)
    if (input.logoIsPressed()) result+=32
    for(let p=0;p<3;p++) {
        if (touch[p] && !outputs[p] && input.pinIsPressed(100+p)) result |= 1<<p
    }
    return result
}

let pressedAt = [0,0,0,0,0,0]
let keyIds = [100,101,102,1,2,121]
function reportButtons() {
    let now=buttons()
    for (let i=0;i<6;i++) {
        let mask=1<<i
        if ((now & mask)!=(previousButtons & mask)) {
            let down=(now & mask)!=0
            action(keyIds[i],down ? 1 : 2)
            if (down) pressedAt[i]=input.runningTime()
            else action(keyIds[i],input.runningTime()-pressedAt[i]>1000 ? 4 : 3)
        }
    }
    previousButtons=now
}

function sendState() {
    let b=frame(1,1,7)
    let bits=0
    for(let p of pinList) {
        if (!outputs[p] && !touch[p] && !pulseMode[p] && pins.digitalReadPin(100+p)) bits |= 1<<p
        if (outputs[p]==2) bits |= 1<<p
    }
    b.setNumber(NumberFormat.UInt32LE,5,bits)
    b[8]=previousButtons
    b[9]=input.lightLevel()
    b[10]=input.temperature()+128
    b[11]=mic ? input.soundLevel() : 0
    send(b)
}

function sendMotion() {
    let b=frame(1,2,18)
    b.setNumber(NumberFormat.Int16LE,5,Math.round(input.rotation(Rotation.Pitch)*Math.PI*1000/180))
    b.setNumber(NumberFormat.Int16LE,7,Math.round(input.rotation(Rotation.Roll)*Math.PI*1000/180))
    for(let i=0;i<3;i++) {
        b.setNumber(NumberFormat.Int16LE,9+2*i,Math.round(input.acceleration(i)*1.024))
        b.setNumber(NumberFormat.Int16LE,17+2*i,Math.round(input.magneticForce(i)))
    }
    b.setNumber(NumberFormat.UInt16LE,15,heading ? degrees : 0)
    send(b)
}

function setMode(p: number, mode: number) {
    if (p<3) touch[p]=mode==3
    pulseMode[p]=mode
    pins.setEvents(100+p,mode==1 ? PinEventType.Edge : mode==2 ? PinEventType.Pulse : mode==3 ? PinEventType.Touch : PinEventType.None)
}

function pinCommand(id: number,p: number,v: number,b: Buffer) {
    if (pinList.indexOf(p)<0) return
    if (id==37) {
        if (v<=3 && (v!=3 || p<3)) {
            if (v) outputs[p]=0
            setMode(p,v)
        }
        return
    }
    if (pulseMode[p]) setMode(p,0)
    if (id==36) {
        outputs[p]=0
        pins.digitalReadPin(100+p)
        pins.setPull(100+p,v==1?PinPullMode.PullDown:v==2?PinPullMode.PullUp:PinPullMode.PullNone)
        return
    }
    if (id==33) {
        outputs[p]=v ? 2 : 1
        pins.digitalWritePin(100+p,v ? 1 : 0)
        reportOutput(id,p,v ? 100 : 0)
    } else if (id==34 && b[4]==4) {
        let level=Math.min(1023,b.getNumber(NumberFormat.UInt16LE,7))
        outputs[p]=level ? 2 : 1
        // Microbit More encodes 100% as 1024. Hold the endpoints at a
        // constant logic level and allocate a PWM channel only for dimming.
        if (level==0 || level==1023) pins.digitalWritePin(100+p,level ? 1 : 0)
        else pins.analogWritePin(100+p,level)
        reportOutput(id,p,Math.round(level*100/1024))
    } else if (id==35 && b[4]==8) {
        outputs[p]=1
        let angle=Math.min(180,b.getNumber(NumberFormat.UInt16LE,7))
        let range=b.getNumber(NumberFormat.UInt16LE,9)
        let center=b.getNumber(NumberFormat.UInt16LE,11)
        if (!range) range=2000
        if (!center) center=1500
        pins.servoSetPulse(100+p,Math.max(500,Math.min(2500,Math.round(center+range*(angle-90)/180))))
    }
}

// Explicit label service for legacy projects. The host can store and read
// typed data; "weight" and "tare" address the attached instrument.
function labeled(b: Buffer) {
    if (b[4]<9 || b[4]>20) return
    let label=""
    for(let j=6;j<14 && b[j];j++) label+=String.fromCharCode(b[j])
    if (label=="tare" || (label=="cmd" && b.slice(14,b[4]-9).toString()=="tare")) {
        tare()
        return
    }
    let msg=frame(33,48,20)
    msg.write(5,b.slice(6,b[4]-1))
    msg[24]=b[5]==129 ? 19 : 20
    if (label=="weight") {
        if (!scaleOK) return
        msg[24]=19
        msg.setNumber(NumberFormat.Float32LE,13,grams)
    }
    queue(msg)
}

function displayCommand(id: number,b: Buffer) {
    let len=b[4]
    if (id==66) {
        upperAt=-1
        if (len==16) {
            matrix.write(0,b.slice(6,15))
            upperAt=input.runningTime()
        }
        return
    }
    if (id==67) {
        let ready=upperAt>=0 && input.runningTime()-upperAt<=500 && len==11
        upperAt=-1
        if (!ready) return
        matrix.write(15,b.slice(6,10))
    }
    // In CODAL, stopAnimation() clears ALL rows, even when not scrolling.
    // Only interrupt the previous image when the replacement is complete.
    upperAt=-1
    displayText=""
    led.stopAnimation()
    if (id==67) {
        let lit=0
        for(let i=0;i<25;i++) {
            let x=i%5
            let y=Math.floor(i/5)
            led.plotBrightness(x,y,matrix[i])
            if (led.pointBrightness(x,y)>0) lit++
        }
        reportOutput(id,0,lit)
    } else if (id==65 && len>=2) {
        speed=Math.max(10,b[6]*10)
        for(let i=7;i<5+len && b[i];i++) displayText+=String.fromCharCode(b[i])
        reportOutput(id,0,displayText.length)
    } else if (id==64) {
        basic.clearScreen()
        reportOutput(id,0,0)
    }
}

function command(b: Buffer) {
    if (!valid()) return
    let id=b[5]
    let p=b[6]
    let v=b[7]
    let len=b[4]
    if (id==240) lastHeartbeat=input.runningTime()
    else if (id==241) stopOutputs()
    else if (id==242) heading=true
    else if (id==1) mic=p!=0
    else if (id==2 && p<3) {
        if (v) outputs[p]=0
        setMode(p,v ? 3 : 0)
    }
    else if (id>=33 && id<=37 && len>=3) pinCommand(id,p,v,b)
    else if (id>=64 && id<=67) displayCommand(id,b)
    else if (id==96) {
        stopAudio()
        reportOutput(id,0,0)
    } else if (id==97 && len==6) {
        let period=b.getNumber(NumberFormat.UInt32LE,6)
        let hz=period ? Math.min(20000,Math.round(1000000/period)) : 0
        if (!hz || !b[10]) stopAudio()
        else {
            audioActive=true
            music.setBuiltInSpeakerEnabled(true)
            music.setVolume(b[10])
            music.ringTone(hz)
        }
        reportOutput(id,b[10],audioActive ? hz : 0)
    } else if (id==129 || id==130) labeled(b)
    else if (id==160 && len==2) {
        if (group!=p) resetCounters()
        group=p
        radio.setGroup(group)
    } else if (id==161 && len==2 && p<=7) {
        power=p
        radio.setTransmitPower(power)
    } else if ((id==162 && len==9) || (id==163 && len<=20) || (id==164 && len>=9 && len<=17)) {
        transmit(id,b,len)
    }
    else if (id==176) tare()
    else if (id>=224 && id<=226) {
        let pin=id-224
        if (outputs[pin]) outputs[pin]=0
        if (pulseMode[pin]) setMode(pin,0)
        let analog=frame(1,32+pin,2)
        analog.setNumber(NumberFormat.UInt16LE,5,pins.analogReadPin(100+pin))
        send(analog)
    }
}

function beginSession() {
    live=false
    stopOutputs()
    resetCounters()
    group=1
    power=6
    radio.setGroup(group)
    radio.setTransmitPower(power)
    mic=false
    heading=false
    degrees=0
    for(let p of pinList) if(pulseMode[p]) setMode(p,0)
    previousButtons=buttons()
    let hello=frame(1,0,11)
    hello.write(5,pins.createBufferFromArray([2,2,1,66,50,83,3,1,1,0,3]))
    send(hello)
    lastHeartbeat=input.runningTime()
    live=true
}

function acceptByte(v: number) {
    if (!pending.length && v!=255) return
    pending.push(v)
    if (pending.length==4) {
        if (pending[2]!=1 || pending[3]!=0) pending=[]
        else if (pending[1]==1) {
            pending=[]
            beginSession()
        } else if (pending[1]!=16) pending=[]
    }
    if (pending.length<5) return
    // An 18-character text command includes delay and a trailing NUL.
    if (pending[4]<1 || pending[4]>21 || (pending[4]==21 && pending.length>=6 && pending[5]!=65)) {
        pending=[]
        return
    }
    if (pending.length==pending[4]+6) {
        let b=pins.createBufferFromArray(pending)
        pending=[]
        if (b[b.length-1]==checksum(b)) command(b)
    }
}

// Reserve the edge connector for the student's circuits. Audio uses the V2 speaker.
music.setBuiltInSpeakerEnabled(true)
pins.setAudioPinEnabled(false)
serial.redirectToUSB()
serial.setRxBufferSize(192)
radio.setGroup(group)
radio.setTransmitPower(power)
for(let g=1;g<=11;g++) watchGesture(g)
for(let p=0;p<=16;p++) {
    outputs.push(0)
    pulseMode.push(0)
}
for(let p of pinList) {
    for(let e=2;e<=5;e++) watchPin(p,e)
}
led.plot(2,2)
basic.forever(function () {
    watchdog()
})
// Compass calibration can take seconds. Keep USB and the watchdog responsive.
basic.forever(function () {
    if(valid() && heading) degrees=input.compassHeading()
})
basic.forever(function () {
    if(valid() && displayText.length) {
        let text=displayText
        displayText=""
        // Multi-character strings select the native scroller. This fiber may block.
        basic.showString(text,speed)
    }
})
basic.forever(function () {
    if(valid() && input.runningTime()-lastScale>=250 && input.runningTime()>=tareUntil) {
        lastScale=input.runningTime()
        scaleRead()
    }
})
basic.forever(function () {
    pollRadio()
    let chunk=serial.readBuffer(0)
    if (chunk.length) {
        if (input.runningTime()-lastByte>300) pending=[]
        lastByte=input.runningTime()
        for(let i=0;i<chunk.length;i++) acceptByte(chunk[i])
    }
    if (valid()) {
        reportButtons()
        if (input.runningTime()-lastRadioStatus>=500) reportRadio()
        for(let i=0;i<5 && packets.length;i++) send(packets.shift())
        if (input.runningTime()-lastState>=80) {
            lastState=input.runningTime()
            sendState()
            sendMotion()
        }
    }
})
