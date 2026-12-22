# V3 Scratch標準命令

新規生成向け。スプライトとステージの違い、対象に存在する名前・素材を確認する。変数とリストは01参照。

## V3の命令索引

V3 日本語版。索引は構文そのものではない。正式名の前に scratch. を付け、全キーを1つのオブジェクトに入れる。先頭はイベント、末尾の後に命令を置かない。条件は真偽を返す。名称に含まれるP0・ボタンAなどは表示例で、指定値は右のキーで選ぶ。固定欄の候補は1つだけを保存値の型で指定。配列・山括弧・説明文は出力しない。処理列は ()=>{...}。math_number 等は数値、text は文字列、matrix は25桁の文字列。補助は対応する入力内だけで使い、単独の命令にしない。動的な素材・Class・対象名は現在の作品と仕様で確認する。

### control

- 命令 `control_all_at_once` 一斉に ?。 ｜ SUBSTACK〈処理列〉
- 命令 `control_clear_counter` カウンターをクリアする。 ｜ {}
- 命令 `control_create_clone_of` ? のクローンを作る。 ｜ CLONE_OPTION〈入力内の補助 control_create_clone_of_menu(CLONE_OPTION) ["_myself_"]〉
- 末尾 `control_delete_this_clone` このクローンを削除する。 ｜ {}
- 命令 `control_for_each` ? の要素を ? に入れて繰り返す ?。 ｜ VALUE〈式〉 ・ SUBSTACK〈処理列〉 ・ VARIABLE〈固定〉
- 末尾 `control_forever` ずっと ? *。 ｜ SUBSTACK〈処理列〉
- 値 `control_get_counter` カウンター。 ｜ {}
- 命令 `control_if` もし ? なら ?。 ｜ CONDITION〈式〉 ・ SUBSTACK〈処理列〉
- 命令 `control_if_else` もし ? なら ? でなければ ?。 ｜ CONDITION〈式〉 ・ SUBSTACK〈処理列〉 ・ SUBSTACK2〈処理列〉
- 命令 `control_incr_counter` カウンターに足す。 ｜ {}
- 命令 `control_repeat` ? 回繰り返す ? *。 ｜ TIMES〈math_whole_number〉 ・ SUBSTACK〈処理列〉
- 命令 `control_repeat_until` ? まで繰り返す ? *。 ｜ CONDITION〈式〉 ・ SUBSTACK〈処理列〉
- 先頭 `control_start_as_clone` クローンされたとき。 ｜ {}
- 末尾 `control_stop` すべてを止める。 ｜ STOP_OPTION〈固定 ["all","this script","other scripts in sprite"]〉
- 命令 `control_wait` ? 秒待つ。 ｜ DURATION〈math_positive_number〉
- 命令 `control_wait_until` ? まで待つ。 ｜ CONDITION〈式〉
- 命令 `control_while` ? の間繰り返す ? *。 ｜ CONDITION〈式〉 ・ SUBSTACK〈処理列〉

### data

- 命令 `data_addtolist` ? を ? に追加する。 ｜ ITEM〈式〉 ・ LIST〈固定〉
- 命令 `data_changevariableby` ? を ? ずつ変える。 ｜ VALUE〈式〉 ・ VARIABLE〈固定〉
- 命令 `data_deletealloflist` ? のすべてを削除する。 ｜ LIST〈固定〉
- 命令 `data_deleteoflist` ? の ? 番目を削除する。 ｜ INDEX〈式〉 ・ LIST〈固定〉
- 命令 `data_hidelist` リスト ? を隠す。 ｜ LIST〈固定〉
- 命令 `data_hidevariable` 変数 ? を隠す。 ｜ VARIABLE〈固定〉
- 命令 `data_insertatlist` ? の ? 番目に ? を挿入する。 ｜ INDEX〈式〉 ・ ITEM〈式〉 ・ LIST〈固定〉
- 値 `data_itemnumoflist` ? 中の ? の場所。 ｜ ITEM〈式〉 ・ LIST〈固定〉
- 値 `data_itemoflist` ? の ? 番目。 ｜ INDEX〈式〉 ・ LIST〈固定〉
- 値 `data_lengthoflist` ? の長さ。 ｜ LIST〈固定〉
- 条件 `data_listcontainsitem` ? に ? が含まれる。 ｜ ITEM〈式〉 ・ LIST〈固定〉
- 値 `data_listcontents` 指定したリストの内容を返す。 ｜ LIST〈固定〉
- 命令 `data_replaceitemoflist` ? の ? 番目を ? で置き換える。 ｜ INDEX〈式〉 ・ ITEM〈式〉 ・ LIST〈固定〉
- 命令 `data_setvariableto` ? を ? にする。 ｜ VALUE〈式〉 ・ VARIABLE〈固定〉
- 命令 `data_showlist` リスト ? を表示する。 ｜ LIST〈固定〉
- 命令 `data_showvariable` 変数 ? を表示する。 ｜ VARIABLE〈固定〉
- 値 `data_variable` 指定した変数の値を返す。 ｜ VARIABLE〈固定〉

### event

- 命令 `event_broadcast` ? を送る。 ｜ BROADCAST_INPUT〈入力内の補助 event_broadcast_menu(BROADCAST_OPTION)〉
- 命令 `event_broadcastandwait` ? を送って待つ。 ｜ BROADCAST_INPUT〈入力内の補助 event_broadcast_menu(BROADCAST_OPTION)〉
- 先頭 `event_whenbackdropswitchesto` 背景が backdrop1 になったとき。 ｜ BACKDROP〈固定 ["背景1"]〉
- 先頭 `event_whenbroadcastreceived` ? を受け取ったとき。 ｜ BROADCAST_OPTION〈固定〉
- 先頭 `event_whenflagclicked` flag が押されたとき。 ｜ {}
- 先頭 `event_whengreaterthan` 音量 > ? のとき。 ｜ VALUE〈math_number〉 ・ WHENGREATERTHANMENU〈固定 ["LOUDNESS","TIMER"]〉
- 先頭 `event_whenkeypressed` スペース キーが押されたとき。 ｜ KEY_OPTION〈固定 ["space","up arrow","down arrow","right arrow","left arrow","any","a","b","c","d","e","f","g","h","i","j","k","l","m","n","o","p","q","r","s","t","u","v","w","x","y","z","0","1","2","3","4","5","6","7","8","9"]〉
- 先頭 `event_whenstageclicked` ステージが押されたとき。 ｜ {}
- 先頭 `event_whenthisspriteclicked` このスプライトが押されたとき。 ｜ {}
- 先頭 `event_whentouchingobject` このスプライトが ? に触れたとき。 ｜ TOUCHINGOBJECTMENU〈式〉

### looks

- 値 `looks_backdropnumbername` 背景の 番号。 ｜ NUMBER_NAME〈固定 ["number","name"]〉
- 命令 `looks_changeeffectby` 色 の効果を ? ずつ変える。 ｜ CHANGE〈math_number〉 ・ EFFECT〈固定 ["COLOR","FISHEYE","WHIRL","PIXELATE","MOSAIC","BRIGHTNESS","GHOST"]〉
- 命令 `looks_changesizeby` 大きさを ? ずつ変える。 ｜ CHANGE〈math_number〉
- 命令 `looks_changestretchby` 伸びを ? ずつ変える。 ｜ CHANGE〈式〉
- 命令 `looks_cleargraphiceffects` 画像効果をなくす。 ｜ {}
- 値 `looks_costumenumbername` コスチュームの 番号。 ｜ NUMBER_NAME〈固定 ["number","name"]〉
- 命令 `looks_goforwardbackwardlayers` ? 層 手前に出す。 ｜ NUM〈math_integer〉 ・ FORWARD_BACKWARD〈固定 ["forward","backward"]〉
- 命令 `looks_gotofrontback` 最前面 へ移動する。 ｜ FRONT_BACK〈固定 ["front","back"]〉
- 命令 `looks_hide` 隠す。 ｜ {}
- 命令 `looks_hideallsprites` すべてのスプライトを隠す。 ｜ {}
- 命令 `looks_nextbackdrop` 次の背景にする。 ｜ {}
- 命令 `looks_nextcostume` 次のコスチュームにする。 ｜ {}
- 命令 `looks_say` ? と言う。 ｜ MESSAGE〈text〉
- 命令 `looks_sayforsecs` ? と ? 秒言う。 ｜ MESSAGE〈text〉 ・ SECS〈math_number〉
- 命令 `looks_seteffectto` 色 の効果を ? にする。 ｜ VALUE〈math_number〉 ・ EFFECT〈固定 ["COLOR","FISHEYE","WHIRL","PIXELATE","MOSAIC","BRIGHTNESS","GHOST"]〉
- 命令 `looks_setsizeto` 大きさを ? %にする。 ｜ SIZE〈math_number〉
- 命令 `looks_setstretchto` 伸びを ? %にする。 ｜ STRETCH〈式〉
- 命令 `looks_show` 表示する。 ｜ {}
- 値 `looks_size` 大きさ。 ｜ {}
- 命令 `looks_switchbackdropto` 背景を ? にする。 ｜ BACKDROP〈入力内の補助 looks_backdrops(BACKDROP) ["背景1","next backdrop","previous backdrop","random backdrop"]〉
- 命令 `looks_switchbackdroptoandwait` 背景を ? にして待つ。 ｜ BACKDROP〈式〉
- 命令 `looks_switchcostumeto` コスチュームを ? にする。 ｜ COSTUME〈入力内の補助 looks_costume(COSTUME) ["Block2Bot-1","Block2Bot-2"]〉
- 命令 `looks_think` ? と考える。 ｜ MESSAGE〈text〉
- 命令 `looks_thinkforsecs` ? と ? 秒考える。 ｜ MESSAGE〈text〉 ・ SECS〈math_number〉

### motion

- 命令 `motion_align_scene` スクロール位置を 左下 にする。 ｜ ALIGNMENT〈固定 ["bottom-left","bottom-right","middle","top-left","top-right"]〉
- 命令 `motion_changexby` x座標を ? ずつ変える。 ｜ DX〈math_number〉
- 命令 `motion_changeyby` y座標を ? ずつ変える。 ｜ DY〈math_number〉
- 値 `motion_direction` 向き。 ｜ {}
- 命令 `motion_glidesecstoxy` ? 秒でx座標を ? に、y座標を ? に変える。 ｜ SECS〈math_number〉 ・ X〈math_number〉 ・ Y〈math_number〉
- 命令 `motion_glideto` ? 秒で ? へ行く。 ｜ SECS〈math_number〉 ・ TO〈入力内の補助 motion_glideto_menu(TO) ["_random_","_mouse_"]〉
- 命令 `motion_goto` ? へ行く。 ｜ TO〈入力内の補助 motion_goto_menu(TO) ["_random_","_mouse_"]〉
- 命令 `motion_gotoxy` x座標を ? 、y座標を ? にする。 ｜ X〈math_number〉 ・ Y〈math_number〉
- 命令 `motion_ifonedgebounce` もし端に着いたら、跳ね返る。 ｜ {}
- 命令 `motion_movesteps` ? 歩動かす。 ｜ STEPS〈math_number〉
- 命令 `motion_pointindirection` ? 度に向ける。 ｜ DIRECTION〈math_angle〉
- 命令 `motion_pointtowards` ? へ向ける。 ｜ TOWARDS〈入力内の補助 motion_pointtowards_menu(TOWARDS) ["_mouse_"]〉
- 命令 `motion_scroll_right` 右に ? スクロールする。 ｜ DISTANCE〈式〉
- 命令 `motion_scroll_up` 上に ? スクロールする。 ｜ DISTANCE〈式〉
- 命令 `motion_setrotationstyle` 回転方法を 左右のみ にする。 ｜ STYLE〈固定 ["left-right","don't rotate","all around"]〉
- 命令 `motion_setx` x座標を ? にする。 ｜ X〈math_number〉
- 命令 `motion_sety` y座標を ? にする。 ｜ Y〈math_number〉
- 命令 `motion_turnleft` ? 度回す。 ｜ DEGREES〈math_number〉
- 命令 `motion_turnright` ? 度回す。 ｜ DEGREES〈math_number〉
- 値 `motion_xposition` x座標。 ｜ {}
- 値 `motion_xscroll` x方向のスクロール量。 ｜ {}
- 値 `motion_yposition` y座標。 ｜ {}
- 値 `motion_yscroll` y方向のスクロール方向。 ｜ {}

### operator

- 値 `operator_add` ? + ?。 ｜ NUM1〈math_number〉 ・ NUM2〈math_number〉
- 条件 `operator_and` ? かつ ?。 ｜ OPERAND1〈式〉 ・ OPERAND2〈式〉
- 条件 `operator_contains` ? に ? が含まれる。 ｜ STRING1〈text〉 ・ STRING2〈text〉
- 値 `operator_divide` ? / ?。 ｜ NUM1〈math_number〉 ・ NUM2〈math_number〉
- 条件 `operator_equals` ? = ?。 ｜ OPERAND1〈text〉 ・ OPERAND2〈text〉
- 条件 `operator_gt` ? > ?。 ｜ OPERAND1〈text〉 ・ OPERAND2〈text〉
- 値 `operator_join` ? と ?。 ｜ STRING1〈text〉 ・ STRING2〈text〉
- 値 `operator_length` ? の長さ。 ｜ STRING〈text〉
- 値 `operator_letter_of` ? の ? 番目の文字。 ｜ STRING〈text〉 ・ LETTER〈math_whole_number〉
- 条件 `operator_lt` ? < ?。 ｜ OPERAND1〈text〉 ・ OPERAND2〈text〉
- 値 `operator_mathop` ? の 絶対値。 ｜ NUM〈math_number〉 ・ OPERATOR〈固定 ["abs","floor","ceiling","sqrt","sin","cos","tan","asin","acos","atan","ln","log","e ^","10 ^"]〉
- 値 `operator_mod` ? を ? で割った余り。 ｜ NUM1〈math_number〉 ・ NUM2〈math_number〉
- 値 `operator_multiply` ? * ?。 ｜ NUM1〈math_number〉 ・ NUM2〈math_number〉
- 条件 `operator_not` ? ではない。 ｜ OPERAND〈式〉
- 条件 `operator_or` ? または ?。 ｜ OPERAND1〈式〉 ・ OPERAND2〈式〉
- 値 `operator_random` ? から ? までの乱数。 ｜ FROM〈math_number〉 ・ TO〈math_number〉
- 値 `operator_round` ? を四捨五入。 ｜ NUM〈math_number〉
- 値 `operator_subtract` ? - ?。 ｜ NUM1〈math_number〉 ・ NUM2〈math_number〉

### sensing

- 値 `sensing_answer` 答え。 ｜ {}
- 命令 `sensing_askandwait` ? と聞いて待つ。 ｜ QUESTION〈text〉
- 条件 `sensing_coloristouchingcolor` ? 色が ? 色に触れた。 ｜ COLOR〈入力内の補助 colour_picker(COLOUR)〉 ・ COLOR2〈入力内の補助 colour_picker(COLOUR)〉
- 値 `sensing_current` 現在の 年。 ｜ CURRENTMENU〈固定 ["YEAR","MONTH","DATE","DAYOFWEEK","HOUR","MINUTE","SECOND"]〉
- 値 `sensing_dayssince2000` 2000年からの日数。 ｜ {}
- 値 `sensing_distanceto` ? までの距離。 ｜ DISTANCETOMENU〈入力内の補助 sensing_distancetomenu(DISTANCETOMENU) ["_mouse_"]〉
- 条件 `sensing_keypressed` ? キーが押された。 ｜ KEY_OPTION〈入力内の補助 sensing_keyoptions(KEY_OPTION) ["space","up arrow","down arrow","right arrow","left arrow","any","a","b","c","d","e","f","g","h","i","j","k","l","m","n","o","p","q","r","s","t","u","v","w","x","y","z","0","1","2","3","4","5","6","7","8","9"]〉
- 値 `sensing_loud` うるさい。 ｜ {}
- 値 `sensing_loudness` 音量。 ｜ {}
- 条件 `sensing_mousedown` マウスが押された。 ｜ {}
- 値 `sensing_mousex` マウスのx座標。 ｜ {}
- 値 `sensing_mousey` マウスのy座標。 ｜ {}
- 値 `sensing_of` ? の 背景 #。 ｜ OBJECT〈入力内の補助 sensing_of_object_menu(OBJECT) ["_stage_"]〉 ・ PROPERTY〈固定 ["backdrop #","backdrop name","volume","変数"]〉
- 命令 `sensing_resettimer` タイマーをリセット。 ｜ {}
- 命令 `sensing_setdragmode` ドラッグ できる ようにする。 ｜ DRAG_MODE〈固定 ["draggable","not draggable"]〉
- 値 `sensing_timer` タイマー。 ｜ {}
- 条件 `sensing_touchingcolor` ? 色に触れた。 ｜ COLOR〈入力内の補助 colour_picker(COLOUR)〉
- 条件 `sensing_touchingobject` ? に触れた。 ｜ TOUCHINGOBJECTMENU〈入力内の補助 sensing_touchingobjectmenu(TOUCHINGOBJECTMENU) ["_mouse_","_edge_"]〉
- 値 `sensing_userid` ユーザーID。 ｜ {}
- 値 `sensing_username` ユーザー名。 ｜ {}

### sound

- 命令 `sound_changeeffectby` ピッチ の効果を ? ずつ変える。 ｜ VALUE〈math_number〉 ・ EFFECT〈固定 ["PITCH","PAN"]〉
- 命令 `sound_changevolumeby` 音量を ? ずつ変える。 ｜ VOLUME〈math_number〉
- 命令 `sound_cleareffects` 音の効果をなくす。 ｜ {}
- 命令 `sound_play` ? の音を鳴らす。 ｜ SOUND_MENU〈入力内の補助 sound_sounds_menu(SOUND_MENU) ["ニャー","function t(){return(this&&this!==_&&this instanceof t?r:e).apply(i?o:this,arguments)}"]〉
- 命令 `sound_playuntildone` 終わるまで ? の音を鳴らす。 ｜ SOUND_MENU〈入力内の補助 sound_sounds_menu(SOUND_MENU) ["ニャー","function t(){return(this&&this!==_&&this instanceof t?r:e).apply(i?o:this,arguments)}"]〉
- 命令 `sound_seteffectto` ピッチ の効果を ? にする。 ｜ VALUE〈math_number〉 ・ EFFECT〈固定 ["PITCH","PAN"]〉
- 命令 `sound_setvolumeto` 音量を ? %にする。 ｜ VOLUME〈math_number〉
- 値 `sound_sounds_menu` 選択肢を持つ補助レポーター。表示名: Meow。 ｜ SOUND_MENU〈固定 ["ニャー","function t(){return(this&&this!==_&&this instanceof t?r:e).apply(i?o:this,arguments)}"]〉
- 命令 `sound_stopallsounds` すべての音を止める。 ｜ {}
- 値 `sound_volume` 音量。 ｜ {}
