export type TransactionType = 'income' | 'expense';

export interface Category {
  id: string;
  name: string;
  color: string;
  icon: string;
}

export interface Transaction {
  id: string;
  date: string;
  amount: number;
  type: TransactionType;
  categoryId: string;
  description?: string;
  isRecurring: boolean;
  recurringDayOfMonth?: number;
  recurringParentId?: string;
  recurringEndDate?: string;
}

export interface Budget {
  id: string;
  categoryId: string;
  monthlyLimit: number;
  month: string;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  contributions: { date: string; amount: number; transactionId?: string }[];
  targetDate?: string;
  completedAt?: string;
}

export interface AppData {
  transactions: Transaction[];
  budgets: Budget[];
  categories: Category[];
  goals: SavingsGoal[];
}
