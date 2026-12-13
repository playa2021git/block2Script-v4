// Keep the upstream block parser, event timestamps and percentage conversion.
export function attachMore(vm, device, paint) {
    const original = {};
    for (const key of ['readLightLevel','readTemperature','isButtonPressed','displayPixels',
        'setPinServo','readDigitalLevel','sendCommandSet','sendCommand','scan','updateState']) original[key] = device[key].bind(device);
    const board = {mode:'idle', light:128, temperature:24, pressed:new Set()};
    board.ports = Array.from({length:3},()=>({part:'auto',angle:null,motion:false}));
    board.selectPart = (pin,part) => {
        board.ports[pin] = {part,angle:null,motion:false};
    };
    let generation = 0;
    let armed = false;
    let transport;
    let lastState = 0;
    let sequence = 0;
    const batches = new WeakMap();
    const commands = new WeakMap();
    const virtual = () => board.mode === 'virtual';
    const live = () => device.isConnected() && transport === device._ble;
    const fresh = () => live() && board.mode === 'sync' && performance.now()-lastState < 2500;

    function change(mode) {
        generation++;
        armed = false;
        board.mode = mode;
        board.ports.forEach((_,pin)=>board.selectPart(pin,'auto'));
        board.pressed.clear();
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
        const events = device.buttonEvents[name];
        if (down) {
            board.pressed.add(name);
            events.DOWN = ++sequence;
        } else {
            board.pressed.delete(name);
            events.UP = ++sequence;
            events.CLICK = ++sequence;
        }
    };
    return board;
}
