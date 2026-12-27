import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import type jsPDF from 'jspdf';
import { isNativeApp } from '@/lib/nativeApp';

/** Downloads the PDF or, in the Android app, offers to save it or send it to another app. */
export async function savePdf(doc: jsPDF, name: string): Promise<void> {
  if (!isNativeApp()) {
    doc.save(name);
    return;
  }
  const data = doc.output('datauristring').split(',')[1];
  const { uri } = await Filesystem.writeFile({ path: name, data, directory: Directory.Cache });
  try {
    await Share.share({ title: name, files: [uri] });
  } catch (err) {
    if ((err as Error).message !== 'Share canceled') throw err; // closed without choosing: not a failure
  }
}
