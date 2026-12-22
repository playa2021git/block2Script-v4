# V3 追加式のAI拡張

使う拡張を先に追加してから検証する。カメラ・マイクの権限と学校のネットワークを確認する。Class名は入力された文字列をそのまま使う。モデルや学習データの持ち運びをSB3だけで保証しない。以下の短い命令名は説明用。必ず下の正式名を使用する。

## 初期化・Class名・認識結果

### TM2Scratch（画像／音声のTeachable Machine）

画像は `tm2scratch_setImageClassificationModelURL({URL:"モデルディレクトリURL/"})`、音声は `tm2scratch_setSoundClassificationModelURL({URL:"モデルディレクトリURL/"})`。URL末尾に `metadata.json` / `model.json` を連結する実装なので、モデルディレクトリ末尾の `/` を維持する。
これらはPromiseを返す命令であり、VMは同じスクリプトの続きで完了を待つ。ただし失敗をログへ記録してresolveする経路もあるため、「次の命令へ進んだ＝ロード成功」と断定しない。完了確認専用の成功Boolean opcodeは登録されていない。
画像推論は `classifyVideoImageBlock({})`、または `toggleClassification({CLASSIFICATION_STATE:"on"})` 等の連続分類経路を使う。
音声モデルのロード成功時はsoundClassifierEnabled=trueとなり `classifySound` が開始する。toggleClassificationは画像タイマーと音声有効フラグを共通に変更する。
`setClassificationInterval` は結果リセットのintervalを設定し画像タイマーも作成するため、単なる待ち時間指定と同一視しない。

画像のClass名はmetadataの `labels`、音声は `wordLabels` から動的メニューを作る。画像受信メニューは `any` 相当とlabels、音声受信は `any` 相当と `_background_noise_` を除いたwordLabels。信頼度用の音声メニューではbackgroundも含み得る。先頭の任意ラベル表示／保存値はロケール依存のため、固定の日本語／英語文字列を普遍値として埋め込まない。
モデルなしでは任意ラベル／空文字だけの候補となる。新規メニュー値を作る前に、B2Sでモデルをロードして最新仕様JSONを取得する。
`getImageLabel({})` / `getSoundLabel({})` は最も確率の高いラベルがthreshold以上の場合だけClass名、結果なし・threshold未満では空文字を返す。`imageLabelConfidence({LABEL:...})` / `soundLabelConfidence({LABEL:...})` は当該Classの信頼度（0〜1）、未該当は0。threshold既定0.5、設定時に0〜1へclampする。
結果は一定時間後に初期化されるため、全レポーターが永久に直近結果を保持するとは扱わない。`whenReceived` / `whenReceivedSoundLabel` はVMのedge-activated hatであり、条件のtrue期間中に無限に同じ受信処理を起動する説明は誤り。

```javascript
scratch.script({x:40,y:40},()=>{
  scratch.event_whenflagclicked({});
  scratch.control_if({
    CONDITION:scratch.operator_equals({OPERAND1:scratch.tm2scratch_getImageLabel({}),OPERAND2:"実際のClass名"}),
    SUBSTACK:()=>{scratch.looks_say({MESSAGE:"認識しました"});}
  });
});
```

この例は文字列比較の構成例。モデルロード・推論は含まない。
Scratchのoperator_equalsはCast.compareを使い、文字列は大小文字を区別せず、数値化できる値は数値として比較する。Class名がCat_A/cat_aや"01"/"1"のような組合せなら、この例の単純比較で厳密に区別できない。TM専用のisImageLabelDetected/isSoundLabelDetectedや受信hatの実装は厳密な文字列比較を使うため、モデルロード後の対応メニューを確認して使う。Class名を勝手に改名したり、通常JSの===を生成したりしない。
根拠: 固定scratch-vm 3.0.0のsrc/blocks/scratch3_operators.js、src/util/cast.js、および固定TM2ScratchのisImageLabelDetected等。
特定Classのメニューを直接使う場合は、下の辞書の `LABEL` 入力と `tm2scratch_menu_*` フィールドを区別する。
既存の保存済み動的値が変わらない場合、metadataなしでも元の値を保持するvalidateConnectionsの例外がある。新規・変更した値の制限を回避するためにこの例外を利用しない。

### ML2Scratch（その場で学習する画像分類）

画像例を追加・train/trainAnyでラベル別に学習し、getLabel/whenReceived等で結果を使う。Teachable MachineのモデルURLを指定する拡張と同一ではない。
既定の1〜10のラベル、任意ラベルのtrainAny/whenReceivedAny/getCountByLabel/resetAnyを区別する。固定メニューを持つフィールドの範囲外に勝手なClass名を入れない。任意ラベルは対応する値入力命令を使う。
カメラ・学習例・分類状態が必要。学習例は.sb3に全部保存されるものではなくdownload/upload等を別途使う。getLabelは認識結果であり、学習枚数レポーターとは違う。現行getInfoに一般の信頼度レポーターはない。

### PoseNet2Scratch（身体のキーポイント）

人数、鼻・目・耳・肩・肘・手首・腰・膝・足首のXY、getX/getYの部位・人物指定、ビデオ設定を提供。これは姿勢キーポイント推定であり、Teachable Machineのポーズ分類モデルURLと任意のClass名をロードする機能ではない。
getX/getYのPERSON_NUMBERはメニューの文字列1始まり、PARTはキーポイント添字の文字列。座標はxを240、yを180基準に変換し、xはvideo.mirrorで符号の扱いが変わる。対象がなければ空文字を返す経路がある。個別部位レポーターは先頭人物のkeypointsを使う。
「人がいない＝座標0」ではない。人数と部位の存在を考慮する。登録集合にTMポーズモデル用のTMPose2Scratchや任意ポーズClass分類命令はない。ポーズClassを要求された場合はこの環境だけで同等に実現できると回答しない。

### Speech2Scratch（PCマイクで音声→文字）

`startRecognition({})` と `getSpeech({})` の2命令。Teachable Machine音声分類とは異なる。Web Speech API対応・マイク許可が必要。`stretch3-base/prepare.mjs` はAPI選択・二重開始抑止・停止時abort・未対応／エラー文字列の扱いを追加する。
返った文字列が必ず正常な発話とは限らない。音声合成（text2speech）とも区別する。認識言語や信頼度の架空入力・opcodeは追加しない。

## V3の命令索引

V3 日本語版。索引は構文そのものではない。正式名の前に scratch. を付け、全キーを1つのオブジェクトに入れる。先頭はイベント、末尾の後に命令を置かない。条件は真偽を返す。名称に含まれるP0・ボタンAなどは表示例で、指定値は右のキーで選ぶ。固定欄の候補は1つだけを保存値の型で指定。配列・山括弧・説明文は出力しない。処理列は ()=>{...}。math_number 等は数値、text は文字列、matrix は25桁の文字列。補助は対応する入力内だけで使い、単独の命令にしない。動的な素材・Class・対象名は現在の作品と仕様で確認する。

### ml2scratch

- 命令 `ml2scratch_addExample1` ラベル1を学習する。 ｜ {}
- 命令 `ml2scratch_addExample2` ラベル2を学習する。 ｜ {}
- 命令 `ml2scratch_addExample3` ラベル3を学習する。 ｜ {}
- 命令 `ml2scratch_download` 学習データをダウンロード。 ｜ {}
- 値 `ml2scratch_getCountByLabel` ラベル ? の枚数。 ｜ LABEL〈text〉
- 値 `ml2scratch_getCountByLabel1` ラベル1の枚数。 ｜ {}
- 値 `ml2scratch_getCountByLabel10` ラベル10の枚数。 ｜ {}
- 値 `ml2scratch_getCountByLabel2` ラベル2の枚数。 ｜ {}
- 値 `ml2scratch_getCountByLabel3` ラベル3の枚数。 ｜ {}
- 値 `ml2scratch_getCountByLabel4` ラベル4の枚数。 ｜ {}
- 値 `ml2scratch_getCountByLabel5` ラベル5の枚数。 ｜ {}
- 値 `ml2scratch_getCountByLabel6` ラベル6の枚数。 ｜ {}
- 値 `ml2scratch_getCountByLabel7` ラベル7の枚数。 ｜ {}
- 値 `ml2scratch_getCountByLabel8` ラベル8の枚数。 ｜ {}
- 値 `ml2scratch_getCountByLabel9` ラベル9の枚数。 ｜ {}
- 値 `ml2scratch_getLabel` ラベル。 ｜ {}
- 命令 `ml2scratch_reset` ラベル の全て の学習をリセット。 ｜ LABEL〈固定 ["all","1","2","3","4","5","6","7","8","9","10"]〉
- 命令 `ml2scratch_resetAny` ラベル ? の学習をリセット。 ｜ LABEL〈text〉
- 命令 `ml2scratch_setClassificationInterval` ラベル付けを ? 秒間に1回行う。 ｜ CLASSIFICATION_INTERVAL〈入力内の補助 ml2scratch_menu_classification_interval_menu(classification_interval_menu) ["1","0.5","0.2","0.1"]〉
- 命令 `ml2scratch_setInput` カメラ の画像を学習/判定する。 ｜ INPUT〈固定 ["webcam","stage"]〉
- 命令 `ml2scratch_setVideoTransparency` ビデオの透明度を ? にする。 ｜ TRANSPARENCY〈math_number〉
- 命令 `ml2scratch_switchCamera` カメラを ? に切り替える。 ｜ DEVICE〈入力内の補助 ml2scratch_menu_mediadevices(mediadevices) [""]〉
- 命令 `ml2scratch_toggleClassification` ラベル付けを 切 にする。 ｜ CLASSIFICATION_STATE〈固定 ["off","on"]〉
- 命令 `ml2scratch_train` ラベル 4 を学習する。 ｜ LABEL〈固定 ["4","5","6","7","8","9","10"]〉
- 命令 `ml2scratch_trainAny` ラベル ? を学習する。 ｜ LABEL〈text〉
- 命令 `ml2scratch_upload` 学習データをアップロード。 ｜ {}
- 命令 `ml2scratch_videoToggle` ビデオを 切 にする。 ｜ VIDEO_STATE〈固定 ["off","on","on-flipped"]〉
- 先頭 `ml2scratch_whenReceived` ラベル のどれか を受け取ったとき。 ｜ LABEL〈固定 ["any","1","2","3","4","5","6","7","8","9","10"]〉
- 先頭 `ml2scratch_whenReceivedAny` ラベル ? を受け取ったとき。 ｜ LABEL〈text〉

### posenet2scratch

- 値 `posenet2scratch_getLeftAnkleX` 左足首のx座標。 ｜ {}
- 値 `posenet2scratch_getLeftAnkleY` 左足首のy座標。 ｜ {}
- 値 `posenet2scratch_getLeftEarX` 左耳のx座標。 ｜ {}
- 値 `posenet2scratch_getLeftEarY` 左耳のy座標。 ｜ {}
- 値 `posenet2scratch_getLeftElbowX` 左ひじのx座標。 ｜ {}
- 値 `posenet2scratch_getLeftElbowY` 左ひじのy座標。 ｜ {}
- 値 `posenet2scratch_getLeftEyeX` 左目のx座標。 ｜ {}
- 値 `posenet2scratch_getLeftEyeY` 左目のy座標。 ｜ {}
- 値 `posenet2scratch_getLeftHipX` 左腰のx座標。 ｜ {}
- 値 `posenet2scratch_getLeftHipY` 左腰のy座標。 ｜ {}
- 値 `posenet2scratch_getLeftKneeX` 左ひざのx座標。 ｜ {}
- 値 `posenet2scratch_getLeftKneeY` 左ひざのy座標。 ｜ {}
- 値 `posenet2scratch_getLeftShoulderX` 左肩のx座標。 ｜ {}
- 値 `posenet2scratch_getLeftShoulderY` 左肩のy座標。 ｜ {}
- 値 `posenet2scratch_getLeftWristX` 左手首のx座標。 ｜ {}
- 値 `posenet2scratch_getLeftWristY` 左手首のy座標。 ｜ {}
- 値 `posenet2scratch_getNoseX` 鼻のx座標。 ｜ {}
- 値 `posenet2scratch_getNoseY` 鼻のy座標。 ｜ {}
- 値 `posenet2scratch_getPeopleCount` 人数。 ｜ {}
- 値 `posenet2scratch_getRightAnkleX` 右足首のx座標。 ｜ {}
- 値 `posenet2scratch_getRightAnkleY` 右足首のy座標。 ｜ {}
- 値 `posenet2scratch_getRightEarX` 右耳のx座標。 ｜ {}
- 値 `posenet2scratch_getRightEarY` 右耳のy座標。 ｜ {}
- 値 `posenet2scratch_getRightElbowX` 右ひじのx座標。 ｜ {}
- 値 `posenet2scratch_getRightElbowY` 右ひじのy座標。 ｜ {}
- 値 `posenet2scratch_getRightEyeX` 右目のx座標。 ｜ {}
- 値 `posenet2scratch_getRightEyeY` 右目のy座標。 ｜ {}
- 値 `posenet2scratch_getRightHipX` 右腰のx座標。 ｜ {}
- 値 `posenet2scratch_getRightHipY` 右腰のy座標。 ｜ {}
- 値 `posenet2scratch_getRightKneeX` 右ひざのx座標。 ｜ {}
- 値 `posenet2scratch_getRightKneeY` 右ひざのy座標。 ｜ {}
- 値 `posenet2scratch_getRightShoulderX` 右肩のx座標。 ｜ {}
- 値 `posenet2scratch_getRightShoulderY` 右肩のy座標。 ｜ {}
- 値 `posenet2scratch_getRightWristX` 右手首のx座標。 ｜ {}
- 値 `posenet2scratch_getRightWristY` 右手首のy座標。 ｜ {}
- 値 `posenet2scratch_getX` ? 人目の ? のx座標。 ｜ PERSON_NUMBER〈入力内の補助 posenet2scratch_menu_personNumbers(personNumbers) ["1","2","3","4","5","6","7","8","9","10"]〉 ・ PART〈入力内の補助 posenet2scratch_menu_parts(parts) ["0","1","2","3","4","5","6","7","8","9","10","11","12","13","14","15","16"]〉
- 値 `posenet2scratch_getY` ? 人目の ? のy座標。 ｜ PERSON_NUMBER〈入力内の補助 posenet2scratch_menu_personNumbers(personNumbers) ["1","2","3","4","5","6","7","8","9","10"]〉 ・ PART〈入力内の補助 posenet2scratch_menu_parts(parts) ["0","1","2","3","4","5","6","7","8","9","10","11","12","13","14","15","16"]〉
- 命令 `posenet2scratch_setVideoTransparency` ビデオの透明度を ? にする。 ｜ TRANSPARENCY〈math_number〉
- 命令 `posenet2scratch_videoToggle` ビデオを 切 にする。 ｜ VIDEO_STATE〈固定 ["off","on","on-flipped"]〉

### speech2scratch

- 値 `speech2scratch_getSpeech` 音声。 ｜ {}
- 命令 `speech2scratch_startRecognition` 音声認識開始。 ｜ {}

### tm2scratch

- 命令 `tm2scratch_classifyVideoImageBlock` 画像を分類する。 ｜ {}
- 値 `tm2scratch_getConfidenceThreshold` 確度のしきい値。 ｜ {}
- 値 `tm2scratch_getImageLabel` 画像ラベル。 ｜ {}
- 値 `tm2scratch_getSoundLabel` 音声ラベル。 ｜ {}
- 値 `tm2scratch_imageLabelConfidence` 画像ラベル ? の確度。 ｜ LABEL〈入力内の補助 tm2scratch_menu_image_labels_without_any_menu(image_labels_without_any_menu) [""]〉
- 条件 `tm2scratch_isImageLabelDetected` ? の画像が見つかった。 ｜ LABEL〈入力内の補助 tm2scratch_menu_image_labels_menu(image_labels_menu) ["どれか"]〉
- 条件 `tm2scratch_isSoundLabelDetected` ? の音声が聞こえた。 ｜ LABEL〈入力内の補助 tm2scratch_menu_sound_labels_menu(sound_labels_menu) ["どれか"]〉
- 命令 `tm2scratch_setClassificationInterval` ラベル付けを ? 秒間に1回行う。 ｜ CLASSIFICATION_INTERVAL〈入力内の補助 tm2scratch_menu_classification_interval_menu(classification_interval_menu) ["1","0.5","0.2","0.1"]〉
- 命令 `tm2scratch_setConfidenceThreshold` 確度のしきい値を ? にする。 ｜ CONFIDENCE_THRESHOLD〈math_number〉
- 命令 `tm2scratch_setImageClassificationModelURL` 画像分類モデルURL ?。 ｜ URL〈text〉
- 命令 `tm2scratch_setSoundClassificationModelURL` 音声分類モデルURL ?。 ｜ URL〈text〉
- 値 `tm2scratch_soundLabelConfidence` 音声ラベル ? の確度。 ｜ LABEL〈入力内の補助 tm2scratch_menu_sound_labels_without_any_menu(sound_labels_without_any_menu) [""]〉
- 命令 `tm2scratch_switchCamera` カメラを ? に切り替える。 ｜ DEVICE〈入力内の補助 tm2scratch_menu_mediadevices(mediadevices) [""]〉
- 命令 `tm2scratch_toggleClassification` ラベル付けを 切 にする。 ｜ CLASSIFICATION_STATE〈固定 ["off","on"]〉
- 命令 `tm2scratch_videoToggle` ビデオを 切 にする。 ｜ VIDEO_STATE〈固定 ["off","on","on-flipped"]〉
- 先頭 `tm2scratch_whenReceived` 画像ラベル ? を受け取ったとき。 ｜ LABEL〈入力内の補助 tm2scratch_menu_received_menu(received_menu) ["のどれか"]〉
- 先頭 `tm2scratch_whenReceivedSoundLabel` 音声ラベル ? を受け取ったとき。 ｜ LABEL〈入力内の補助 tm2scratch_menu_received_sound_label_menu(received_sound_label_menu) ["のどれか"]〉
