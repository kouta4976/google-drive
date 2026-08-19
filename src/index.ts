#!/usr/bin/env node
import { Command } from "commander";
import * as path from "path";
import { getAuthenticatedClient, login, logout } from "./auth";
import {
  getDriveClient,
  listFiles,
  uploadFile,
  downloadFile,
  createFolder,
  trashFile,
  isFolder,
  formatBytes,
  DriveFile,
} from "./drive";

const program = new Command();

program
  .name("gdrive")
  .description("Google Drive API と連携する CLI ツール")
  .version("1.0.0");

program
  .command("login")
  .description("Google アカウントで認証する")
  .action(async () => {
    await login();
  });

program
  .command("logout")
  .description("保存済みの認証トークンを削除する")
  .action(() => {
    logout();
  });

program
  .command("ls")
  .description("ファイル/フォルダの一覧を表示する")
  .option("-p, --parent <folderId>", "指定フォルダ内の一覧を表示")
  .action(async (opts) => {
    const auth = await getAuthenticatedClient();
    const drive = getDriveClient(auth);
    const files = await listFiles(drive, { parentId: opts.parent });
    printFileTable(files);
  });

program
  .command("search <query>")
  .description("ファイル名でファイルを検索する")
  .action(async (query: string) => {
    const auth = await getAuthenticatedClient();
    const drive = getDriveClient(auth);
    const files = await listFiles(drive, { query });
    printFileTable(files);
  });

program
  .command("upload <filePath>")
  .description("ローカルファイルを Google Drive にアップロードする")
  .option("-p, --parent <folderId>", "アップロード先フォルダの ID")
  .option("-n, --name <name>", "Drive 上でのファイル名（省略時は元のファイル名）")
  .action(async (filePath: string, opts) => {
    const auth = await getAuthenticatedClient();
    const drive = getDriveClient(auth);
    const file = await uploadFile(drive, filePath, {
      parentId: opts.parent,
      name: opts.name,
    });
    console.log(`アップロード完了: ${file.name} (id: ${file.id})`);
  });

program
  .command("download <fileId>")
  .description("Google Drive のファイルをローカルにダウンロードする")
  .option("-o, --output <path>", "保存先パス（省略時はカレントディレクトリ）")
  .action(async (fileId: string, opts) => {
    const auth = await getAuthenticatedClient();
    const drive = getDriveClient(auth);
    const meta = await drive.files.get({ fileId, fields: "name" });
    const destPath = opts.output ?? path.join(process.cwd(), meta.data.name ?? fileId);
    await downloadFile(drive, fileId, destPath);
    console.log(`ダウンロード完了: ${destPath}`);
  });

program
  .command("mkdir <name>")
  .description("フォルダを作成する")
  .option("-p, --parent <folderId>", "作成先の親フォルダ ID")
  .action(async (name: string, opts) => {
    const auth = await getAuthenticatedClient();
    const drive = getDriveClient(auth);
    const folder = await createFolder(drive, name, opts.parent);
    console.log(`フォルダを作成しました: ${folder.name} (id: ${folder.id})`);
  });

program
  .command("rm <fileId>")
  .description("ファイル/フォルダをゴミ箱に移動する")
  .action(async (fileId: string) => {
    const auth = await getAuthenticatedClient();
    const drive = getDriveClient(auth);
    await trashFile(drive, fileId);
    console.log(`ゴミ箱に移動しました: ${fileId}`);
  });

function printFileTable(files: DriveFile[]): void {
  if (files.length === 0) {
    console.log("該当するファイルはありません。");
    return;
  }
  for (const file of files) {
    const type = isFolder(file) ? "[DIR] " : "      ";
    const size = isFolder(file) ? "-" : formatBytes(file.size);
    console.log(`${type}${file.id}  ${size.padStart(8)}  ${file.name}`);
  }
}

program.parseAsync(process.argv).catch((err) => {
  console.error(`エラー: ${err.message}`);
  process.exit(1);
});
