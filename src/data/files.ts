/* Handing a file to the person, and reading one they pick. files.web.ts is the browser's version. */
import { getDocumentAsync } from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { isAvailableAsync, shareAsync } from 'expo-sharing';
import { Platform } from 'react-native';

/* The share sheet is how a file leaves a phone: to Files, mail or a chat. */
export async function saveFile(name: string, text: string, mime: string) {
  if (!(await isAvailableAsync())) throw new Error('This phone cannot share files.');
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  await file.write(text);
  await shareAsync(file.uri, { mimeType: mime, dialogTitle: name });
}

/* Any file type can be picked, because phones often don't know that a .json file is one. Null when cancelled. */
export async function pickTextFile(): Promise<string | null> {
  /* On Android, Expo Go may not read the copy that the document picker makes, so the file is read where it is. */
  if (Platform.OS === 'android') {
    const file = await File.pickFileAsync();
    return file.canceled ? null : file.result.text();
  }
  const picked = await getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  return picked.canceled ? null : new File(picked.assets[0].uri).text();
}
