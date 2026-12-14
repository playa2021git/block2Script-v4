// Keep the upstream block parser, event timestamps and percentage conversion.
export function attachMore(vm, device, paint) {
    const original = {};
    for (const key of ['readLightLevel','readTemperature','isButtonPressed','displayPixels',
        'setPinServo','readDigitalLevel','sendCommandSet','sendCommand','scan','updateState']) original[key] = device[key].bind(device);
    const board = {mode:'idle', light:128, temperature:24, pressed:new Set()};
    board.sensors = {heading:0, sound:0, magnetic:0};
    let oscillator, gain;
    function silence() {
        oscillator?.stop();
        oscillator?.disconnect();
        gain?.disconnect();
        oscillator = gain = null;
        board.tone = '';
    }
    const makePort = part => ({part,angle:null,motion:false,level:0,value:part==='soil'?821:50});
    board.ports = [makePort('auto'),makePort('auto'),makePort('auto')];
    const groveParts = ['pump','vibrator'];
    const scale = {mass:0,offset:0};
    board.scale = scale;
    board.shield = false;
    let previousEchoPort;
    board.setShield = enabled => {
        board.shield = enabled;
        if (enabled) {
            board.ports[8] ??= makePort('none');
            return;
        }
        if (scale.enabled) board.mountScale(false);
        for (const [pin,port] of board.ports.entries()) {
            if (port && groveParts.includes(port.part)) board.selectPart(pin,'none');
        }
        board.ports.length = 3;
    };
    board.selectPart = (pin,part) => {
        if (part === 'echo') return;
        if (part === 'distance' && (pin !== 0 || !['none','auto'].includes(board.ports[1].part)
            || board.ports[1].angle !== null)) return;
        if (pin === 1 && board.ports[0].part === 'distance') return;
        if (pin === 0 && board.ports[0].part === 'distance') {
            board.ports[1] = previousEchoPort;
            delete device._pinEvents[1]?.[4];
            delete device.receivedData.distance;
        }
        if (groveParts.includes(part)) board.setShield(true);
        board.ports[pin] = makePort(part);
        if (part === 'distance') {
            previousEchoPort = board.ports[1];
            board.ports[1] = makePort('echo');
            board.measure();
        }
    };
    let stamp = 0;
    const publish = (label,content) => {
        device.receivedData[label] = {content,timestamp:++stamp};
    };
    board.measure = () => {
        const cm = board.ports[0].value;
        publish('distance',cm);
        device._pinEvents[1] ??= {};
        device._pinEvents[1][4] = {value:Math.round(cm*58),timestamp:++stamp};
    };
    board.mountScale = enabled => {
        if (enabled) board.setShield(true);
        scale.enabled = enabled;
        scale.mass = scale.offset = 0;
        if (enabled) publish('weight',0);
        else delete device.receivedData.weight;
    };
    board.weigh = (mass,tare=false) => {
        if (!scale.enabled) return;
        scale.mass = mass;
        if (tare) scale.offset = mass;
        publish('weight',mass-scale.offset);
    };
    let generation = 0;
    let armed = false;
    let transport;
    let lastState = 0;
    let sequence = 0;
    // Microbit More snapshots the event tables on a timer. Publish virtual
    // events during hat evaluation so that timer cannot consume them first.
    const pending = new Map();
    function publishOnRead(method, table) {
        const originalRead = device[method].bind(device);
        device[method] = (...args) => {
            if (virtual() && pending.size) {
                const key = args.join(':');
                const event = pending.get(key);
                if (event) {
                    pending.delete(key);
                    if (performance.now() <= event.until) {
                        table(args)[args.at(-1)] = event.id;
                    }
                }
            }
            return originalRead(...args);
        };
    }
    function queue(key) {
        pending.set(key,{id:++sequence,until:performance.now()+1000});
    }
    publishOnRead('getButtonEventTimestamp', ([name])=>device.buttonEvents[name]);
    publishOnRead('getGestureEventTimestamp', ()=>device.gestureEvents);
    const batches = new WeakMap();
    const commands = new WeakMap();
    const virtual = () => board.mode === 'virtual';
    const live = () => device.isConnected() && transport === device._ble;
    const fresh = () => live() && board.mode === 'sync' && performance.now()-lastState < 2500;

    function change(mode) {
        silence();
        generation++;
        armed = false;
        if (virtual() || mode === 'virtual') {
            // Scratch polls timestamps even after a transport change.
            for (const events of Object.values(device.buttonEvents || {})) {
                for (const key of Object.keys(events)) delete events[key];
            }
            device.gestureEvents = {};
        }
        board.mode = mode;
        board.setShield(false);
        board.ports.forEach((_,pin)=>board.selectPart(pin,'auto'));
        if (mode === 'virtual') {
            device.receivedData = {};
            device._pinEvents = {};
        }
        pending.clear();
        nextShake = 0;
        board.pressed.clear();
        board.pitch = board.roll = 0;
        orientation = 'FACE_UP';
        paint(Array(25).fill(0));
        vm.stopAll();
    }
    board.simulate = () => {
        change('virtual');
        if (device._ble) device.disconnect();
    };
    board.disconnect = () => {
        change('idle');
        device.disconnect();
    };
    board.poll = () => {
        if (board.mode === 'sync' && !fresh()) change('lost');
        if (fresh()) {
            board.light = device.readLightLevel();
            board.temperature = device.readTemperature();
        }
    };
    vm.runtime.on('PROJECT_START', () => { armed = fresh(); });
    vm.runtime.on('PROJECT_LOADED', () => { armed = false; generation++; });
    const disconnected = device.onDisconnect?.bind(device);
    device.onDisconnect = () => {
        disconnected?.();
        if (board.mode === 'sync') change('lost');
    };
    device.scan = () => {
        change('connecting');
        original.scan();
        transport = device._ble;
    };
    device.updateState = async () => {
        const before = device.buttonState;
        const version = generation;
        const result = await original.updateState();
        if (version === generation && live() && device.buttonState !== before) {
            lastState = performance.now();
            if (board.mode === 'connecting') change('sync');
        }
        return result;
    };
    const allowed = () => armed && fresh();
    device.sendCommandSet = (batch, util) => {
        if (!batches.has(batch)) batches.set(batch,generation);
        if (!allowed() || batches.get(batch) !== generation) return Promise.resolve();
        for (const command of batch) commands.set(command,generation);
        return original.sendCommandSet(batch,util);
    };
    device.sendCommand = command => allowed() && commands.get(command) === generation
        ? original.sendCommand(command) : Promise.resolve();
    function intercept(method, simulate) {
        const real = device[method].bind(device);
        device[method] = (...args) => virtual() ? simulate(...args) : real(...args);
    }
    const settle = () => new Promise(resolve=>setTimeout(resolve,30));
    let nextShake = 0;
    board.shake = ()=>{
        const now = performance.now();
        if (!virtual() || now < nextShake) return;
        nextShake = now + 500;
        queue('SHAKE');
    };
    let orientation = 'FACE_UP';
    board.pitch = board.roll = 0;
    board.tilt = (pitch, roll) => {
        if (!virtual()) return;
        board.pitch = pitch;
        board.roll = roll;
        const next = Math.max(Math.abs(pitch), Math.abs(roll)) < 35 ? 'FACE_UP' :
            Math.abs(roll) >= Math.abs(pitch) ? (roll > 0 ? 'TILT_RIGHT' : 'TILT_LEFT') :
                (pitch > 0 ? 'TILT_UP' : 'TILT_DOWN');
        if (next !== orientation) {
            queue(next);
            orientation = next;
        }
    };
    intercept('readCompassHeading', ()=>board.sensors.heading);
    intercept('configMic', async enabled=>enabled);
    intercept('readSoundLevel', ()=>board.sensors.sound * 255 / 100);
    intercept('readMagneticForce', ()=>board.sensors.magnetic);
    intercept('playTone', (frequency,volume)=>{
        const engine = vm.runtime.audioEngine;
        const context = engine?.audioContext;
        if (!context || context.state === 'closed' || !Number.isFinite(frequency) ||
            frequency <= 0 || frequency >= context.sampleRate/2 || !(volume > 0)) {
            silence();
            return settle();
        }
        if (context.state === 'suspended') context.resume().catch(()=>{});
        if (!oscillator) {
            oscillator = context.createOscillator();
            gain = context.createGain();
            gain.gain.value = 0;
            oscillator.connect(gain);
            gain.connect(engine.inputNode);
            oscillator.start();
        }
        oscillator.frequency.value = frequency;
        gain.gain.setTargetAtTime(volume * 0.0015,context.currentTime,0.005);
        board.tone = frequency+' Hz · '+volume+'%';
        return settle();
    });
    intercept('stopTone', ()=>{silence();return settle();});
    vm.runtime.on('PROJECT_STOP_ALL',silence);
    vm.runtime.on('PROJECT_LOADED',silence);
    vm.runtime.on('RUNTIME_DISPOSED',silence);
    intercept('isTouched', name => board.pressed.has(name));
    intercept('readPitch', () => board.pitch);
    intercept('readRoll', () => board.roll);
    intercept('readAcceleration', axis => {
        // Project gravity onto the board axes in milli-g.
        const p = board.pitch * Math.PI / 180;
        const r = board.roll * Math.PI / 180;
        return Math.round(1000 * ({
            x: Math.sin(r) * Math.cos(p), y: -Math.sin(p),
            z: -Math.cos(r) * Math.cos(p), absolute: 1
        })[axis]);
    });
    intercept('readAnalogIn', async pin => {
        const port = board.ports[pin];
        return port?.part === 'soil' ? port.value : 0;
    });
    intercept('setPinOutput',(pin,on)=>{
        const port = board.ports[pin];
        if (port?.part === 'distance' && on) board.measure();
        if (['pump','vibrator'].includes(port?.part)) port.level = on ? 100 : 0;
        return settle();
    });
    intercept('setPinPWM',(pin,value)=>{
        const port = board.ports[pin];
        if (port?.part === 'vibrator') port.level = Math.round(value*100/1024);
        return settle();
    });
    intercept('sendData',(label,data)=>{
        if (scale.enabled && (label === 'tare' || (label === 'cmd' && String(data).trim().toLowerCase() === 'tare'))) {
            board.weigh(scale.mass,true);
        }
        return settle();
    });
    vm.runtime.on('PROJECT_STOP_ALL',()=>{
        if (virtual()) board.ports.forEach(port=>{port.level = 0;});
    });
    device.setPinServo = (pin, angle, ...args) => {
        if (!virtual()) return original.setPinServo(pin, angle, ...args);
        const port = board.ports[pin];
        if (port && (port.part === 'auto' || port.part === 'servo')) {
            port.angle = angle;
        }
        return new Promise(resolve => setTimeout(resolve, 30));
    };
    device.readDigitalLevel = pin => {
        if (!virtual()) return original.readDigitalLevel(pin);
        const port = board.ports[pin];
        return Number(port?.part === 'pir' && port.motion);
    };
    device.displayPixels = (matrix, util) => {
        if (virtual()) {
            paint(matrix.flat());
            return new Promise(resolve => setTimeout(resolve, 30));
        }
        if (!allowed()) return Promise.resolve();
        const result = original.displayPixels(matrix,util);
        if (result) paint(matrix.flat());
        return result;
    };
    device.readLightLevel = () => virtual() ? board.light : original.readLightLevel();
    device.readTemperature = () => virtual() ? board.temperature : original.readTemperature();
    device.isButtonPressed = name => virtual() ? board.pressed.has(name) : original.isButtonPressed(name);
    board.press = (name, down) => {
        if (!virtual() || board.pressed.has(name) === down) return;
        if (down) {
            board.pressed.add(name);
            queue(name+':DOWN');
        } else {
            board.pressed.delete(name);
            queue(name+':UP');
            queue(name+':CLICK');
        }
    };
    return board;
}
