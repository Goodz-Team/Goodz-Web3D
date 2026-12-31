<div align="center">

# ✨ GoodZ Web3D

**手の中で傾けるように、グッズやコレクションカードをブラウザーで楽しめるオープンソースの WebGL レンダリングエンジンです。**

**▶ [ブラウザーで試す（日本語）](https://web3d.goodz.ai/ja/)**

[English](./README.md) | [简体中文](./README.zh-CN.md) | **日本語**

[Apache-2.0](./LICENSE) ・ [Babylon.js](https://www.babylonjs.com/) ・ [TypeScript](https://www.typescriptlang.org/) ・ [Vite](https://vite.dev/) ・ [Node.js](https://nodejs.org/)

</div>

---

## 3D デモ

デモでグッズをドラッグすると、傾きに合わせて光が動きます。缶バッジならピンが落とす影、アクリルなら縁からのぞく裏面の絵柄にも注目してください。各カテゴリの見どころは[対応カテゴリ](#対応カテゴリ)にまとめました。

## GoodZ Web3D の特徴

印刷面を傾けると、箔だけが光ったり、絵柄の奥から模様が浮かんだりします。GoodZ Web3D は Babylon.js、TypeScript、独自の GLSL シェーダーを使い、こうした加工の違いをリニア色空間で再現します。

- **カード**ではホログラム、部分ニス、箔押し、透明コート、微細なプリズムによる屈折、二重のフレネル反射を重ねます。
- **缶バッジ**では表のラメや箔と、裏の金属のヘアラインやピンの影を描き分けます。
- **フォト風カード**では紙の細かな凹凸に金箔や銀箔が映えます。
- **アクリルグッズ**では透明な板の厚み、面取りした縁の輝き、両面印刷の重なりが見えます。

閲覧者はパソコンやスマートフォンのブラウザーでそのまま操作できます。

## ダウンロードと起動

### 必要なもの

Node.js 22.12.0 以上（CI は 24）と同梱の npm を使います。ZIP で取得する場合は Git がなくても始められます。

### 1. ソースを取得する

```bash
git clone https://github.com/Goodz-Team/Goodz-Web3D.git
cd Goodz-Web3D
```

[GitHub](https://github.com/Goodz-Team/Goodz-Web3D) の **Code → Download ZIP** から取得した場合は、展開したフォルダーでターミナルを開きます。

### 2. 依存パッケージを準備する

```bash
npm ci
```

### 3. 開発サーバーを起動する

```bash
npm run dev
```

- `http://localhost:5173/` でデモを開きます。英語は `?lang=en`、中国語は `?lang=zh` で指定できます。
- `http://localhost:5173/embed-demo.html` では、バックエンドを用意せずにプリセットを選び、`cardDetail` の JSON を編集できます。回転や背景の透過を試したり、PNG 画像やアルファマスクを書き出したりできます。

### 4. ビルドと動作確認

```bash
npm run build             # デモと埋め込み用の ES モジュールを生成
npm run preview           # http://localhost:4173/ でビルド結果を確認
npm run typecheck         # TypeScript の型検査
npm run lint              # ESLint
npm run check             # 型検査と ESLint
npm test                  # src/ の単体テスト
npm run ci                # 検査、テスト、ビルド
npm run docs:debug:check  # デバッグ用 URL パラメーターの記載を確認
```

どちらのサーバーも初期設定ではローカル接続のみを受け付けます。信頼できるネットワーク内でスマートフォンから確認する場合に限り、`npm run dev -- --host` またはビルド後に `npm run preview -- --host` を実行し、Vite が表示するネットワーク用 URL を開きます。

静的サイトとして配信する場合は、素材の利用条件を確認してから `dist/` の内容を配置します。

## 対応カテゴリ

カタログを先に読み込み、選んだカテゴリの描画処理を `import()` で読み込みます。ここでは10種類を例に挙げます。全カテゴリは末尾の[詳細](#詳細)をご覧ください。

| カテゴリ | ID | 見どころ | シェーダー |
| --- | --- | --- | --- |
| 缶バッジ | `batchi` | 金属の光沢、ラメ、部分箔、ピンの影 | `CardBag` |
| オリジナル缶バッジ | `ugc-badge` | 自分の絵柄とフィルムの組み合わせ | `CardBag` |
| フォト風カード | `instant_film` | 紙の質感と金・銀の箔押し | `CardBag` |
| アクリルチャーム | `acrylic` | 屈折、両面印刷、金属リング | `Glass`、`Sticker`、`CardBag` |
| アクリルスタンド | `acrylic_stand` | 切り抜いた本体と台座への映り込み | `Glass`、`Sticker` |
| アクリルブロック | `acrylic_block` | 厚みのある板の側面を通る光（縦型・横型） | `Glass`、`Sticker` |
| コレクションカード | `card` | ニス、箔、屈折などを重ねる24段階の処理 | `Card`、`CardBag` |
| オリジナルカード | `ugc-card` | 表裏の絵柄と加工マスク | `CardBag`、`Card_Lit` |
| [レンチキュラーカード](./src/categories/lenticular-card/README.md) | `lenticular_card` | 75 LPI の縦型は 2～4 種類、横型は 2 種類の絵柄を切り替え | `Lenticular` |
| ブラインドパック | `physical` | 表裏の金属光沢と貼り替えられるシール | `CardBag` |

各カテゴリのサンプルは `public/assets/demo/` にあります。[デモ素材の利用条件](#ライセンスとデモ素材)もご確認ください。

## 描画と実装のポイント

### 1. リニア色空間で描画

テクスチャのデコードから箔の反射光の合成、環境反射、トーンマッピングまでをリニア色空間で処理します。EXR 反射プローブの先読みと段階的なフィルタリング、リアルタイムの影、ブルームや色調の調整にも対応します。

### 2. 独自の GLSL シェーダー

- `CardBag`（`src/cardbag/`）は金属、ラメ、箔押し、キューブマップを使った反射を担当します。
- `Card`（`src/card/`）はライトに依存せず、箔やニス、コート、屈折を重ねます。
- `Card_Lit`（`src/categories/ugc-card/cardLit/`）は複数の加工マップを `sampler2DArray` にまとめ、WebGL 2 のテクスチャユニットを節約します。
- `Glass` と `Sticker`（`src/categories/acrylic/`）は奥の印刷面を `RenderTargetTexture` に描き、透明な板ごしの屈折を表現します。

### 3. 埋め込み用 SDK

ES モジュールと iframe を利用できます。画像 URL を含む `cardDetail` を直接渡すか、`/api/card-detail` や `/api/ugc-detail` に接続します。`preload()` と2枚のキャンバスで切り替えを滑らかにし、`setDisplayRegion()` で表示領域を指定できます。モバイル向けにピクセル比の制限、WebGL コンテキストの復旧、iOS WebKit 向けのバッファーやテクスチャの保護処理を備えています。

## 埋め込みの例

ビルド後の `dist/` 直下に HTML ファイルを作り、自分で用意した正方形の画像を同じ階層に `badge-front.webp` として置きます。

```html
<div id="viewer" style="width: 480px; height: 480px;"></div>
<script type="module">
  import { mountGoodzViewer } from "./embed/goodz-viewer.es.js";

  const front = new URL("./badge-front.webp", location.href).href;
  const viewer = await mountGoodzViewer({
    container: document.getElementById("viewer"),
    cardDetail: {
      card: {
        id: 1,
        type: "ugc-badge",
        name: "オリジナル缶バッジ",
        base_img_ui: front,
        main_texture: front,
        main_texture_back: null
      },
      materials: {
        id: "badge-001",
        Front: ["Mat_BadgeLaserFilm_001"],
        Middle: [],
        Back: [],
        Main: [],
        Front_DisplayCase: [],
        Middle_DisplayCase: [],
        Back_DisplayCase: []
      }
    },
    transparentBackground: true
  });

  viewer.setRotation(25, -10, { animate: true });
  // 現在の角度は viewer.getRotation() で取得
  // const png = await viewer.getDisplayRegionScreenshot?.();
  // const mask = await viewer.getDisplayRegionAlphaMap?.();
  // 使い終わったら viewer.dispose() を呼ぶ
</script>
```

iframe では `dist/embed.html` を配信し、`cardId` または `ugcId`、`apiBaseUrl`、`v` または `assetVersion`、`pixelRatio`、`preview=1`、`transparentBackground=true`、`showSparkleToggle=1`、`regionWidth`、`regionCenterX`、`regionCenterY` を必要に応じて指定します。

### レンチキュラーカードの作り方

縦型は `type` を `lenticular_card`、`lens_lpi` を数値の `75` に設定します。正面の画像を `main_texture` に、追加の画像を `frame_textures` に指定します。合計枚数に応じて両面共通の印刷用画像が自動で作られます。画像はすべて同じサイズにそろえ、長辺は **2048 px** 以内に収めてください。推奨サイズは **1270 × 1760 px** です。

[2 枚の例](http://localhost:5173/embed-demo.html?lang=ja&preset=demo-apet-75-print)では、左右どちらにドラッグしても 2 枚目が見えます。[3 枚の例](http://localhost:5173/embed-demo.html?lang=ja&preset=demo-cats-three)では右にドラッグすると 2 枚目、左にドラッグすると 3 枚目が見えます。[4 枚の例](http://localhost:5173/embed-demo.html?lang=ja&preset=demo-cats-four)では、左右どちらかにさらに傾けると 4 枚目が見えます。`lens_lpi` を省略すると横型になり、追加画像は先頭の 1 枚だけ使います。

## ディレクトリ構成

```text
Goodz-Web3D/
├── docs/                 # 詳細とデモ画像
├── public/               # embed.html、embed-demo.html、モデルとテクスチャ
├── src/
│   ├── app/              # デモ画面とハッシュルーター
│   ├── cardbag/           # 金属、ラメ、箔押しの描画
│   ├── card/              # カードの加工表現
│   ├── categories/        # カタログ、シーン設定、ビューアー
│   ├── config/            # 実行時の設定と配信元
│   ├── debug/             # ログと読み込み時間の記録
│   ├── embed/             # 埋め込み用 SDK
│   ├── platform/          # WebGL、画像読み込み、端末ごとの制限
│   ├── rendering/         # 環境反射、影、後処理
│   └── runtime/           # 回転操作、表示領域、画像の書き出し
├── scripts/              # 開発用ツール
└── .github/workflows/    # GitHub Actions
```

各モジュールの説明は該当ディレクトリの README にあります。デバッグ用の URL パラメーターは [src/debug/README.md](./src/debug/README.md) を参照してください。

## ライセンスとデモ素材

- ソースコード、シェーダー、スクリプト、ドキュメントには [Apache License 2.0](./LICENSE) が適用されます。
- デモのイラスト、テクスチャ、サンプルモデル、`docs/media/` の紹介画像、ブランド名や商標の権利は各権利者に帰属します。これらは本リポジトリのデモ専用です。商用利用や再配布の際は自分の素材に差し替えてください。詳しくは [NOTICE](./NOTICE) をご覧ください。
- GoodZ Web3D は独立したプロジェクトです。Web3D Consortium との提携関係はなく、同団体の推薦も受けていません。

## 詳細

全カテゴリの一覧と缶バッジのフィルム比較は、[詳細](./docs/details.md)にまとめました。
