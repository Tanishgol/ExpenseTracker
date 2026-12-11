import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

export async function writeCacheFile(filename: string, contents: string) {
  const file = new File(Paths.cache, filename);
  file.create({ overwrite: true });
  await file.write(contents);
  return file.uri;
}

export async function shareTextFile(filename: string, contents: string, mimeType: string) {
  const uri = await writeCacheFile(filename, contents);
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("Sharing is not available on this device.");
  }
  await Sharing.shareAsync(uri, { mimeType, dialogTitle: filename });
}

export async function pickJsonText() {
  const picked = await File.pickFileAsync({
    mimeTypes: ["application/json", "text/plain", "*/*"],
  });
  if (picked.canceled || !picked.result) return null;
  return picked.result.text();
}
