// HEX 1.0.3. Passive decoder, never owns the writer or heartbeat.
export const pins = [0,1,2,8,12,13,14,15,16];
export const catalog = {};
function add(id,group,name,unit,hint,kind='実測',range) {
    catalog[id]={name,group,unit,hint,kind,range};
}
add('light','環境','明るさ','','0〜255 の相対値。照度（lx）ではありません。自動照明のように、同じ角度で光源を比べよう。LED表示も影響します。','実測',[0,255]);
add('temp','環境','温度','℃','基板のプロセッサ温度。室温計とずれるので、触れた後の変化を調べよう。通信上 −128〜127。');
add('sound','環境','音量','','マイク有効時。0〜255 の相対値で dB ではありません。騒音表示器のように距離で比べよう。','実測',[0,255]);
add('weight','重量','重量','g','Mini Scales 接続時。料理はかりのようにおもりを追加。定格内で使用。最短250 msのため瞬間の最大荷重を逃します。');
for(const [k,n] of [['pitch','前後の傾き'],['roll','左右の傾き']])
    add(k,'運動',n,'°','姿勢計の角度。前後は約±90°、左右は約±180°。静止させて正しい姿勢と比べよう。','計算');
for(const [prefix,label,group,unit,hint] of [
    ['a','加速度','運動','mg','1,000 mg が約1重力加速度。歩数計のように振ってみよう。通常は軸ごとに約±2,000 mg、強い衝撃で飽和。'],
    ['m','磁力','地磁気','µT','方位計に利用。地磁気は数十 µT 程度。金属や電流から離し、向きを変えて比べよう。']
]) for(const axis of ['x','y','z','sum'])
    add(prefix+axis,group,axis==='sum'?'合成'+label:label+' '+axis.toUpperCase(),unit,hint,axis==='sum'?'計算':'実測');
add('heading','地磁気','方位','°','0〜359°。有効化後、基板に従って校正し、北から回そう。初期の0は校正待ちと区別できません。','計算',[0,360]);
const binary='0＝離す、1＝押す。ゲーム機のボタンを短く押すと見逃すことがあります。長押しと比べよう。';
for(const [id,name] of [['A','A ボタン'],['B','B ボタン'],['LOGO','ロゴ']]) add(id,'操作',name,'',binary,'実測',[0,1]);
for(const p of pins) {
    const group='端子 P'+p;
    if(p<3){
        add('touch'+p,group,'タッチ P'+p,'','作品でタッチ有効時。'+binary,'実測',[0,1]);
        add('adc'+p,group,'アナログ P'+p,'','作品が読み取った時だけ。0〜1023。土壌水分計の乾湿を比較。電圧そのものではありません。','実測',[0,1023]);
    }
    add('din'+p,group,'デジタル P'+p,'','作品で入力設定済みの時。人感センサの反応を確認。未接続は不安定。0＝LOW、1＝HIGH。','実測',[0,1]);
    add('out'+p,group,'出力 P'+p,'%','作品のデジタル・PWM指令 0〜100%。ポンプの停止と重量を比較。電圧の実測ではありません。','指令',[0,100]);
    add('servo'+p,group,'サーボ P'+p,'°','作品の角度指令 0〜180°。ロボットの腕の実際の角度と比べよう。','指令',[0,180]);
}
add('rssi','無線','受信強度','dBm','受信時のみ。通常は負の値。無線機の距離を変えて比較。障害物でも変化します。');
for(const k of ['tx','rx']) add(k,'無線',k==='tx'?'送信回数':'受信回数','回','基板の通信カウンタ 0〜65535。接続・グループ変更でリセット。送信は到達保証なし。2台で比べよう。','集計');
add('people','AI','推定人数','人','PoseNet 実行時。0〜10人。混雑表示器の例。重なりによる見逃しを調べよう。','推定');
add('confidence','AI','画像認識の最高確率','%','TM2Scratch 推論時。0〜100%。自動選別の例。背景を変えて比較。正解率ではありません。','推定',[0,100]);

export function resultant(v){
    for(const k of ['a','m']) if([v[k+'x'],v[k+'y'],v[k+'z']].every(Number.isFinite))
        v[k+'sum']=Math.hypot(v[k+'x'],v[k+'y'],v[k+'z']);
    return v;
}

export class Probe {
    modes={};
    outputs={};
    command([id,p,n,h]) {
        if(id===1) this.mic=!!p;
        if(id===242) this.compass=true;
        if(id===241) {
            // stopOutputs holds driven pins LOW. No active servo angle remains.
            for(const k in this.outputs) {
                if(k.startsWith('servo')) delete this.outputs[k];
                else this.outputs[k]=0;
            }
        }
        if(id>=224 && id<=226){ p=id-224; id=36; }
        if(!pins.includes(p) || ![2,33,34,35,36,37].includes(id)) return;
        if((id===2 || id===37) && !n && this.modes[p]==='output') return;
        delete this.outputs['out'+p];
        delete this.outputs['servo'+p];
        if(id===33 || id===34 || id===35){
            this.modes[p]='output';
            if(id===35) this.outputs['servo'+p]=Math.min(180,n+256*h);
            else this.outputs['out'+p]=id===33?(n?100:0):Math.min(100,(n+256*h)*100/1024);
        } else this.modes[p]=id===36 || !n?'input':id===2 || n===3?'touch':'event';
    }
    decode(ch,b) {
        const d=new DataView(b.buffer,b.byteOffset,b.length);
        const v={};
        if(ch===1 && b.length===7) {
            Object.assign(v,{temp:b[5]-128,light:b[4],A:b[3]>>3&1,B:b[3]>>4&1,LOGO:b[3]>>5&1});
            if(this.mic) v.sound=b[6];
            for(const p of pins){
                if(this.modes[p]==='input') v['din'+p]=d.getUint32(0,true)>>p&1;
                if(this.modes[p]==='touch') v['touch'+p]=b[3]>>p&1;
            }
        } else if(ch===2 && b.length===18){
            for(const [i,k] of ['x','y','z'].entries()){
                v['a'+k]=d.getInt16(4+2*i,true)/1.024;
                v['m'+k]=d.getInt16(12+2*i,true);
            }
            v.pitch=d.getInt16(0,true)*.18/Math.PI;
            v.roll=d.getInt16(2,true)*.18/Math.PI;
            const angle=d.getUint16(10,true);
            if(this.compass && (angle || this.calibrated)){
                this.calibrated=true;
                v.heading=angle;
            }
            resultant(v);
        } else if(ch===50 && b.length===5) v.weight=b[0]===1?d.getInt32(1,true):null;
        else if(ch===52 && b.length===7) Object.assign(v,{tx:d.getUint16(2,true),rx:d.getUint16(4,true)});
        else if(ch===49 && b.length>=10 && b[0]<=2) v.rssi=d.getInt8(1);
        else if(ch>=32 && ch<=34 && b.length===2) v['adc'+(ch-32)]=d.getUint16(0,true);
        return v;
    }
}

export function virtual(board,device,unit) {
    const v={temp:board.temperature,light:board.light,pitch:board.pitch,roll:board.roll,
        heading:board.sensors.heading,sound:board.sensors.sound*2.55,rx:unit.received};
    if(unit.scaleConnected()) v.weight=unit.weight();
    if(unit.received) v.rssi=unit.read('last').rssi;
    for(const k of ['A','B','LOGO']) v[k]=Number(board.pressed.has(k));
    for(const k of ['x','y','z']){
        v['a'+k]=device.readAcceleration(k);
        v['m'+k]=device.readMagneticForce(k);
    }
    for(const p of pins){
        const s=board.peekSignal(p) || {};
        if(s.angle!=null) v['servo'+p]=s.angle;
        else if(s.level!=null) v['out'+p]=s.level;
        else {
            if(s.input!=null || s.pull || board.ports[p]?.part==='pir') v['din'+p]=Number(board.high(p));
            if(p<3) v['touch'+p]=Number(board.pressed.has('P'+p));
            if(board.ports[p]?.part==='soil') v['adc'+p]=board.ports[p].value;
        }
    }
    return resultant(v);
}
