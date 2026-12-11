import { Directory, File } from "expo-file-system";
import { StorageAccessFramework } from "expo-file-system/legacy";

import { parseBackup, type BackupData } from "@/utils/backup";
import { AUTOMATIC_BACKUP, backupsToRemove } from "@/utils/backup-files";

export type ListedBackup = {
  name: string;
  uri: string;
  size: number;
  automatic: boolean;
};

function childDirectory(parent: Directory, name: string) {
  const found = parent.list().find((item) => item instanceof Directory && item.name === name);
  return found instanceof Directory ? found : parent.createDirectory(name);
}

function childFile(parent: Directory, name: string) {
  const found = parent.list().find((item) => item instanceof File && item.name === name);
  return found instanceof File ? found : null;
}

export async function chooseExpenseTrackerFolder() {
  let initial: string | undefined;
  try {
    initial = StorageAccessFramework.getUriForDirectoryInRoot("Documents");
  } catch {
    initial = undefined;
  }
  let picked: Directory;
  try {
    picked = initial ? await Directory.pickDirectoryAsync(initial) : await Directory.pickDirectoryAsync();
  } catch {
    return null;
  }
  if (!picked.uri) throw new Error("Android did not return a folder.");
  const root = picked.name === "ExpenseTracker" ? picked : childDirectory(picked, "ExpenseTracker");
  childDirectory(root, "Backups");
  return root.uri;
}

function expenseTrackerFolder(uri: string) {
  const root = new Directory(uri);
  if (!root.exists) {
    throw new Error("The Documents/ExpenseTracker folder is not available. Choose it again.");
  }
  return root;
}

function backupsFolder(uri: string) {
  return childDirectory(expenseTrackerFolder(uri), "Backups");
}

async function commitFile(
  directory: Directory,
  filename: string,
  mimeType: string,
  contents: string,
  overwrite: boolean,
  check: (body: string) => string | null,
) {
  const existing = childFile(directory, filename);
  if (existing && !overwrite) return "exists" as const;
  const partialName = `${filename}.partial`;
  childFile(directory, partialName)?.delete();
  const partial = directory.createFile(partialName, mimeType);
  await partial.write(contents);
  const written = await partial.text();
  const error = check(written);
  if (error) {
    partial.delete();
    throw new Error(error);
  }
  existing?.delete();
  try {
    const finalFile = directory.createFile(filename, mimeType);
    await finalFile.write(contents);
    const confirmed = check(await finalFile.text());
    if (confirmed) {
      finalFile.delete();
      throw new Error(confirmed);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not finish the backup.";
    throw new Error(`${message} A partial copy named ${partialName} was kept.`);
  }
  partial.delete();
  return "written" as const;
}

function jsonCheck(body: string) {
  const parsed = parseBackup(body);
  return "error" in parsed ? parsed.error : null;
}

export async function saveAutomaticBackup(
  folderUri: string,
  backup: BackupData,
  day: string,
  overwrite: boolean,
) {
  const filename = `ExpenseTracker_Backup_${day}.json`;
  const directory = backupsFolder(folderUri);
  const existing = childFile(directory, filename);
  if (existing && !overwrite) {
    const valid = jsonCheck(await existing.text()) == null;
    if (valid) return { status: "exists" as const, filename };
  }
  const contents = JSON.stringify(backup);
  const invalid = jsonCheck(contents);
  if (invalid) throw new Error(invalid);
  await commitFile(directory, filename, "application/json", contents, true, jsonCheck);
  const names = directory
    .list()
    .filter((item) => item instanceof File)
    .map((item) => item.name);
  for (const name of backupsToRemove(names)) {
    try {
      childFile(directory, name)?.delete();
    } catch {
      // The new backup is already valid. Leave an older file if it cannot be removed.
    }
  }
  return { status: "written" as const, filename };
}

export async function saveManualBackup(folderUri: string, backup: BackupData, filename: string) {
  const contents = JSON.stringify(backup);
  const error = jsonCheck(contents);
  if (error) throw new Error(error);
  const directory = backupsFolder(folderUri);
  const result = await commitFile(directory, filename, "application/json", contents, false, jsonCheck);
  return { status: result, filename };
}

export async function saveCsvExport(folderUri: string, filename: string, contents: string, overwrite: boolean) {
  if (!contents.includes("Transaction ID")) throw new Error("The CSV file is missing its header.");
  const directory = expenseTrackerFolder(folderUri);
  return commitFile(directory, filename, "text/csv", contents, overwrite, (body) =>
    body.includes("Transaction ID") ? null : "The CSV file could not be read back.",
  );
}

export async function listBackups(folderUri: string): Promise<ListedBackup[]> {
  const directory = backupsFolder(folderUri);
  return directory
    .list()
    .filter((item): item is File => item instanceof File && item.name.endsWith(".json") && !item.name.endsWith(".partial"))
    .map((file) => ({
      name: file.name,
      uri: file.uri,
      size: file.size ?? 0,
      automatic: AUTOMATIC_BACKUP.test(file.name),
    }))
    .sort((a, b) => (a.name < b.name ? 1 : -1));
}

export async function readBackupFile(uri: string) {
  return new File(uri).text();
}
