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
          <svg viewBox="0 0 400 88" role="img" aria-label="P0 信号 紫、3V 電源 赤、GND 青">
            <g fill="none" stroke-width="5" stroke-linecap="round">
              <path stroke="#d1a0ff" d="M22 0 V23 C22 61 185 25 185 72 V88"/>
              <path stroke="#ff636b" d="M289 0 V23 C289 53 200 36 200 72 V88"/>
              <path stroke="#55cafa" d="M378 0 V23 C378 67 215 35 215 72 V88"/>
            </g>
            <path stroke="#080e19" stroke-width="11" d="M22 0v18 M289 0v18 M378 0v18 M181 80h38"/>
          </svg>
          <div id="servo" hidden><div class="motor"><div class="arm"></div></div>
            <output id="degrees"></output></div>
          <button id="pir" hidden aria-pressed="false"><span></span><b></b></button>
        </div>
        <label>P0 <select id="part">
          <option value="auto">自動（サーボ）</option><option value="servo">サーボモーター</option>
          <option value="pir">人感センサー</option><option value="none">取り外す</option>
        </select></label>
      </section>
      <label>明るさ <output></output><input type="range" min="0" max="255"></label>
      <label>温度 <output></output><input type="range" min="-20" max="60"></label>
      <small id="notice"></small>`;
    let board;
    $('#part').onchange = event => board.selectPart(event.target.value);
    $('#pir').onclick = () => {
        if (board.mode === 'virtual') board.port.motion = !board.port.motion;
    };
    let lastPort;
    function renderPort(virtual) {
        const {part,angle,motion} = board.port;
        const state = [virtual,part,angle,motion].join('/');
        if (state === lastPort) return;
        lastPort = state;
        $('#accessory').hidden = !virtual;
        $('#part').value = part;
        const servo = part === 'servo' || (part === 'auto' && angle !== null);
        $('#wiring').hidden = !servo && part !== 'pir';
        $('#servo').hidden = !servo;
        $('#pir').hidden = part !== 'pir';
        $('.arm').style.transform = 'rotate('+((angle ?? 90)-90)+'deg)';
        $('#degrees').textContent = (angle ?? 90)+'°';
        $('#pir').setAttribute('aria-pressed',motion);
        $('#pir b').textContent = motion ? '人あり · HIGH' : '人なし · LOW';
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
        renderPort(virtual);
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
