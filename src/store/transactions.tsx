import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import type { TransactionItem } from "@/components/ui/TransactionRow";
import { formatDisplayDate } from "@/lib/dates";
import { loadJson, saveJson } from "@/lib/persist";

export type TransactionType = "expense" | "income";

export type TransactionRecord = {
  id: string;
  title: string;
  category: string;
  type: TransactionType;
  amount: number;
  date: string;
  description: string;
  createdAt: string;
  recurringId?: string;
  occurrenceDate?: string;
};

export type NewTransaction = Omit<TransactionRecord, "id" | "createdAt"> & {
  id?: string;
  createdAt?: string;
};

type TransactionsValue = {
  ready: boolean;
  transactions: TransactionRecord[];
  addTransaction: (input: NewTransaction) => Promise<TransactionRecord>;
  removeTransaction: (id: string) => void;
  totals: {
    income: number;
    expenses: number;
    balance: number;
    savingsRate: number;
  };
  recent: TransactionItem[];
  listItems: TransactionItem[];
};

const STORAGE_KEY = "expensetracker.transactions.v2";

const SEED: TransactionRecord[] = [
  // JANUARY 2026
  {
    id: "1",
    title: "Monthly Salary - TechCorp Pvt Ltd",
    category: "Salary",
    type: "income",
    amount: 150000,
    date: "2026-01-01",
    description: "January 2026 salary credit.",
    createdAt: "2026-01-01T00:05:00.000Z",
  },
  {
    id: "2",
    title: "Freelance Website Project",
    category: "Freelance",
    type: "income",
    amount: 18000,
    date: "2026-01-08",
    description: "Website development milestone payment.",
    createdAt: "2026-01-08T14:22:00.000Z",
  },
  {
    id: "3",
    title: "Electricity Bill",
    category: "Utilities",
    type: "expense",
    amount: 2800,
    date: "2026-01-10",
    description: "Monthly electricity bill.",
    createdAt: "2026-01-10T09:30:00.000Z",
  },
  {
    id: "4",
    title: "Weekly Groceries",
    category: "Food",
    type: "expense",
    amount: 4200,
    date: "2026-01-12",
    description: "Monthly household grocery shopping.",
    createdAt: "2026-01-12T18:40:00.000Z",
  },
  {
    id: "5",
    title: "Transportation",
    category: "Transportation",
    type: "expense",
    amount: 1600,
    date: "2026-01-18",
    description: "Public transport and commuting.",
    createdAt: "2026-01-18T08:12:00.000Z",
  },

  // FEBRUARY 2026
  {
    id: "6",
    title: "Monthly Salary - TechCorp Pvt Ltd",
    category: "Salary",
    type: "income",
    amount: 150000,
    date: "2026-02-01",
    description: "February 2026 salary credit.",
    createdAt: "2026-02-01T00:05:00.000Z",
  },
  {
    id: "7",
    title: "Freelance Mobile App",
    category: "Freelance",
    type: "income",
    amount: 25000,
    date: "2026-02-10",
    description: "Mobile application development payment.",
    createdAt: "2026-02-10T14:22:00.000Z",
  },
  {
    id: "8",
    title: "Electricity Bill",
    category: "Utilities",
    type: "expense",
    amount: 3200,
    date: "2026-02-08",
    description: "Monthly electricity bill payment.",
    createdAt: "2026-02-08T09:30:00.000Z",
  },
  {
    id: "9",
    title: "Lunch at Spice Garden",
    category: "Food",
    type: "expense",
    amount: 850,
    date: "2026-02-11",
    description: "Team lunch with colleagues.",
    createdAt: "2026-02-11T13:10:00.000Z",
  },
  {
    id: "10",
    title: "Internet Bill",
    category: "Utilities",
    type: "expense",
    amount: 1499,
    date: "2026-02-15",
    description: "Monthly broadband subscription.",
    createdAt: "2026-02-15T11:00:00.000Z",
  },

  // MARCH 2026
  {
    id: "11",
    title: "Monthly Salary",
    category: "Salary",
    type: "income",
    amount: 150000,
    date: "2026-03-01",
    description: "March salary credit.",
    createdAt: "2026-03-01T00:05:00.000Z",
  },
  {
    id: "12",
    title: "Freelance UI Design",
    category: "Freelance",
    type: "income",
    amount: 12000,
    date: "2026-03-12",
    description: "UI design project payment.",
    createdAt: "2026-03-12T10:30:00.000Z",
  },
  {
    id: "13",
    title: "Rent Payment",
    category: "Housing",
    type: "expense",
    amount: 18000,
    date: "2026-03-03",
    description: "Monthly apartment rent.",
    createdAt: "2026-03-03T09:00:00.000Z",
  },
  {
    id: "14",
    title: "Groceries",
    category: "Food",
    type: "expense",
    amount: 5200,
    date: "2026-03-09",
    description: "Monthly grocery shopping.",
    createdAt: "2026-03-09T16:20:00.000Z",
  },
  {
    id: "15",
    title: "Movie and Dinner",
    category: "Entertainment",
    type: "expense",
    amount: 1800,
    date: "2026-03-20",
    description: "Weekend movie and dinner.",
    createdAt: "2026-03-20T19:00:00.000Z",
  },

  // APRIL 2026
  {
    id: "16",
    title: "Monthly Salary",
    category: "Salary",
    type: "income",
    amount: 150000,
    date: "2026-04-01",
    description: "April salary credit.",
    createdAt: "2026-04-01T00:05:00.000Z",
  },
  {
    id: "17",
    title: "Freelance Dashboard Project",
    category: "Freelance",
    type: "income",
    amount: 32000,
    date: "2026-04-14",
    description: "Dashboard development project payment.",
    createdAt: "2026-04-14T12:30:00.000Z",
  },
  {
    id: "18",
    title: "Electricity and Water Bills",
    category: "Utilities",
    type: "expense",
    amount: 4100,
    date: "2026-04-07",
    description: "Monthly utility payments.",
    createdAt: "2026-04-07T09:15:00.000Z",
  },
  {
    id: "19",
    title: "Clothing Shopping",
    category: "Shopping",
    type: "expense",
    amount: 6500,
    date: "2026-04-16",
    description: "Purchased new clothes.",
    createdAt: "2026-04-16T15:00:00.000Z",
  },
  {
    id: "20",
    title: "Transportation",
    category: "Transportation",
    type: "expense",
    amount: 2100,
    date: "2026-04-23",
    description: "Monthly commuting expenses.",
    createdAt: "2026-04-23T08:00:00.000Z",
  },

  // MAY 2026
  {
    id: "21",
    title: "Monthly Salary",
    category: "Salary",
    type: "income",
    amount: 150000,
    date: "2026-05-01",
    description: "May salary credit.",
    createdAt: "2026-05-01T00:05:00.000Z",
  },
  {
    id: "22",
    title: "Freelance Consulting",
    category: "Freelance",
    type: "income",
    amount: 15000,
    date: "2026-05-11",
    description: "Consulting service payment.",
    createdAt: "2026-05-11T11:30:00.000Z",
  },
  {
    id: "23",
    title: "Rent Payment",
    category: "Housing",
    type: "expense",
    amount: 18000,
    date: "2026-05-03",
    description: "Monthly apartment rent.",
    createdAt: "2026-05-03T09:00:00.000Z",
  },
  {
    id: "24",
    title: "Restaurant Dinner",
    category: "Food",
    type: "expense",
    amount: 2400,
    date: "2026-05-15",
    description: "Dinner with friends.",
    createdAt: "2026-05-15T20:00:00.000Z",
  },
  {
    id: "25",
    title: "Gym Membership",
    category: "Health",
    type: "expense",
    amount: 3500,
    date: "2026-05-20",
    description: "Monthly gym subscription.",
    createdAt: "2026-05-20T10:00:00.000Z",
  },

  // JUNE 2026
  {
    id: "26",
    title: "Monthly Salary",
    category: "Salary",
    type: "income",
    amount: 150000,
    date: "2026-06-01",
    description: "June salary credit.",
    createdAt: "2026-06-01T00:05:00.000Z",
  },
  {
    id: "27",
    title: "Freelance E-commerce Website",
    category: "Freelance",
    type: "income",
    amount: 40000,
    date: "2026-06-17",
    description: "E-commerce development payment.",
    createdAt: "2026-06-17T13:00:00.000Z",
  },
  {
    id: "28",
    title: "Electricity Bill",
    category: "Utilities",
    type: "expense",
    amount: 5200,
    date: "2026-06-08",
    description: "Monthly electricity bill.",
    createdAt: "2026-06-08T09:30:00.000Z",
  },
  {
    id: "29",
    title: "Groceries",
    category: "Food",
    type: "expense",
    amount: 6200,
    date: "2026-06-12",
    description: "Household grocery shopping.",
    createdAt: "2026-06-12T18:00:00.000Z",
  },
  {
    id: "30",
    title: "Weekend Trip",
    category: "Travel",
    type: "expense",
    amount: 12500,
    date: "2026-06-22",
    description: "Weekend getaway expenses.",
    createdAt: "2026-06-22T07:30:00.000Z",
  },

  // JULY 2026
  {
    id: "31",
    title: "Monthly Salary",
    category: "Salary",
    type: "income",
    amount: 155000,
    date: "2026-07-01",
    description: "July salary credit with increment.",
    createdAt: "2026-07-01T00:05:00.000Z",
  },
  {
    id: "32",
    title: "Freelance Branding Project",
    category: "Freelance",
    type: "income",
    amount: 22000,
    date: "2026-07-13",
    description: "Branding and design project payment.",
    createdAt: "2026-07-13T14:00:00.000Z",
  },
  {
    id: "33",
    title: "Rent Payment",
    category: "Housing",
    type: "expense",
    amount: 18500,
    date: "2026-07-03",
    description: "Monthly apartment rent.",
    createdAt: "2026-07-03T09:00:00.000Z",
  },
  {
    id: "34",
    title: "New Headphones",
    category: "Shopping",
    type: "expense",
    amount: 8500,
    date: "2026-07-16",
    description: "Purchased wireless headphones.",
    createdAt: "2026-07-16T15:30:00.000Z",
  },
  {
    id: "35",
    title: "Internet Bill",
    category: "Utilities",
    type: "expense",
    amount: 1499,
    date: "2026-07-20",
    description: "Monthly internet subscription.",
    createdAt: "2026-07-20T11:00:00.000Z",
  },

  // AUGUST 2026
  {
    id: "36",
    title: "Monthly Salary",
    category: "Salary",
    type: "income",
    amount: 155000,
    date: "2026-08-01",
    description: "August salary credit.",
    createdAt: "2026-08-01T00:05:00.000Z",
  },
  {
    id: "37",
    title: "Freelance API Development",
    category: "Freelance",
    type: "income",
    amount: 28000,
    date: "2026-08-12",
    description: "Backend API development payment.",
    createdAt: "2026-08-12T12:00:00.000Z",
  },
  {
    id: "38",
    title: "Medical Checkup",
    category: "Health",
    type: "expense",
    amount: 4500,
    date: "2026-08-05",
    description: "Annual health checkup.",
    createdAt: "2026-08-05T10:00:00.000Z",
  },
  {
    id: "39",
    title: "Groceries",
    category: "Food",
    type: "expense",
    amount: 5800,
    date: "2026-08-11",
    description: "Monthly grocery shopping.",
    createdAt: "2026-08-11T17:30:00.000Z",
  },
  {
    id: "40",
    title: "Concert Tickets",
    category: "Entertainment",
    type: "expense",
    amount: 6000,
    date: "2026-08-21",
    description: "Purchased concert tickets.",
    createdAt: "2026-08-21T18:00:00.000Z",
  },

  // SEPTEMBER 2026
  {
    id: "41",
    title: "Monthly Salary",
    category: "Salary",
    type: "income",
    amount: 155000,
    date: "2026-09-01",
    description: "September salary credit.",
    createdAt: "2026-09-01T00:05:00.000Z",
  },
  {
    id: "42",
    title: "Freelance SaaS Project",
    category: "Freelance",
    type: "income",
    amount: 50000,
    date: "2026-09-15",
    description: "SaaS development milestone payment.",
    createdAt: "2026-09-15T13:00:00.000Z",
  },
  {
    id: "43",
    title: "Rent Payment",
    category: "Housing",
    type: "expense",
    amount: 18500,
    date: "2026-09-03",
    description: "Monthly apartment rent.",
    createdAt: "2026-09-03T09:00:00.000Z",
  },
  {
    id: "44",
    title: "Electricity Bill",
    category: "Utilities",
    type: "expense",
    amount: 3900,
    date: "2026-09-08",
    description: "Monthly electricity bill.",
    createdAt: "2026-09-08T09:30:00.000Z",
  },
  {
    id: "45",
    title: "New Shoes",
    category: "Shopping",
    type: "expense",
    amount: 7200,
    date: "2026-09-19",
    description: "Purchased running shoes.",
    createdAt: "2026-09-19T16:00:00.000Z",
  },

  // OCTOBER 2026
  {
    id: "46",
    title: "Monthly Salary",
    category: "Salary",
    type: "income",
    amount: 155000,
    date: "2026-10-01",
    description: "October salary credit.",
    createdAt: "2026-10-01T00:05:00.000Z",
  },
  {
    id: "47",
    title: "Freelance Dashboard Project",
    category: "Freelance",
    type: "income",
    amount: 35000,
    date: "2026-10-12",
    description: "Business dashboard development payment.",
    createdAt: "2026-10-12T14:00:00.000Z",
  },
  {
    id: "48",
    title: "Rent Payment",
    category: "Housing",
    type: "expense",
    amount: 18500,
    date: "2026-10-03",
    description: "Monthly apartment rent.",
    createdAt: "2026-10-03T09:00:00.000Z",
  },
  {
    id: "49",
    title: "Internet and Mobile Bills",
    category: "Utilities",
    type: "expense",
    amount: 2200,
    date: "2026-10-08",
    description: "Monthly internet and mobile bills.",
    createdAt: "2026-10-08T11:00:00.000Z",
  },
  {
    id: "50",
    title: "Restaurant and Entertainment",
    category: "Entertainment",
    type: "expense",
    amount: 4800,
    date: "2026-10-18",
    description: "Weekend entertainment and dining.",
    createdAt: "2026-10-18T20:00:00.000Z",
  },

  // NOVEMBER 2026
  {
    id: "51",
    title: "Monthly Salary",
    category: "Salary",
    type: "income",
    amount: 155000,
    date: "2026-11-01",
    description: "November salary credit.",
    createdAt: "2026-11-01T00:05:00.000Z",
  },
  {
    id: "52",
    title: "Freelance Web Application",
    category: "Freelance",
    type: "income",
    amount: 45000,
    date: "2026-11-14",
    description: "Web application project payment.",
    createdAt: "2026-11-14T13:30:00.000Z",
  },
  {
    id: "53",
    title: "Groceries",
    category: "Food",
    type: "expense",
    amount: 6500,
    date: "2026-11-07",
    description: "Monthly grocery shopping.",
    createdAt: "2026-11-07T17:00:00.000Z",
  },
  {
    id: "54",
    title: "Electricity and Water Bills",
    category: "Utilities",
    type: "expense",
    amount: 4200,
    date: "2026-11-09",
    description: "Monthly utility payments.",
    createdAt: "2026-11-09T09:30:00.000Z",
  },
  {
    id: "55",
    title: "Travel Booking",
    category: "Travel",
    type: "expense",
    amount: 18000,
    date: "2026-11-20",
    description: "Booked holiday accommodation and travel.",
    createdAt: "2026-11-20T12:00:00.000Z",
  },

  // DECEMBER 2026
  {
    id: "56",
    title: "Monthly Salary",
    category: "Salary",
    type: "income",
    amount: 155000,
    date: "2026-12-01",
    description: "December salary credit.",
    createdAt: "2026-12-01T00:05:00.000Z",
  },
  {
    id: "57",
    title: "Year-End Freelance Project",
    category: "Freelance",
    type: "income",
    amount: 65000,
    date: "2026-12-15",
    description: "Final milestone payment for annual project.",
    createdAt: "2026-12-15T14:00:00.000Z",
  },
  {
    id: "58",
    title: "Rent Payment",
    category: "Housing",
    type: "expense",
    amount: 18500,
    date: "2026-12-03",
    description: "Monthly apartment rent.",
    createdAt: "2026-12-03T09:00:00.000Z",
  },
  {
    id: "59",
    title: "Christmas Shopping",
    category: "Shopping",
    type: "expense",
    amount: 15000,
    date: "2026-12-18",
    description: "Holiday gifts and shopping.",
    createdAt: "2026-12-18T16:00:00.000Z",
  },
  {
    id: "60",
    title: "Holiday Celebration",
    category: "Entertainment",
    type: "expense",
    amount: 9500,
    date: "2026-12-25",
    description: "Christmas and year-end celebrations.",
    createdAt: "2026-12-25T19:00:00.000Z",
  },
];

function toListItem(tx: TransactionRecord): TransactionItem {
  return {
    id: tx.id,
    name: tx.title,
    category: tx.category,
    amount: tx.type === "income" ? tx.amount : -tx.amount,
    date: formatDisplayDate(tx.date),
    description: tx.description || undefined,
  };
}

function sortNewest(a: TransactionRecord, b: TransactionRecord) {
  if (a.date === b.date) return b.createdAt.localeCompare(a.createdAt);
  return b.date.localeCompare(a.date);
}

const TransactionsContext = createContext<TransactionsValue | null>(null);

export function TransactionsProvider({ children }: { children: ReactNode }) {
  const [transactions, setTransactions] = useState<TransactionRecord[]>(SEED);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadJson<TransactionRecord[]>(STORAGE_KEY).then((stored) => {
      if (cancelled) return;
      if (Array.isArray(stored) && stored.length > 0) {
        setTransactions(stored);
      }
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    saveJson(STORAGE_KEY, transactions);
  }, [ready, transactions]);

  const value = useMemo<TransactionsValue>(() => {
    const income = transactions
      .filter((tx) => tx.type === "income")
      .reduce((sum, tx) => sum + tx.amount, 0);
    const expenses = transactions
      .filter((tx) => tx.type === "expense")
      .reduce((sum, tx) => sum + tx.amount, 0);
    const balance = income - expenses;
    const savingsRate = income > 0 ? (balance / income) * 100 : 0;
    const sorted = [...transactions].sort(sortNewest);

    return {
      ready,
      transactions: sorted,
      addTransaction: async (input) => {
        const record: TransactionRecord = {
          ...input,
          id:
            input.id ??
            `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          createdAt: input.createdAt ?? new Date().toISOString(),
        };
        setTransactions((current) => {
          const duplicate = current.some(
            (tx) =>
              record.recurringId &&
              tx.recurringId === record.recurringId &&
              tx.occurrenceDate === record.occurrenceDate,
          );
          if (duplicate) return current;
          return [record, ...current];
        });
        return record;
      },
      removeTransaction: (id) => {
        setTransactions((current) => current.filter((tx) => tx.id !== id));
      },
      totals: {
        income,
        expenses,
        balance,
        savingsRate,
      },
      recent: sorted.slice(0, 5).map(toListItem),
      listItems: sorted.map(toListItem),
    };
  }, [ready, transactions]);

  return (
    <TransactionsContext.Provider value={value}>
      {children}
    </TransactionsContext.Provider>
  );
}

export function useTransactions() {
  const value = useContext(TransactionsContext);
  if (!value) {
    throw new Error("useTransactions must be used within TransactionsProvider");
  }
  return value;
}
