import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import type jsPDF from 'jspdf';
import { isNativeApp } from '@/lib/nativeApp';

/** In the Android app: writes the file, then offers to save it or send it to another app. */
async function offer(name: string, data: string, encoding?: Encoding) {
  const { uri } = await Filesystem.writeFile({ path: name, data, directory: Directory.Cache, encoding });
  try {
    await Share.share({ title: name, files: [uri] });
  } catch (err) {
    if ((err as Error).message !== 'Share canceled') throw err; // closed without choosing: not a failure
  }
}

export async function savePdf(doc: jsPDF, name: string): Promise<void> {
  if (isNativeApp()) await offer(name, doc.output('datauristring').split(',')[1]);
  else doc.save(name);
}

export async function saveText(text: string, name: string): Promise<void> {
  if (isNativeApp()) return offer(name, text, Encoding.UTF8);
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}
