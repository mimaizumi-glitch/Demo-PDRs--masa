# Route Override Permissions — Discovery Prototype

TechWare の IT 管理者が、Admin Panel 内で「オペレーターのルート上書き権限」設定を
迷わず見つけ、ロール別に理解・設定できるようにするための **UI 発見性改善プロトタイプ** です。

- 元 PRD: 「PRD: ルート上書き権限の導線改善」（承認済み）
- 関連 Jira スコープ: ROBO-2756（本プロトタイプはその中の *UI 発見性改善* を切り出した範囲）

> これは静的なクリック可能モックです。実データ・API には接続していません。

## 見方（動かし方）

ビルド不要・外部依存なし。次のいずれかで開きます。

- `prototype/index.html` をブラウザで直接開く、または
- 静的サーバで配信: `cd prototype && python3 -m http.server 8000` → http://localhost:8000

左ナビでビューを切り替えられます。

## 画面構成

| ビュー | 内容 |
| --- | --- |
| **Dashboard** | Admin Panel ホーム。Route Override Permissions への発見カード（NEW 導線） |
| **Route Override Permissions** | 関係説明パネル ＋ ロール別上書き操作マトリクス ＋ ヘルプ ＋ チェックリスト |
| **Operator Roles**（従来の場所） | Fleet Management 配下の従来導線。相互リンク ＋ ロール階層ラベル |
| **My Permissions**（Operator App preview） | オペレーター向けのロール階層/権限表示（Could） |

## PRD 要件との対応（§7）

- **Must① 明確な導線**: 左ナビ最上位 `Access & Permissions > Route Override Permissions`（NEW バッジ）＋ Dashboard の発見カードの 2 経路。
- **Must② 関係の明示**: 「従来の `Fleet Management > Operator Roles` と同じ権限を、より見つけやすい入口から扱う」旨の関係パネルと相互リンク。
- **Must③ ロール別上書き操作の一覧**: 行=ロール（Admin/Fleet Manager/Operator/Viewer）× 列=上書き操作（ルート再割当/一時的な上書き/緊急停止の解除/ゾーン境界の上書き/スケジュール上書き）のマトリクス。セルは 許可/承認要/不可 を切替表示。
- **Must④ 既存互換**: 実データ非接続。既存ロール階層を前提に表示するのみで、権限モデル・データ構造は変更しない。
- **Should**: オンボーディング用ヘルプテキスト、セットアップ チェックリスト（進捗バー付き）。
- **Could**: Operator App 側のロール階層ラベル表示。

## 非目標（このプロトタイプの対象外）

- ルート上書き権限モデル全体の再設計
- 監査ログ / コンプライアンス要件
- Operator 実行画面全体のリデザイン
- TechWare 以外向けの汎用権限 UX の確定

## プレースホルダ（実仕様での差し替えが必要）

以下は**レビュー用のデモ値**です。実際の権限モデル（ROBO-2756）が確定したら差し替えてください。
定義は `assets/app.js` 冒頭の `ROLES` / `OPERATIONS` / `MATRIX` に集約しています。

- ロール名と階層ラベル（Admin=L1 / Fleet Manager=L2 / Operator=L3 / Viewer=L4）
- 上書き操作の種類（5 項目）
- 各ロールの許可状態（許可 / 承認要 / 不可）

## ファイル

```
prototype/
├── index.html          # Admin Panel モック（全ビュー）
├── assets/
│   ├── styles.css      # 自己完結スタイル
│   └── app.js          # ビュー切替・マトリクス描画・チェックリスト（UI のみ・非永続）
└── README.md           # 本ファイル
```
