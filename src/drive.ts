import * as fs from "fs";
import * as path from "path";
import { google, drive_v3 } from "googleapis";
import { OAuth2Client } from "google-auth-library";
import * as mime from "mime-types";

export function getDriveClient(auth: OAuth2Client): drive_v3.Drive {
  return google.drive({ version: "v3", auth });
}

export interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
}

const FOLDER_MIME_TYPE = "application/vnd.google-apps.folder";

/** フォルダ内、または検索クエリに一致するファイル一覧を取得する */
export async function listFiles(
  drive: drive_v3.Drive,
  options: { parentId?: string; query?: string } = {}
): Promise<DriveFile[]> {
  const clauses: string[] = ["trashed = false"];
  if (options.parentId) {
    clauses.push(`'${options.parentId}' in parents`);
  }
  if (options.query) {
    const escaped = options.query.replace(/'/g, "\\'");
    clauses.push(`name contains '${escaped}'`);
  }

  const res = await drive.files.list({
    q: clauses.join(" and "),
    fields: "files(id, name, mimeType, size, modifiedTime)",
    orderBy: "folder,name",
    pageSize: 100,
  });

  return (res.data.files ?? []) as DriveFile[];
}

/** ローカルファイルを Google Drive にアップロードする */
export async function uploadFile(
  drive: drive_v3.Drive,
  filePath: string,
  options: { parentId?: string; name?: string } = {}
): Promise<DriveFile> {
  if (!fs.existsSync(filePath)) {
    throw new Error(`ファイルが見つかりません: ${filePath}`);
  }

  const name = options.name ?? path.basename(filePath);
  const mimeType = mime.lookup(filePath) || "application/octet-stream";

  const res = await drive.files.create({
    requestBody: {
      name,
      parents: options.parentId ? [options.parentId] : undefined,
    },
    media: {
      mimeType,
      body: fs.createReadStream(filePath),
    },
    fields: "id, name, mimeType, size, modifiedTime",
  });

  return res.data as DriveFile;
}

/** Google Drive 上のファイルをローカルにダウンロードする */
export async function downloadFile(
  drive: drive_v3.Drive,
  fileId: string,
  destPath: string
): Promise<void> {
  const res = await drive.files.get(
    { fileId, alt: "media" },
    { responseType: "stream" }
  );

  await new Promise<void>((resolve, reject) => {
    const dest = fs.createWriteStream(destPath);
    (res.data as NodeJS.ReadableStream)
      .on("end", resolve)
      .on("error", reject)
      .pipe(dest);
  });
}

/** フォルダを作成する */
export async function createFolder(
  drive: drive_v3.Drive,
  name: string,
  parentId?: string
): Promise<DriveFile> {
  const res = await drive.files.create({
    requestBody: {
      name,
      mimeType: FOLDER_MIME_TYPE,
      parents: parentId ? [parentId] : undefined,
    },
    fields: "id, name, mimeType",
  });

  return res.data as DriveFile;
}

/** ファイル/フォルダをゴミ箱に移動する */
export async function trashFile(
  drive: drive_v3.Drive,
  fileId: string
): Promise<void> {
  await drive.files.update({
    fileId,
    requestBody: { trashed: true },
  });
}

export function isFolder(file: DriveFile): boolean {
  return file.mimeType === FOLDER_MIME_TYPE;
}

export function formatBytes(size?: string): string {
  if (!size) return "-";
  const bytes = Number(size);
  if (Number.isNaN(bytes)) return "-";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex++;
  }
  return `${value.toFixed(unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}
