# B2SV3 共通ファームウェア 1.0.3

micro:bit V2 を USB で接続し [B2SV3.hex](B2SV3.hex) を MICROBIT ドライブにコピーします。元のプログラムは上書きされます。全員が同じファイルを使い、作品はブラウザーで実行します。[接続と試験手順](../docs/V3_HARDWARE.md) も確認してください。

## 再ビルド

リポジトリのルートで以下を実行します。Node.js 24、npm 11 を推奨します。22.24.0 と npm 10 でも同一の HEX を確認しました。初回は npm と PXT のコンパイル済みランタイムの取得にネットワークが必要です。

~~~sh
cd firmware
npm ci --legacy-peer-deps --ignore-scripts --no-audit
npm run build
~~~

pxt-microbit 9.1.3 と固定した推移依存を使用。build.mjs は install と build を実行し、built/codal.json のターゲットと Bluetooth 無効設定、Universal HEX 内の V2 ヘッダ、長さ・チェックサム・終端を検査して配布用ファイルを更新します。受け渡し時は SHA-256 を記録します。ビルド後は実機で改めて確認してください。

- [ファームウェアソース](main.ts) と [USB 仕様](PROTOCOL.md)
- [MakeCode のライセンス](MakeCode-LICENSE.txt)、[Mini Scales のライセンス](MiniScales-LICENSE.txt)、[第三者表記](../THIRD_PARTY_NOTICES.md)

1.0.2 では 5×5 の表示を上下まとめて更新し、英数字を連続スクロールします。P0 等の 0% と 100% は LOW と HIGH、中間は PWM です。音声は V2 の内蔵スピーカーに出し、エッジ端子に出しません。「USB 設定」に基板が処理した出力命令の履歴が出ます。1.0.1 以前の基板は一度だけ更新してください。

1.0.3 は無線フレームを最大29バイトに収め、受信キューを定期確認します。USB に基板側のグループ・送信強度・送受信件数・電波強度を返します。両方の基板を更新してください。

1.0.3 の SHA-256 は `e4ca5be8e067ccac6bd42b1d7a2e4db38f70879eacd12f4b32542acec420bc88` です。

[CODAL](CODAL-LICENSE.txt) と [nRF5](nRF5-LICENCE.txt) の表示も保持してください。HEX は Nordic 製 IC 搭載の micro:bit V2 用です。
