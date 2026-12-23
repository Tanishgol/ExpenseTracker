import type { TransactionType } from "@/types/transaction";

export const EXPENSE_CATEGORIES = [
  "Food",
  "Housing",
  "Transportation",
  "Utilities",
  "Healthcare",
  "Entertainment",
  "Shopping",
  "Personal Care",
  "Education",
  "Other",
] as const;

export const INCOME_CATEGORIES = [
  "Salary",
  "Freelance",
  "Business",
  "Investments",
  "Rental Income",
  "Gifts",
  "Other Income",
] as const;

export type { TransactionType };
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export type IncomeCategory = (typeof INCOME_CATEGORIES)[number];

export const CATEGORY_COLORS: Record<string, string> = {
  // --- Expense Categories (exact match to screenshot) ---
  Food: "#FF7A00",           // Orange
  Housing: "#60A5FA",        // Blue
  Transportation: "#8B5CF6", // Purple
  Utilities: "#F59E0B",      // Amber
  Healthcare: "#EF4444",     // Red
  Entertainment: "#8B5CF6",  // Purple
  Shopping: "#16A34A",       // Green
  "Personal Care": "#8B5CF6",// Purple
  Education: "#60A5FA",      // Blue
  Other: "#94A3B8",          // Gray

  // --- Income Categories ---
  Salary: "#10B981",         // Emerald
  Freelance: "#059669",      // Forest Green
  Business: "#0EA5E9",       // Sky Blue
  Investments: "#22C55E",    // Bright Green
  "Rental Income": "#06B6D4",// Cyan
  Gifts: "#F43F5E",          // Rose
  "Other Income": "#84CC16", // Lime

  // --- System ---
  Transfer: "#3B82F6",
};

export function getCategoryColor(
  category: string,
  fallback = "#64748B",
): string {
  return CATEGORY_COLORS[category] ?? fallback;
}

export function getCategoryTint(
  category: string,
  alphaHex = "1F",
  fallback = "#64748B",
): string {
  return `${getCategoryColor(category, fallback)}${alphaHex}`;
}

export function categoriesForType(type: TransactionType): readonly string[] {
  return type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
}

export function isIncomeCategory(category: string): boolean {
  return (INCOME_CATEGORIES as readonly string[]).includes(category);
}

export type ExpenseCategoryGuide = {
  name: ExpenseCategory;
  description: string;
  typical: readonly string[];
};

export const EXPENSE_CATEGORY_GUIDE: readonly ExpenseCategoryGuide[] = [
  {
    name: "Food",
    description: "All food and dining related expenses.",
    typical: [
      "Groceries",
      "Restaurant dining",
      "Take-out meals",
      "Coffee shops",
      "Food delivery",
      "Snacks",
      "Work lunches",
    ],
  },
  {
    name: "Housing",
    description: "Expenses related to housing and accommodation.",
    typical: [
      "Rent or mortgage payments",
      "Property taxes",
      "Home insurance",
      "Maintenance and repairs",
      "Home security",
      "Furniture",
      "Home improvements",
    ],
  },
  {
    name: "Transportation",
    description: "Costs related to personal and public transportation.",
    typical: [
      "Fuel costs",
      "Public transport fares",
      "Vehicle maintenance",
      "Parking fees",
      "Car insurance",
      "Vehicle registration",
      "Ride-sharing services",
    ],
  },
  {
    name: "Healthcare",
    description: "Medical and health-related expenses.",
    typical: [
      "Doctor visits",
      "Prescription medications",
      "Health insurance premiums",
      "Dental care",
      "Vision care",
      "Medical procedures",
      "Over-the-counter medicines",
    ],
  },
  {
    name: "Utilities",
    description: "Regular expenses for household utilities and services.",
    typical: [
      "Electricity bills",
      "Water charges",
      "Heating expenses",
      "Internet and phone bills",
      "Garbage collection",
      "Sewer service",
    ],
  },
  {
    name: "Entertainment",
    description: "Discretionary spending on leisure and entertainment.",
    typical: [
      "Movie tickets",
      "Concert admissions",
      "Streaming subscriptions",
      "Hobby-related expenses",
      "Sports events",
      "Gaming",
      "Books and magazines",
    ],
  },
  {
    name: "Shopping",
    description: "Personal and household item purchases.",
    typical: [
      "Clothing and accessories",
      "Electronics",
      "Home decor",
      "Household supplies",
      "Office supplies",
    ],
  },
  {
    name: "Personal Care",
    description: "Expenses related to grooming and wellness.",
    typical: [
      "Haircuts and styling",
      "Skincare products",
      "Cosmetics",
      "Spa treatments",
      "Toiletries",
      "Gym memberships",
      "Wellness services",
    ],
  },
  {
    name: "Education",
    description: "Educational and professional development.",
    typical: [
      "Tuition fees",
      "Textbooks",
      "School supplies",
      "Online courses",
      "Professional certifications",
      "Workshop fees",
      "Study materials",
    ],
  },
  {
    name: "Other",
    description: "Miscellaneous expenses.",
    typical: [
      "Bank fees",
      "Late charges",
      "Membership dues",
      "Pet expenses",
      "Unexpected costs",
      "Miscellaneous fees",
    ],
  },
];
