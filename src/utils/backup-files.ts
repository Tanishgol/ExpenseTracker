export const AUTOMATIC_BACKUP = /^ExpenseTracker_Backup_(\d{4}-\d{2}-\d{2})\.json$/;
export const STAMPED_BACKUP = /^ExpenseTracker_Backup_\d{8}_\d{4}\.json$/;
export const BACKUP_INTERVAL_MS = 12 * 60 * 60 * 1000;

export function localDay(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function automaticBackupName(day = localDay()) {
  return `ExpenseTracker_Backup_${day}.json`;
}

export function stampedBackupName(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `ExpenseTracker_Backup_${date.getFullYear()}${month}${day}_${hours}${minutes}.json`;
}

export function backupDue(lastBackupAt: string, now = Date.now()) {
  const then = Date.parse(lastBackupAt);
  if (!lastBackupAt || Number.isNaN(then)) return true;
  return now - then >= BACKUP_INTERVAL_MS;
}

export function nextBackupAt(lastBackupAt: string, now = Date.now()) {
  const then = Date.parse(lastBackupAt);
  if (!lastBackupAt || Number.isNaN(then)) return new Date(now);
  return new Date(then + BACKUP_INTERVAL_MS);
}

export function manualBackupName(date = new Date()) {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `ExpenseTracker_Manual_${localDay(date)}_${hours}${minutes}.json`;
}

export function csvExportName(day = localDay()) {
  return `ExpenseTracker_Transactions_${day}.csv`;
}

export function backupsToRemove(names: string[], keep = 30): string[] {
  const dated = names
    .map((name) => {
      const match = AUTOMATIC_BACKUP.exec(name);
      return match ? { name, day: match[1] } : null;
    })
    .filter((item): item is { name: string; day: string } => item != null)
    .sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0));
  if (dated.length <= 1 || dated.length <= keep) return [];
  return dated.slice(keep).map((item) => item.name);
}
