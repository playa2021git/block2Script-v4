import {attachMore} from './more.js';

export function setupLayouts(native) {
    const {vm} = native;
    const $ = selector => document.querySelector(selector);
    const frame = $('#scratch-frame');
    const doc = frame.contentDocument;
    const style = doc.createElement('style');
    doc.head.append(style);
    const controls = document.createElement('div');
    controls.id = 'views';
    $('.native').replaceWith(controls);
    controls.innerHTML = `
      <button id="choose">① 標準 ▾</button>
      <button id="run" aria-label="実行">🚩</button><button id="halt" aria-label="停止">■</button>
      <select id="sprite" aria-label="編集対象"></select>
      <button id="palette" hidden>ブロック選択</button>
      <button id="compact" hidden>基板</button>
      <button id="link" hidden></button>
      <dialog id="layouts"><h2>学習画面を選択</h2><div></div>
      <form method="dialog"><button>閉じる</button></form></dialog>
      <dialog id="connection"><h2>micro:bit の接続先</h2>
      <p>切り替えると実行を停止します。実機同期後は緑の旗で開始してください。</p>
      <button id="simulate">仮想のみ</button> <button id="connect">実機に接続</button>
      <button id="disconnect">切断</button><form method="dialog"><button>閉じる</button></form></dialog>`;
    const dock = document.createElement('section');
    dock.id = 'board';
    dock.hidden = true;
    $('main').append(dock);
    dock.innerHTML = `<strong>micro:bit V2</strong>
      <div id="sizes"><button>小</button><button>中</button><button>大</button></div>
      <button id="signal"></button>
      <div class="pcb">
        <div class="components" aria-hidden="true">
          <span class="usb"></span><span class="touch-pad"></span><span class="mic"></span>
          <div class="pins">${['0','1','2','3V','GND'].map(pin=>'<b>'+pin+'</b>').join('')}</div>
        </div>
        <button>A</button><div id="leds">${'<span><i></i></span>'.repeat(25)}</div><button>B</button></div>
      <section id="accessory" hidden>
        <div id="wiring" hidden>
          <svg viewBox="0 0 400 106" aria-label="信号、3V 電源 赤、GND 青" role="img"></svg>
          <div id="devices"></div>
        </div>
        <div id="parts"></div>
      </section>
      <label>明るさ <output></output><input type="range" min="0" max="255"></label>
      <label>温度 <output></output><input type="range" min="-20" max="60"></label>
      <small id="notice"></small>`;
    let board;
    const signalPins = [22,111,200];
    const colors = ['#d1a0ff','#ffca60','#5ae4b3'];
    const devices = signalPins.map((_,pin)=>{
        const label = document.createElement('label');
        label.innerHTML = 'P'+pin+' <select id="part'+pin+'"><option value="auto">自動（サーボ）</option>'+
            '<option value="servo">サーボモーター</option><option value="pir">人感センサー</option>'+
            '<option value="none">取り外す</option></select>';
        $('#parts').append(label);
        const select = label.querySelector('select');
        select.onchange = ()=>board.selectPart(pin,select.value);
        const item = document.createElement('div');
        item.id = 'port'+pin;
        item.hidden = true;
        item.innerHTML = '<div class="servo"><div class="motor"><div class="arm"></div></div>'+
            '<output></output></div><button class="pir" aria-label="P'+pin+' 人感センサー"><span></span><b></b></button>'+
            '<strong style="color:'+colors[pin]+'">P'+pin+'</strong>';
        $('#devices').append(item);
        const pir = item.querySelector('.pir');
        pir.onclick = ()=>{
            const port = board.ports[pin];
            if (board.mode === 'virtual' && port.part === 'pir') port.motion = !port.motion;
        };
        return {item,select,pir};
    });
    let connections;
    function renderPorts(virtual) {
        $('#accessory').hidden = !virtual;
        if (!virtual) return;
        const active = [];
        board.ports.forEach(({part,angle,motion},pin)=>{
            const {item,select,pir} = devices[pin];
            if (select.value !== part) select.value = part;
            const sensor = part === 'pir';
            item.hidden = !(sensor || part === 'servo' || (part === 'auto' && angle !== null));
            if (item.hidden) return;
            active.push(pin);
            item.querySelector('.servo').hidden = sensor;
            pir.hidden = !sensor;
            if (sensor) {
                if (pir.getAttribute('aria-pressed') !== String(motion)) {
                    pir.setAttribute('aria-pressed',motion);
                    pir.querySelector('b').textContent = motion ? '人あり' : '人なし';
                }
            } else {
                const output = item.querySelector('output');
                const degrees = angle ?? 90;
                if (output.value !== degrees+'°') {
                    item.querySelector('.arm').style.transform = 'rotate('+(degrees-90)+'deg)';
                    output.value = degrees+'°';
                }
            }
        });
        if (connections === active.join()) return;
        connections = active.join();
        $('#wiring').hidden = !active.length;
        $('#wiring svg').innerHTML = active.map((pin,index)=>{
            const center = 400*(index+0.5)/active.length;
            return [signalPins[pin],289,378].map((start,wire)=>{
                const end = center+(wire-1)*13;
                const bend = 22+index*13+wire*5;
                const color = [colors[pin],'#ff636b','#55cafa'][wire];
                return '<path fill="none" stroke="'+color+'" stroke-width="5" d="M'+start+
                    ' 0 V12 C'+start+' '+bend+' '+end+' '+bend+' '+end+' 92 V106"/>';
            }).join('');
        }).join('');
    }
    let view = 1;
    const names = ['① 標準','② Scratch','③ 比較','④ Script','⑤ ブロック＋基板','⑥ Script＋基板'];
    const previews = [['ブロック','実行','Script'],['ブロック','実行'],['ブロック','Script'],
        ['Script','実行'],['ブロック','基板'],['Script','基板']];
    function layout(id) {
        if (id > 4 && !board) return;
        view = id;
        document.body.dataset.view = id;
        $('#choose').textContent = names[id-1]+' ▾';
        $('#sprite').hidden = ![3,5,6].includes(id);
        const code = ![2,5].includes(id);
        $('#panel').hidden = !code;
        $('#panel').style.display = code ? 'flex' : 'none';
        $('#resize').hidden = id !== 1;
        $('#toggle').hidden = id > 2;
        $('#toggle').textContent = code ? 'パネルを隠す' : 'パネルを表示';
        dock.hidden = id < 5;
        $('#compact').hidden = id !== 3 || !board;
        document.body.classList.remove('compact');
        $('#palette').hidden = id !== 3;
        doc.body.classList.toggle('compare',id === 3);
        style.textContent = `
            html,body,body > div[class*="index_app_"] {min-width:0!important}
            .compare .blocklyFlyout,.compare .blocklyToolboxDiv,
            .compare .blocklyFlyoutScrollbar {visibility:hidden}
        ` + ([3,5].includes(id) ? '[class*="gui_stage-and-target-wrapper_"]{display:none!important}' :
            id === 4 ? '[class*="gui_editor-wrapper_"]{display:none!important}' : '');
        requestAnimationFrame(()=>frame.contentWindow.dispatchEvent(new frame.contentWindow.Event('resize')));
        try { localStorage.setItem('b2s.v2.view',id); } catch {}
    }
    names.forEach((name,index)=>{
        const button = document.createElement('button');
        button.hidden = index >= 4;
        button.innerHTML = '<span>'+previews[index].map(part=>'<b>'+part+'</b>').join('')+'</span>'+name;
        button.onclick = ()=>{
            $('#layouts').close();
            layout(index+1);
            if (index >= 4 && board.mode === 'idle') $('#connection').showModal();
        };
        $('#layouts div').append(button);
    });
    $('#palette').onclick = ()=>doc.body.classList.toggle('compare');
    $('#toggle').onclick = ()=>layout(view === 1 ? 2 : 1);
    $('#choose').onclick = ()=>$('#layouts').showModal();
    $('#run').onclick = ()=>vm.greenFlag();
    $('#halt').onclick = ()=>vm.stopAll();
    $('#sprite').onchange = event=>vm.setEditingTarget(event.target.value);
    $('#link').onclick = $('#signal').onclick = ()=>$('#connection').showModal();
    $('#simulate').onclick = ()=>{
        board.simulate();
        $('#connection').close();
        if (dock.hidden) layout(view === 4 ? 6 : 5);
    };
    $('#disconnect').onclick = ()=>{board.disconnect();$('#connection').close();};
    $('#connect').onclick = ()=>{
        $('#connection').close();
        layout(2);
        native.getController().handleConnectionModalStart('microbitMore');
    };
    const sizes = [...dock.querySelectorAll('#sizes button')];
    sizes.forEach((button,index)=>button.onclick = ()=>{
        dock.style.width = ['180px','300px','420px'][index];
        sizes.forEach(item=>item.setAttribute('aria-pressed',item===button));
        frame.contentWindow.dispatchEvent(new frame.contentWindow.Event('resize'));
    });
    sizes[1].click();
    $('#compact').onclick = ()=>{
        dock.hidden = !dock.hidden;
        document.body.classList.toggle('compact',!dock.hidden);
        sizes[0].click();
        if (!dock.hidden && board.mode === 'idle') $('#connection').showModal();
    };
    const inputs = [...dock.querySelectorAll('input')];
    const buttons = [...dock.querySelectorAll('.pcb button')];
    inputs[0].oninput = e=>board.light = +e.target.value;
    inputs[1].oninput = e=>board.temperature = +e.target.value;
    buttons.forEach(button=>{
        const press = down=>board.press(button.textContent,down);
        button.onpointerdown = e=>{button.setPointerCapture(e.pointerId);press(true);};
        button.onlostpointercapture = button.onblur = ()=>press(false);
        button.onkeydown = e=>{if ([' ','Enter'].includes(e.key)) press(true);};
        button.onkeyup = ()=>press(false);
    });
    const dots = [...dock.querySelectorAll('i')];
    const labels = {idle:'○ 未接続',virtual:'🔵 仮想のみ',connecting:'🟡 同期確認中',sync:'🟢 実機同期中',lost:'🔴 接続切れ'};
    let saved = 1;
    try { saved = Number(localStorage.getItem('b2s.v2.view')) || 1; } catch {}
    layout([1,2,3,4].includes(saved) ? saved : 1);
    let targets;
    function refreshBoard() {
        if (!controls.isConnected) return clearInterval(timer);
        const device = vm.runtime.peripheralExtensions.microbitMore;
        if (!$('#sprite').hidden && vm.editingTarget) {
            const list = vm.runtime.targets.filter(t=>t.isOriginal).map(t=>[t.getName(),t.id]);
            if (targets !== JSON.stringify(list)) {
                targets = JSON.stringify(list);
                $('#sprite').replaceChildren(...list.map(args=>new Option(...args)));
            }
            $('#sprite').value = vm.editingTarget.id;
        }
        if (!device) return;
        if (!board) {
            board = attachMore(vm,device,values=>dots.forEach((dot,i)=>dot.style.opacity=(values[i]||0)/255));
            $('#link').hidden = false;
            $('#compact').hidden = view !== 3;
            for (const item of document.querySelectorAll('#layouts button')) item.hidden = false;
            if ([5,6].includes(saved) && view === 1) layout(saved);
        }
        board.poll();
        const virtual = board.mode === 'virtual';
        renderPorts(virtual);
        const label = labels[board.mode];
        if ($('#signal').textContent !== label) {
            $('#signal').textContent = $('#link').textContent = label;
            $('#notice').textContent = board.mode === 'sync' ? '実機入力・LEDは送信指示を表示' :
                virtual ? '入力元は仮想基板です' : '接続状態を押して選択';
            if (board.mode === 'lost' && !$('#connection').open) $('#connection').showModal();
        }
        buttons.forEach(button=>{
            button.disabled = !virtual;
            button.classList.toggle('pressed',device.isButtonPressed(button.textContent));
        });
        inputs.forEach((input,i)=>{
            input.disabled = !virtual;
            input.value = i ? board.temperature : board.light;
            const value = i ? board.temperature+'℃' : Math.round(board.light*1000/255)/10+'%';
            if (input.previousElementSibling.value !== value) input.previousElementSibling.value = value;
        });
    }
    const timer = setInterval(refreshBoard,100);
    vm.runtime.on('EXTENSION_ADDED',refreshBoard);
    refreshBoard();
}
