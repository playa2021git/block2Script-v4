# Block2Script V3

[B2SV3 を開く](https://playa2021git.github.io/block2script-v3/)　[共通 HEX 1.0.3](firmware/B2SV3.hex)　[1台で出力をテスト](examples/outputs.sb3)　[LED と音](examples/io.sb3)　[無線作品](examples/radio.sb3)　[重量作品](examples/scale.sb3)　[開発状況](V3_STATUS.md)

[Block2Script V2](https://github.com/playa2021git/block2script-v2/tree/ca327db) を継承した中学校技術科向けの実機試験版です。安全が確認できるまで、モータ・ポンプなどの負荷は取り外して試してください。

[コード生成Gemの登録・プロンプトメーカー連携・10件の確認問題](docs/gem-kit/README.md)

## アイコンと基板音楽

[見本の SB3](examples/music.sb3) を V3 で開き、緑の旗を押すと、ハートを表示してド・ミ・ソを鳴らします。半拍休んで音符に変わり、メロディが終わると消灯します。赤い停止ボタンで途中終了できます。USB で接続した micro:bit V2 には共通 HEX 1.0.3 がそのまま使えます。

- 「MicroBit More」→「パターンを表示する」の絵を押すと45種類から選べます。再度開き「自分で描く・手直しする」で1点ずつ変更できます。
- 「基板音楽」で音名（C3〜C6）または Hz、拍数、休符、音量（0〜100%）を設定できます。120 BPM なら1拍は0.5秒です。「バックグラウンド」を選ぶと演奏中にも次の命令に進みます。基板ごとに単音で、新しい音や休符で前の演奏が終わります。
- メロディの文字欄を押し、8マスを左から編集します。1マスは半拍で、同じマスの音をもう一度押すと休符になります。音名と休符を空白で区切って最大64音まで入力できます（例 `C4 D4 F#4 - G4`）。「試聴」は端末から鳴ります。「決定」でブロックに反映します。メロディには個別のテンポを指定します（30〜300 BPM）。
- 基板音楽を使った作品は V3 専用です。アイコンは従来のパターンとして保存されます。

## まずは仮想基板で

「ファイル」から無線作品を読み込み、緑の旗を押します。仮想基板1の A ボタンを押すと、2 にハートが出ます。2 の A で 1 に返信できます。番号が違う場合は届きません。無線ブロックを置いたときや、有効な Script の下書きでも2台が開きます。下書きは反映するまで実行しません。各基板は独立した VM で同じ作品を実行します。

LED と音の作品は画面⑤で緑の旗を押し、B で P0 のランプが点灯し、A で消灯することを確認します。金色のロゴを押すと短く音が鳴ります。

重量作品は画面⑧で「重量センサ」を選択し、荷重を動かします。A で風袋引きします。未接続のときに重さを尋ねると 0 を返すため、接続判定も使ってください。

## 傾きで別の基板の明るさを変える

共通 HEX 1.0.3 の micro:bit V2 を各 PC に1台ずつ USB 接続します。傾ける側で [Tilt-A.sb3](examples/Tilt-A.sb3)、光る側で [Light-B.sb3](examples/Light-B.sb3) を開きます。画面⑦で実機同期を確認し、B、A の順にステージの緑の旗を押してください。両方の初期グループは2です。同じ教室の別ペアには別の番号を割り当てます。

A の LED 面を上にして前後左右に傾けます。3°未満で消灯、30°で50%、60°以上で100%です。A が角度を `tilt`、B が25点の明るさの設定値を `light` という名前で送ります。A の「Bの返信」は設定値です。実際の光量は測定していません。角度が約1秒届かないと B は消灯します。仮想のみの2台は同じ作品を実行するため、この組み合わせには実機2台を使います。

## USB と実機

[授業前のテスト手順](docs/V3_HARDWARE.md) と [ファームウェアの再ビルド](firmware/README.md) を参照してください。micro:bit V2 に HEX 1.0.3 を書き込み、Chrome から USB 接続します。1台で outputs.sb3 を開くと、緑の旗でハートと P0 の 50%、B で 100%、A で 0%、ロゴで 440 Hz、ゆさぶりで HELLO を試せます。「USB 設定」で基板の応答を確認できます。

実機同期中は、緑の旗を押す前でもブロックの塊をクリックすると、その塊だけが動きます。ステージ上の緑の旗や画面上部の旗アイコンを押すと、「緑の旗が押されたとき」で始まるすべての塊を実行します。

[無線の実機試験](docs/V3_HARDWARE.md)では旧版の両方の基板を 1.0.3 に更新し、共通 HEX の基板を各 PC に1台ずつ接続します。仮想2台の表示に戻すには「USB 設定」→「仮想のみ」を選びます。両端末で緑の旗を押したら「無線待受中」とグループ番号を確認してください。赤い停止で受信処理が止まります。緑の旗で実行し、役割やグループは作品で指定します。近距離無線に個人情報を流さないでください。


自動保存と画面設定はV3専用です。旧版からは作品を.sb3で保存し、V3で開いてください。[操作と制約](docs/LEARNING_LAYOUTS.md)

独自の変更はAGPL-3.0-onlyで提供します。[第三者の表記](THIRD_PARTY_NOTICES.md)も参照してください。MicrosoftおよびMicro:bit Educational Foundationの公認製品ではありません。

**Development version / Chromebook testing — 開発版・Chromebook検証用**

Stretch3を基盤とした Blocks ⇄ Script 学習環境です。ブロックとBlock2Script Scriptは同じVMを編集します。一般JavaScript実行環境ではありません。

Chromebook検証用：[GitHub Pages](https://playa2021git.github.io/block2script-v3/) ／ [ソース](https://github.com/playa2021git/block2script-v3)

Scratch FoundationおよびMITの公式製品・公認製品ではありません。Scratch、Stretch3などの名称・商標は各権利者に帰属します。上流著作権表示を維持し、初期スプライトは独自のBlock2Botです。

## 基本操作と保存

1. ブロックを編集するとScriptが表示されます。AI用仕様はコピー／JSON保存できます。外部AIへの直接接続はありません。
2. Scriptを貼り「検証」で対象・ブロック数を確認してから「Scratchへ反映」。緑の旗で実行します。
3. コード内の不足する変数・リストは「検証」で作成予定を表示し、「Scratchへ反映」で自動作成します。既存の値・内容は保持し、通常は現在のスプライト用として作成します。同名のスプライト用・全体用が競合する場合は、使うものを選んだブロックからScriptを取り出してください。
4. 「コード反映を戻す」は最大30件。先生・開発モードの自動反映は明示的に選択します。
5. .sb3の読込・保存はScratchの「ファイル」、拡張追加は左下の標準ボタンを使います。.sb3は反映済み作品、.b2sは現在のスプライトのScriptを保存。未反映の草稿は.sb3に含まれません。
6. ブロックを選択すると対応するScript範囲が、Scriptをクリックすると対応ブロックが強調されます。未反映コードの編集中はハイライトを解除します。

Script欄は2,000行の貼り付け・検証を自動テストしています。貼り付け後に行数・文字数を確認できます。「コードを開く」ではB2S ScriptのUTF-8ファイルを読み込めます。検証上限は150万文字と、シャドーブロックを含む6,000ブロックです。

未反映コードは.sb3に入りません。IndexedDBは作品と草稿をこのブラウザー・このアドレスに10世代保存し「復旧」で戻せます。別端末への移動にはファイル保存が必要です。外部モデル本体・ML2Scratch学習データ・実機状態は.sb3外です。作品と全草稿の追加パッケージは未実装。

## 拡張・対応状況

公開版：micro:bit More、ML2Scratch、PoseNet2Scratch、TM2Scratch、Speech2Scratch。標準のペン・音楽・音声合成・翻訳の代表命令も確認しています。

**Camera Selector is temporarily excluded from the public build.** 固定上流ソースのライセンス宣言を確認できないため、公開ソース・ビルド・一覧から除外します。

V2 における2026-10-05の利用者によるChromebook実機検証では、翻訳・カメラ・ML2Scratch学習と処理・TMモデルロード・PoseNet人数/鼻位置が成功。micro:bit More・マイク・音声認識・合成音声も実機成功の報告があります。代表ブロックの往復・保存再読込や実機結果は、全命令・全端末での動作保証ではありません。

## ブラウザー権限と通信

空の作品の起動だけでは機器権限を要求しません。カメラ拡張の追加・その拡張を含む作品の読込・ビデオ入ブロックでカメラを要求する場合があります。マイク認識は開始ブロック、V3 の micro:bit は USB 接続時に Web Serial の許可を求めます。授業前診断はAPI等の基本確認で、実機やサービス到達性の保証ではありません。学校管理ポリシーで禁止された機能は利用できません。

[通信依存](docs/NETWORK_DEPENDENCIES.md)と[Chromebook検証表](docs/CHROMEBOOK_TEST.md)を確認してください。

## 再現ビルド

Node.js 22（22.12以降）、npm、tar。固定版はルート/build-supportのlockfileとscripts/upstream-lock.jsonで管理。GUIは既存lockfileと同じ旧peer依存解決（--legacy-peer-deps）を使用し、依存の全面更新は行いません。

~~~sh
npm ci --legacy-peer-deps
npm run setup:upstream
npm run setup:gui
npm test
npm run build:pages
~~~

pages-distは/block2script-v3/配下用。Camera Selectorは取得しません。既存ローカル版はnpm run build:stretch3、npm run build、start.cmdで起動します。

## 制限・報告・ライセンス

全opcode/mutation/引数型、独自ブロック、高負荷ループ、40台同時利用、学校フィルタ等は未検証です。[GitHub Issues](https://github.com/playa2021git/block2script-v3/issues)には再現手順、ブラウザー、版を記載し、資格情報や生徒個人情報を投稿しないでください。

既存[LICENSE](LICENSE)（AGPL-3.0）を維持。第三者には各自の条件が適用されます。[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)に出典・固定版・著作権・条件を記載。サイトの使い方から対応ソースとライセンスへアクセスできます。

旧開発記録はローカル版の履歴です。公開版のCamera Selector対応を意味しません。

## 商標相談・公開準備

独立したB2Sブランドと非公式表示を使用。許可相談中の公開設定では特定のScratch商標キャラクターを新規選択ライブラリーから一時非表示にします。既存sb3のキャラクターは置換しません。第三者拡張の正式名称とOSS attributionは保持します。許可・公認を取得したとは扱いません。

[素材棚卸し](docs/BRAND_ASSET_INVENTORY.md)、[申請準備](docs/SCRATCH_PERMISSION_READINESS_2026-10-05.md)、[通信依存](docs/NETWORK_DEPENDENCIES.md)、[スクリーンショット手順](docs/permission-assets/README.md)を参照してください。

変数・リストの自動作成の設計、検証結果と公開時の確認事項は [docs/AUTO_CREATE_VARIABLES.md](docs/AUTO_CREATE_VARIABLES.md) を参照してください。
