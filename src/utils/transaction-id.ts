import type { NewTransaction, TransactionRecord, TransactionType } from "@/types/transaction";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const REFERENCE_RE = /^(EX|IN|TR)-[A-Z]{2}-\d{8}$/;

/** Short codes taken from the category lists in src/constants/categories.ts. */
const CATEGORY_CODES: Record<string, string> = {
  Food: "FD",
  Housing: "HO",
  Transportation: "TN",
  Utilities: "UT",
  Healthcare: "HC",
  Entertainment: "EN",
  Shopping: "SH",
  "Personal Care": "PC",
  Education: "ED",
  Other: "OT",
  Salary: "SL",
  Freelance: "FR",
  Business: "BU",
  Investments: "IV",
  "Rental Income": "RI",
  Gifts: "GF",
  "Other Income": "OI",
};

export function isTransactionUuid(id: string): boolean {
  return UUID_RE.test(id);
}

export function isTransactionReference(value: string): boolean {
  return REFERENCE_RE.test(value);
}

export function categoryCode(category: string, transfer: boolean): string {
  if (transfer) return "WL";
  return CATEGORY_CODES[category] ?? "XX";
}

export function typePrefix(type: TransactionType, transfer: boolean): "EX" | "IN" | "TR" {
  if (transfer) return "TR";
  return type === "income" ? "IN" : "EX";
}

/**
 * A new purchase is always a new row. Title, note, date, amount, and wallet
 * are not identity, and an id that is already stored is not reused.
 */
export function appendTransaction(
  current: TransactionRecord[],
  input: NewTransaction,
  newId: () => string,
): TransactionRecord {
  const takenIds = new Set(current.map((tx) => tx.id));
  const takenRefs = new Set(
    current.flatMap((tx) =>
      tx.reference && isTransactionReference(tx.reference) ? [tx.reference] : [],
    ),
  );
  let id = input.id && isTransactionUuid(input.id) && !takenIds.has(input.id) ? input.id : newId();
  for (let attempt = 0; attempt < 5 && (!isTransactionUuid(id) || takenIds.has(id)); attempt += 1) {
    id = newId();
  }
  if (!isTransactionUuid(id) || takenIds.has(id)) {
    throw new Error("Could not assign a transaction id.");
  }
  const reference =
    input.reference && isTransactionReference(input.reference) && !takenRefs.has(input.reference)
      ? input.reference
      : makeReference(input.type, input.category, Boolean(input.transferId), takenRefs);
  return {
    ...input,
    id,
    reference,
    createdAt: input.createdAt ?? new Date().toISOString(),
  };
}

export function updateTransactionRecord(
  current: TransactionRecord[],
  id: string,
  input: NewTransaction,
): TransactionRecord[] {
  const index = current.findIndex((tx) => tx.id === id);
  if (index < 0) throw new Error("Transaction not found");
  const existing = current[index];
  const next = current.slice();
  next[index] = {
    ...existing,
    ...input,
    id: existing.id,
    reference: existing.reference,
    createdAt: existing.createdAt,
  };
  return next;
}

export function deleteTransactionRecord(
  current: TransactionRecord[],
  id: string,
): TransactionRecord[] {
  const target = current.find((tx) => tx.id === id);
  if (!target) return current;
  if (target.transferId) return current.filter((tx) => tx.transferId !== target.transferId);
  return current.filter((tx) => tx.id !== id);
}

export function randomReferenceDigits(): string {
  return String(Math.floor(Math.random() * 100_000_000)).padStart(8, "0");
}

export function makeReference(
  type: TransactionType,
  category: string,
  transfer: boolean,
  taken: Set<string>,
  digits: () => string = randomReferenceDigits,
): string {
  const stem = `${typePrefix(type, transfer)}-${categoryCode(category, transfer)}`;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const reference = `${stem}-${digits()}`;
    if (!taken.has(reference)) return reference;
  }
  let n = 0;
  let reference = `${stem}-${String(n).padStart(8, "0")}`;
  while (taken.has(reference)) {
    n += 1;
    reference = `${stem}-${String(n % 100_000_000).padStart(8, "0")}`;
  }
  return reference;
}

export type MigrationResult = {
  records: TransactionRecord[];
  skipped: number;
  changed: boolean;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

/**
 * Gives every stored transaction a unique UUID and a stable reference.
 * Records that already have both are left untouched. Non-objects are counted
 * and left out of the live list; the caller keeps the original array snapshot.
 */
export function migrateTransactions(
  input: unknown[],
  newId: () => string,
  digits: () => string = randomReferenceDigits,
): MigrationResult {
  let skipped = 0;
  const rows: Record<string, unknown>[] = [];
  for (const item of input) {
    const row = asRecord(item);
    if (!row || (typeof row.id !== "string" && typeof row.title !== "string")) {
      skipped += 1;
      continue;
    }
    rows.push({ ...row });
  }

  const takenIds = new Set<string>();
  const takenRefs = new Set<string>();
  let changed = skipped > 0 || rows.length !== input.length;

  const records = rows.map((row) => {
    const type: TransactionType = row.type === "income" ? "income" : "expense";
    const category = typeof row.category === "string" ? row.category : "";
    const transfer = typeof row.transferId === "string" && row.transferId.length > 0;
    let id = typeof row.id === "string" ? row.id : "";
    if (!isTransactionUuid(id) || takenIds.has(id)) {
      id = newId();
      changed = true;
    }
    takenIds.add(id);

    let reference = typeof row.reference === "string" ? row.reference : "";
    if (!isTransactionReference(reference) || takenRefs.has(reference)) {
      reference = makeReference(type, category, transfer, takenRefs, digits);
      changed = true;
    }
    takenRefs.add(reference);

    const next = { ...row, id, reference, type } as TransactionRecord;
    return next;
  });

  return { records, skipped, changed };
}
