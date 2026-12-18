# B2SV3 共通ファームウェア 1.0.0

micro:bit V2 を USB で接続し [B2SV3.hex](B2SV3.hex) を MICROBIT ドライブにコピーします。元のプログラムは上書きされます。全員が同じファイルを使い、作品はブラウザーで実行します。[接続と試験手順](../docs/V3_HARDWARE.md) も確認してください。

## 再ビルド

リポジトリのルートで以下を実行します。Node.js 22.24.0、npm 10 で確認。初回は npm と PXT のコンパイル済みランタイムの取得にネットワークが必要です。

~~~sh
cd firmware
npm ci --ignore-scripts --no-audit
npm run build
~~~

pxt-microbit 9.1.3 と固定した推移依存を使用。build.mjs は install と build を実行し、built/codal.json のターゲットと Bluetooth 無効設定、Universal HEX 内の V2 ヘッダ、長さ・チェックサム・終端を検査して配布用ファイルを更新します。受け渡し時は SHA-256 を記録します。ビルド後は実機で改めて確認してください。

- [ファームウェアソース](main.ts) と [USB 仕様](PROTOCOL.md)
- [MakeCode のライセンス](MakeCode-LICENSE.txt)、[Mini Scales のライセンス](MiniScales-LICENSE.txt)、[第三者表記](../THIRD_PARTY_NOTICES.md)
