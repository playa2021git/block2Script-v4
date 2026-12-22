# V3 端末側の追加拡張

ペン pen、端末音楽 music、音声合成 text2speech、翻訳 translate。使う前に拡張を追加。声・言語・楽器・色のメニュー値を確認する。音声合成と翻訳は外部サービスの可用性に依存する。基板の音は03を使う。

## V3の命令索引

V3 日本語版。索引は構文そのものではない。正式名の前に scratch. を付け、全キーを1つのオブジェクトに入れる。先頭はイベント、末尾の後に命令を置かない。条件は真偽を返す。名称に含まれるP0・ボタンAなどは表示例で、指定値は右のキーで選ぶ。固定欄の候補は1つだけを保存値の型で指定。配列・山括弧・説明文は出力しない。処理列は ()=>{...}。math_number 等は数値、text は文字列、matrix は25桁の文字列。補助は対応する入力内だけで使い、単独の命令にしない。動的な素材・Class・対象名は現在の作品と仕様で確認する。

### music

- 命令 `music_changeTempo` テンポを ? ずつ変える。 ｜ TEMPO〈math_number〉
- 値 `music_getTempo` テンポ。 ｜ {}
- 命令 `music_midiPlayDrumForBeats` ? のドラムを ? 拍鳴らす。 ｜ DRUM〈式〉 ・ BEATS〈式〉
- 命令 `music_midiSetInstrument` 楽器を ? にする。 ｜ INSTRUMENT〈式〉
- 命令 `music_playDrumForBeats` ? のドラムを ? 拍鳴らす。 ｜ DRUM〈入力内の補助 music_menu_DRUM(DRUM) ["1","2","3","4","5","6","7","8","9","10","11","12","13","14","15","16","17","18"]〉 ・ BEATS〈math_number〉
- 命令 `music_playNoteForBeats` ? の音符を ? 拍鳴らす。 ｜ NOTE〈入力内の補助 note(NOTE)〉 ・ BEATS〈math_number〉
- 命令 `music_restForBeats` ? 拍休む。 ｜ BEATS〈math_number〉
- 命令 `music_setInstrument` 楽器を ? にする。 ｜ INSTRUMENT〈入力内の補助 music_menu_INSTRUMENT(INSTRUMENT) ["1","2","3","4","5","6","7","8","9","10","11","12","13","14","15","16","17","18","19","20","21"]〉
- 命令 `music_setTempo` テンポを ? にする。 ｜ TEMPO〈math_number〉

### pen

- 命令 `pen_changePenColorParamBy` ペンの ? を ? ずつ変える。 ｜ COLOR_PARAM〈入力内の補助 pen_menu_colorParam(colorParam) ["color","saturation","brightness","transparency"]〉 ・ VALUE〈math_number〉
- 命令 `pen_changePenHueBy` ペンの色を ? ずつ変える。 ｜ HUE〈式〉
- 命令 `pen_changePenShadeBy` ペンの濃さを ? ずつ変える。 ｜ SHADE〈式〉
- 命令 `pen_changePenSizeBy` ペンの太さを ? ずつ変える。 ｜ SIZE〈math_number〉
- 命令 `pen_clear` 全部消す。 ｜ {}
- 命令 `pen_penDown` ペンを下ろす。 ｜ {}
- 命令 `pen_penUp` ペンを上げる。 ｜ {}
- 命令 `pen_setPenColorParamTo` ペンの ? を ? にする。 ｜ COLOR_PARAM〈入力内の補助 pen_menu_colorParam(colorParam) ["color","saturation","brightness","transparency"]〉 ・ VALUE〈math_number〉
- 命令 `pen_setPenColorToColor` ペンの色を ? にする。 ｜ COLOR〈入力内の補助 colour_picker(COLOUR)〉
- 命令 `pen_setPenHueToNumber` ペンの色を ? にする。 ｜ HUE〈式〉
- 命令 `pen_setPenShadeToNumber` ペンの濃さを ? にする。 ｜ SHADE〈式〉
- 命令 `pen_setPenSizeTo` ペンの太さを ? にする。 ｜ SIZE〈math_number〉
- 命令 `pen_stamp` スタンプ。 ｜ {}

### text2speech

- 命令 `text2speech_setLanguage` 言語を ? にする。 ｜ LANGUAGE〈入力内の補助 text2speech_menu_languages(languages) ["ar","zh-cn","da","nl","en","fr","de","hi","is","it","ja","ko","nb","pl","pt-br","pt","ro","ru","es","es-419","sv","tr","cy"]〉
- 命令 `text2speech_setVoice` 声を ? にする。 ｜ VOICE〈入力内の補助 text2speech_menu_voices(voices) ["ALTO","TENOR","SQUEAK","GIANT","KITTEN"]〉
- 命令 `text2speech_speakAndWait` ? としゃべる。 ｜ WORDS〈text〉

### translate

- 値 `translate_getTranslate` ? を ? に翻訳する。 ｜ WORDS〈text〉 ・ LANGUAGE〈入力内の補助 translate_menu_languages(languages) ["is","ga","az","am","ar","it","id","cy","uk","et","nl","ca","gl","el","ckb","hr","sv","zu","gd","es","sk","sl","sr","th","cs","da","de","tr","nb","eu","hu","fi","fr","bg","vi","he","fa","pl","pt","mi","lv","lt","ro","ru","en","ko","zh-cn","zh-tw","ja","he","zh-cn"]〉
- 値 `translate_getViewerLanguage` 言語。 ｜ {}
