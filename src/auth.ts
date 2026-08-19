import * as fs from "fs";
import * as path from "path";
import * as http from "http";
import { URL } from "url";
import { OAuth2Client } from "google-auth-library";
import open from "open";

// Drive の中身を読み書きするための最小限のスコープ。
// drive.file: このアプリが作成/開いたファイルのみアクセス可能。
const SCOPES = ["https://www.googleapis.com/auth/drive.file"];

const CREDENTIALS_PATH = path.join(process.cwd(), "credentials.json");
const TOKEN_PATH = path.join(process.cwd(), "token.json");

interface InstalledCredentials {
  installed: {
    client_id: string;
    client_secret: string;
    redirect_uris: string[];
  };
}

function loadCredentials(): InstalledCredentials {
  if (!fs.existsSync(CREDENTIALS_PATH)) {
    throw new Error(
      `credentials.json が見つかりません: ${CREDENTIALS_PATH}\n` +
        "Google Cloud Console で OAuth クライアント ID (デスクトップアプリ) を作成し、" +
        "ダウンロードした JSON をこのファイル名で配置してください。詳細は README.md を参照してください。"
    );
  }
  return JSON.parse(fs.readFileSync(CREDENTIALS_PATH, "utf-8"));
}

const REDIRECT_PORT = 8765;

function createOAuthClient(): OAuth2Client {
  const { client_id, client_secret } = loadCredentials().installed;
  return new OAuth2Client(
    client_id,
    client_secret,
    `http://localhost:${REDIRECT_PORT}`
  );
}

/** ローカルの一時 HTTP サーバーでリダイレクトを受け取り、認可コードを取得する */
function getAuthCode(authUrl: string, redirectPort: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      if (!req.url) return;
      const url = new URL(req.url, `http://localhost:${redirectPort}`);
      const code = url.searchParams.get("code");
      const error = url.searchParams.get("error");

      if (error) {
        res.end("認証がキャンセルまたは拒否されました。このタブは閉じて構いません。");
        server.close();
        reject(new Error(`OAuth error: ${error}`));
        return;
      }
      if (code) {
        res.end("認証が完了しました。このタブは閉じて構いません。");
        server.close();
        resolve(code);
      }
    });

    server.listen(redirectPort, () => {
      open(authUrl).catch(() => {
        console.log("ブラウザを自動で開けませんでした。以下の URL を開いて認証してください:");
        console.log(authUrl);
      });
    });

    server.on("error", reject);
  });
}

/** 認証済みの OAuth2Client を取得する。未認証の場合はブラウザ認証フローを開始する。 */
export async function getAuthenticatedClient(): Promise<OAuth2Client> {
  const client = createOAuthClient();

  if (fs.existsSync(TOKEN_PATH)) {
    const token = JSON.parse(fs.readFileSync(TOKEN_PATH, "utf-8"));
    client.setCredentials(token);
    return client;
  }

  return login(client);
}

/** ブラウザ経由で新規にログインし、トークンを保存する */
export async function login(client?: OAuth2Client): Promise<OAuth2Client> {
  const oAuth2Client = client ?? createOAuthClient();

  const authUrl = oAuth2Client.generateAuthUrl({
    access_type: "offline",
    scope: SCOPES,
    prompt: "consent",
  });

  console.log("ブラウザで Google アカウントの認証を行ってください...");
  const code = await getAuthCode(authUrl, REDIRECT_PORT);
  const { tokens } = await oAuth2Client.getToken(code);
  oAuth2Client.setCredentials(tokens);

  fs.writeFileSync(TOKEN_PATH, JSON.stringify(tokens, null, 2));
  console.log(`トークンを保存しました: ${TOKEN_PATH}`);

  return oAuth2Client;
}

export function logout(): void {
  if (fs.existsSync(TOKEN_PATH)) {
    fs.unlinkSync(TOKEN_PATH);
    console.log("ログアウトしました（token.json を削除しました）。");
  } else {
    console.log("ログインしていません。");
  }
}
