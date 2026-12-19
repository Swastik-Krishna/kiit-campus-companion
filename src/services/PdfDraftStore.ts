import type { DocumentPickerAsset } from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { validatePdf } from '../utils/pyqs';

export interface PdfDraftStore {
  stage(scope: string, id: string, asset: DocumentPickerAsset): Promise<{ name: string; size: number }>;
  read(scope: string, id: string): Promise<Blob>;
  remove(scope: string, id: string): Promise<void>;
}

function draftFile(scope: string, id: string) {
  const directory = new Directory(Paths.document, 'kiit-pyq-drafts', encodeURIComponent(scope));
  return { directory, file: new File(directory, id + '.pdf') };
}

export const pdfDraftStore: PdfDraftStore = {
  async stage(scope, id, asset) {
    const source = new File(asset.uri);
    await validatePdf(source, asset.name);
    const { directory, file } = draftFile(scope, id);
    directory.create({ idempotent: true, intermediates: true });
    source.copy(file);
    return { name: asset.name, size: file.size };
  },
  async read(scope, id) {
    const { file } = draftFile(scope, id);
    if (!file.exists) throw new Error('The saved PDF is unavailable on this device.');
    return file;
  },
  async remove(scope, id) {
    const { file } = draftFile(scope, id);
    if (file.exists) file.delete();
  },
};
