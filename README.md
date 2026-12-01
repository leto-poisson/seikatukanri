# 生活ログ（iPhone・Windows 共通版）

1つのプログラムから **iPhone版（Expo Go／将来は正式アプリ）** と **Windows版（Webアプリ）** の両方を作る。
機能の追加・修正は1か所でよい。

```
App.tsx              画面の土台（タブ・＋ボタン・編集シート）
src/Screens.tsx      予定（円グラフ）・カレンダー・ToDo・設定の4画面
src/components/      円グラフ・カレンダー・編集シートなどの部品
src/lib/             データ・同期・繰り返し計算・通知・画像
   *.web.ts          Web版だけの処理（ファイル名の末尾で自動的に切り替わる）
public/              Web版のオフライン対応・ホーム画面用の設定
server/  infra/      同期サーバー（AWS Lambda）と、それを作るTerraform
.github/workflows/   GitHubに上げると、Web版を自動で公開する設定
```

## iPhone と Windows の違い
| | iPhone（Expo Go） | Windows（Web版） |
|---|---|---|
| リマインド | **アプリを閉じていても鳴る**（端末に予約） | アプリを開いている間だけ鳴る |
| 画像の保存先 | 端末内 → 同期時にS3 | ブラウザ内 → 同期時にS3 |
| 「標準カレンダーに登録」 | 不要なので非表示 | あり |
| バックアップ（ファイル） | 同期で代用 | あり |

---

## A. はじめての準備（Windowsで1回だけ）
1. **Node.js（LTS版）** を https://nodejs.org からインストール
2. **GitHub Desktop** を https://desktop.github.com からインストールし、GitHubアカウントでログイン
3. zipを右クリック →「すべて展開」→ できたフォルダを `ドキュメント\seikatsu-app` に置く
4. そのフォルダでターミナル（PowerShell）を開き、次を実行する
   ```
   npm install
   ```

## B. GitHubに置いて、Windows版を公開する
前に作った `seikatsu` リポジトリを、この新しい中身に置き換える。**同じURLのままなので、Windows版のデータはそのまま引き継がれる**（保存の形式を揃えてある）。

1. GitHub Desktop →「File」→「Clone repository」→ `seikatsu` を選んでクローンする
2. クローンしたフォルダの中身を**全部消し**、このプロジェクトの中身（`node_modules` 以外）をコピーする
3. GitHub Desktop に変更一覧が出る → 左下の Summary に「React版に移行」と書く →「Commit to main」→「Push origin」
4. github.com で `seikatsu` →「Settings」→「Pages」→ **Source を「GitHub Actions」に変える**
5. 「Actions」タブで緑のチェックが付いたら完了（3〜5分）。URLは前と同じ `https://ユーザー名.github.io/seikatsu/`

※リポジトリ名を `seikatsu` 以外にした場合も、自動でそのパスに合わせて組み立てる。

## C. iPhoneで動かす（Expo Go・無料）
1. iPhoneの App Store で **「Expo Go」** をインストール
2. パソコンでプロジェクトのフォルダを開き、ターミナルで
   ```
   npx expo start
   ```
3. 画面に出たQRコードを **iPhoneのカメラ** で読み取る → Expo Go で開く
4. 初回に「通知を許可」を押す（設定タブからも許可できる）
5. 設定タブで、同期のサーバーURLと合言葉を入れる → Windows版とデータが揃う

- パソコンとiPhoneは**同じWi-Fi**につなぐ。つながらない場合は `npx expo start --tunnel`
- 一度開けば、パソコンを閉じても予約済みのリマインドは鳴る

---

## D. 機能を更新するときの流れ
| 順番 | やること | コマンド・操作 |
|---|---|---|
| 1 | プログラムを直す（Claudeに頼む場合は、このフォルダのファイルを渡す） | — |
| 2 | 手元で確認する | `npx expo start` → iPhoneで確認／キーボードの `w` でパソコンのブラウザでも確認 |
| 3 | テストと型チェック | `npm test` と `npm run typecheck`（エラーが出たら直す） |
| 4 | GitHubに上げる | GitHub Desktop で Commit → Push |
| 5 | **Windows版**：自動で公開される | 3〜5分後、Edgeでアプリを開き直す（2回開くと確実に新しい版になる） |
| 6 | **iPhone版**：Expo Goで開き直す | 手順2の `npx expo start` 中なら、Expo Go を振る →「Reload」 |

### パソコンなしでiPhoneに更新を届けたい場合（EAS Update）
Expoのクラウドに新しい版を置き、iPhoneはそこから取ってくる方式。Expo公式によると、2026年5月以降、Expo GoでEAS Updateの版を開けるのは**自分が所有するプロジェクトだけ**（自分用ならこの条件は満たす）。
```
npm install --global eas-cli
eas login
eas update:configure
eas update --channel main --message "変更内容" --environment production
```
※Expo Goでこの方式を使う細かい設定は、SDKの版で変わることがある。最初の1回はうまくいくか確認すること（https://docs.expo.dev/eas-update/getting-started/）。

## E. 有料の開発者登録をしたら（正式アプリ化）
- `eas build -p ios` でクラウド上で組み立て、ホーム画面にアイコンのある普通のアプリとして入れられる
- ここで初めて、**ホーム画面のウィジェット**（Swiftで別に作る）や **App Store での配布** ができるようになる
- `app.json` の `ios.bundleIdentifier`（今は `com.example.seikatsulog`）を自分用に変える

---

## F. 同期サーバー（AWS）
前の版と同じサーバーを使う。手順は変わらない。
```
cd server && npm install && npm test && npm run build && cd ..
cd infra
copy terraform.tfvars.example terraform.tfvars   # 値を入れる（合言葉は32文字以上）
terraform init
terraform plan
terraform apply
terraform output api_url                         # → アプリの設定タブの「サーバーURL」
```
`infra/terraform.tfvars` の `allowed_origins` には `https://ユーザー名.github.io` を入れる。

## 手元でWeb版と同期を一緒に試す（AWS不要）
```
npx expo export -p web
node dev/local-server.mjs      # → http://localhost:8787 （サーバーURLも同じ、合言葉は画面に表示）
```

## 既知の制限
- Web版の通知はアプリを開いている間だけ（ブラウザの仕様）
- 同じToDoや予定を2台で同時に編集すると、後から保存した方が残る
- 同期は1人で使う前提（合言葉1つ）。他人に配る・販売する場合は、利用者ごとのアカウント機能が必要
