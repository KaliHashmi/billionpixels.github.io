import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { COLLECTIONS } from '../data/persistence';
import { AppState } from '../domain/types';
import { notify } from '../ui/dialog';

import { toBase64 } from '../domain/branding';
import { DownloadDeclined, htmlToPdfBlob, imageToDataUri, printHtmlOnWeb, saveFileOnWeb } from './webFiles';

/** Shown when a browser view cannot save files at all. */
function webUnavailable() {
  notify('PDF / Print / Export', 'Downloads are not available in this browser view. They work in the iPhone and Android app.\nالتنزيل غير متاح في هذا المتصفح، وهو متاح في تطبيق آيفون وأندرويد.');
}

async function saveOnWeb(filename: string, data: string | Blob, mimeType: string): Promise<void> {
  try {
    if (!(await saveFileOnWeb(filename, data, mimeType))) webUnavailable();
  } catch (e) {
    if (!(e instanceof DownloadDeclined)) throw e;
  }
}

function pdfName(filename: string) {
  return filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
}

/** Save a text file and open the system share sheet (email, Drive, Files…). */
export async function shareTextFile(filename: string, content: string, mimeType: string): Promise<void> {
  if (Platform.OS === 'web') {
    // A byte-order mark lets Excel open UTF-8 (Arabic) CSV files correctly.
    await saveOnWeb(filename, mimeType === 'text/csv' ? `\uFEFF${content}` : content, mimeType);
    return;
  }
  const file = new File(Paths.cache, filename);
  await file.write(content);
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: filename });
}

export async function sharePdf(html: string, filename: string): Promise<void> {
  if (Platform.OS === 'web') {
    await saveOnWeb(pdfName(filename), await htmlToPdfBlob(html), 'application/pdf');
    return;
  }
  const { uri } = await Print.printToFileAsync({ html });
  const target = new File(Paths.cache, pdfName(filename));
  if (target.exists) target.delete();
  await new File(uri).move(target);
  await Sharing.shareAsync(target.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: filename });
}

export async function printHtml(html: string, filename = 'Document'): Promise<void> {
  // Embedded previews (iframes) cannot open the print dialog: hand over a PDF to print instead.
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.top !== window.self) {
    await sharePdf(html, filename);
    return;
  }
  // expo-print on the web prints the whole app screen, so the browser prints the document itself.
  if (Platform.OS === 'web') {
    await printHtmlOnWeb(html);
    return;
  }
  await Print.printAsync({ html });
}

/** Let the user pick a text file (JSON backup, CSV statement). Returns null if cancelled. */
export async function pickTextFile(types: string[]): Promise<string | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: types, copyToCacheDirectory: true });
  if (res.canceled || !res.assets.length) return null;
  const asset = res.assets[0];
  if (Platform.OS === 'web') {
    if (asset.file) return asset.file.text();
    return (await fetch(asset.uri)).text();
  }
  return new File(asset.uri).text();
}

/** Let the user pick a PNG/JPG and return it as a data URI. Returns null if cancelled. */
export async function pickImage(): Promise<string | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['image/png', 'image/jpeg'], copyToCacheDirectory: true });
  if (res.canceled || !res.assets.length) return null;
  const asset = res.assets[0];
  if (Platform.OS === 'web') return imageToDataUri(asset.file ?? (await (await fetch(asset.uri)).blob()));
  if ((asset.size ?? 0) > 1_500_000) throw new Error('The image is too large. Use a PNG or JPG under 1.5 MB.');
  const bytes = new Uint8Array(await new File(asset.uri).arrayBuffer());
  const mime = asset.mimeType === 'image/jpeg' || /\.jpe?g$/i.test(asset.name) ? 'image/jpeg' : 'image/png';
  return `data:${mime};base64,${toBase64(bytes)}`;
}

const MAX_DOCUMENT_BYTES = 10_000_000;

/** Let the user pick one or more PDFs, JPGs or PNGs of purchase documents, returned as data URIs. Empty if cancelled. */
export async function pickDocumentFiles(): Promise<{ dataUri: string; mimeType: string }[]> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*'], copyToCacheDirectory: true, multiple: true });
  if (res.canceled || !res.assets.length) return [];
  const out: { dataUri: string; mimeType: string }[] = [];
  for (const asset of res.assets) {
    const mimeType = asset.mimeType === 'application/pdf' || /\.pdf$/i.test(asset.name) ? 'application/pdf' : asset.mimeType?.startsWith('image/') ? asset.mimeType : /\.png$/i.test(asset.name) ? 'image/png' : 'image/jpeg';
    if ((asset.size ?? 0) > MAX_DOCUMENT_BYTES) throw new Error('The file is too large. Use a PDF or photo under 10 MB.');
    const data = Platform.OS === 'web' ? new Uint8Array(await (asset.file ?? (await (await fetch(asset.uri)).blob())).arrayBuffer()) : new Uint8Array(await new File(asset.uri).arrayBuffer());
    out.push({ dataUri: `data:${mimeType};base64,${toBase64(data)}`, mimeType });
  }
  return out;
}

/** Longest side of a stored receipt photo. The web preview keeps the books in browser storage, so it keeps smaller photos. */
const RECEIPT_MAX_SIDE = Platform.OS === 'web' ? 1000 : 1600;

/**
 * Take a photo with the camera, or choose one from the photo library, and return it reduced
 * (JPEG, at most RECEIPT_MAX_SIDE pixels) as a data URI. Returns null if cancelled. The photo stays on the device.
 */
export async function pickReceiptPhoto(source: 'camera' | 'library'): Promise<string | null> {
  if (source === 'camera' && Platform.OS !== 'web') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new Error('Allow camera access for Hisab in your phone settings to photograph receipts.');
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
  const res = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (res.canceled || !res.assets.length) return null;
  const asset = res.assets[0];
  const longest = Math.max(asset.width, asset.height);
  const context = ImageManipulator.manipulate(asset.uri);
  if (longest > RECEIPT_MAX_SIDE) context.resize(asset.width >= asset.height ? { width: RECEIPT_MAX_SIDE } : { height: RECEIPT_MAX_SIDE });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.6, base64: true });
  if (!saved.base64) throw new Error('Could not read the photo.');
  return `data:image/jpeg;base64,${saved.base64}`;
}

export function toCsv(rows: (string | number | undefined)[][]): string {
  const esc = (v: string | number | undefined) => {
    // Without the invisible marks and unbreakable spaces that keep dates tidy on screen: a spreadsheet would not find or sort by them.
    let s = v === undefined ? '' : String(v).replace(/[\u200F\u2066-\u2069]/g, '').replace(/\u00A0/g, ' ');
    // A text cell starting with = + - @ (or a tab) runs as a formula in Excel: keep it as text. Numbers stay numbers.
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s) && !/^-\d[\d,]*(\.\d+)?$/.test(s)) s = `'${s}`;
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return rows.map((r) => r.map(esc).join(',')).join('\n');
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cur += c;
    } else if (c === '"') quoted = true;
    else if (c === ',' || c === ';') {
      row.push(cur);
      cur = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cur);
      if (row.some((x) => x.trim())) rows.push(row);
      row = [];
      cur = '';
    } else cur += c;
  }
  row.push(cur);
  if (row.some((x) => x.trim())) rows.push(row);
  return rows;
}

// ---- Backups ----

interface BackupFile {
  app: 'hisab';
  format: 1;
  exportedAt: string;
  state: AppState;
}

export function makeBackup(state: AppState): string {
  const file: BackupFile = { app: 'hisab', format: 1, exportedAt: new Date().toISOString(), state };
  return JSON.stringify(file);
}

export function readBackup(text: string): AppState {
  let parsed: Partial<BackupFile>;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('This file is not a valid Hisab backup.');
  }
  const state = parsed.state as Record<string, unknown> | undefined;
  const valid =
    parsed.app === 'hisab' &&
    !!parsed.state?.settings &&
    Array.isArray(parsed.state.accounts) &&
    // Every list of records must be a list, and every photo a JPG or PNG image.
    COLLECTIONS.every((c) => state?.[c] === undefined || Array.isArray(state[c])) &&
    (parsed.state.attachments ?? []).every((a) => typeof a?.dataUri === 'string' && /^data:image\/(jpeg|png);base64,/.test(a.dataUri));
  if (!valid) throw new Error('This file is not a valid Hisab backup.');
  return parsed.state!;
}
