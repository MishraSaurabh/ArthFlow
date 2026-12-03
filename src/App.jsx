import { useEffect, useMemo, useState, useRef } from "react";
// import { useEffect, useState, useRef } from "react";
import Auth from "./pages/Auth";
import {
  LayoutDashboard,
  ListPlus,
  Target,
  RotateCw,
  FileBarChart,
  Wallet,
  Settings as SettingsIcon,
  UserCircle,
  ChevronDown,
  LogOut,
} from "lucide-react";
import { useLocalStorage, uid } from "./lib/storage";
import { materializeRecurring } from "./lib/recurring";
import { ym } from "./lib/format";
import Dashboard from "./pages/Dashboard";
import Transactions from "./pages/Transactions";
import Goals from "./pages/Goals";
import Recurring from "./pages/Recurring";
import Report from "./pages/Report";
import SettingsPanel from "./pages/Settings";
import Toaster, { useToaster } from "./components/Toaster";
import { getSettings } from "./services/settingsService";
import {
  getTransactions,
  createTransaction,
  updateTransaction as updateTransactionAPI,
  deleteTransaction as deleteTransactionAPI,
} from "./services/transactionService";
import {
  getGoals, createGoal, updateGoal as updateGoalAPI, deleteGoal as deleteGoalAPI,
} from "./services/goalService";
import {
  getRecurring, createRecurring, updateRecurring, deleteRecurring,
} from "./services/recurringService";

const TABS = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "transactions", label: "Transactions", icon: ListPlus },
  { id: "goals", label: "Goals", icon: Target },
  { id: "recurring", label: "Recurring", icon: RotateCw },
  { id: "report", label: "Report", icon: FileBarChart },
  { id: "settings", label: "Settings", icon: SettingsIcon },
];

const DEFAULT_BUDGETS = {
  "Food & Dining": 400,
  Groceries: 350,
  Transport: 200,
  Entertainment: 150,
  Shopping: 200,
};

export default function App() {
  const [tab, setTab] = useState("dashboard");
  const [profileOpen, setProfileOpen] = useState(false);
  const [transactions, setTransactions] = useState([]);
  const [goals, setGoals] = useState([]);
  const [recurring, setRecurring] = useState([]);
  const recurringProcessingRef = useRef(false);
  const [budgets, setBudgets] = useLocalStorage("ft.budgets", DEFAULT_BUDGETS);
  const [settings, setSettings] = useLocalStorage("ft.settings", {
    currency: "USD",
    alertThreshold: 0.8,
  });

  const [user, setUser] = useState(() => {
    try {
      const token = localStorage.getItem("arthflow_token");
      const savedUser = localStorage.getItem("arthflow_user");

      return token && savedUser ? JSON.parse(savedUser) : null;
    } catch {
      return null;
    }
  });

  const toaster = useToaster();


  useEffect(() => {
    if (!user) {
      setGoals([]);
      return;
    }

    let cancelled = false;

    async function loadGoals() {
      try {
        const data = await getGoals();

        if (!cancelled) {
          setGoals(Array.isArray(data) ? data : []);
        }
      } catch (error) {
        if (!cancelled) {
          toaster.show(
            error.message || "Unable to load goals",
            "error"
          );
        }
      }
    }

    loadGoals();

    return () => {
      cancelled = true;
    };
  }, [user?.id]);


  useEffect(() => {
    if (!user) {
      setRecurring([]);
      return;
    }

    let cancelled = false;

    async function loadRecurring() {
      try {
        const data = await getRecurring();

        if (!cancelled) {
          setRecurring(Array.isArray(data) ? data : []);
        }
      } catch (error) {
        if (!cancelled) {
          toaster.show(
            error.message || "Unable to load recurring transactions",
            "error"
          );
        }
      }
    }

    loadRecurring();

    return () => {
      cancelled = true;
    };
  }, [user?.id]);




  useEffect(() => {
    if (!user) {
      setTransactions([]);
      return;
    }

    let cancelled = false;

    async function loadTransactions() {
      try {
        const data = await getTransactions();

        if (!cancelled) {
          setTransactions(Array.isArray(data) ? data : []);
        }
      } catch (error) {
        if (!cancelled) {
          toaster.show(error.message || "Unable to load transactions", "error");
        }
      }
    }

    loadTransactions();

    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  useEffect(() => {
    if (!user) return;

    let cancelled = false;

    async function loadSettings() {
      try {
        const data = await getSettings();

        if (!cancelled && data) {
          setSettings({
            currency: data.currency,
            alertThreshold: Number(data.alertThreshold),
          });
        }
      } catch (error) {
        if (!cancelled) {
          toaster.show(error.message || "Unable to load settings", "error");
        }
      }
    }

    loadSettings();

    return () => {
      cancelled = true;
    };
  }, [user?.id]);



  useEffect(() => {
    if (!user || recurring.length === 0) return;

    let cancelled = false;

    async function processRecurring() {
      try {
        const { newTx, updatedRecurring } = materializeRecurring(
          recurring,
          transactions
        );

        const needsUpdate = updatedRecurring.some(
          (r, i) => r.nextDate !== recurring[i]?.nextDate
        );

        if (newTx.length === 0 && !needsUpdate) return;

        const savedTransactions = [];

        // Save due transactions in MySQL
        for (const tx of newTx) {
          const response = await createTransaction(tx);
          savedTransactions.push(response.transaction);
        }

        // Update next date in MySQL
        for (const item of updatedRecurring) {
          const original = recurring.find((r) => r.id === item.id);

          if (original && original.nextDate !== item.nextDate) {
            await updateRecurring(item.id, {
              nextDate: item.nextDate,
            });
          }
        }

        if (!cancelled) {
          if (savedTransactions.length > 0) {
            setTransactions((prev) => [
              ...savedTransactions,
              ...prev,
            ]);

            toaster.show(
              `Added ${savedTransactions.length} recurring transaction(s)`,
              "info"
            );
          }

          if (needsUpdate) {
            setRecurring(updatedRecurring);
          }
        }
      } catch (error) {
        if (!cancelled) {
          toaster.show(
            error.message || "Unable to process recurring transactions",
            "error"
          );
        }
      }
    }

    processRecurring();

    return () => {
      cancelled = true;
    };
  }, [user?.id, recurring, transactions]);


  const monthlyByCategory = useMemo(() => {
    const m = ym(new Date());
    const map = {};
    for (const t of transactions) {
      if (t.type !== "expense") continue;
      if (ym(t.date) !== m) continue;
      map[t.category] = (map[t.category] || 0) + Number(t.amount);
    }
    return map;
  }, [transactions]);

  const alerts = useMemo(() => {
    const list = [];
    for (const [cat, limit] of Object.entries(budgets)) {
      const spent = monthlyByCategory[cat] || 0;
      if (limit > 0) {
        const ratio = spent / limit;
        if (ratio >= 1) list.push({ category: cat, level: "over", spent, limit, ratio });
        else if (ratio >= settings.alertThreshold)
          list.push({ category: cat, level: "warn", spent, limit, ratio });
      }
    }
    return list;
  }, [budgets, monthlyByCategory, settings.alertThreshold]);


  async function addTransaction(tx) {
    try {
      const response = await createTransaction(tx);
      const savedTransaction = response.transaction;

      setTransactions((prev) => [savedTransaction, ...prev]);

      if (tx.type === "expense" && budgets[tx.category]) {
        const spentNow =
          (monthlyByCategory[tx.category] || 0) + Number(tx.amount);

        const limit = budgets[tx.category];

        if (spentNow >= limit) {
          toaster.show(`Budget exceeded for ${tx.category}!`, "error");
        } else if (spentNow / limit >= settings.alertThreshold) {
          toaster.show(
            `You've used ${Math.round((spentNow / limit) * 100)}% of ${tx.category} budget`,
            "warn"
          );
        } else {
          toaster.show("Transaction added", "success");
        }
      } else {
        toaster.show("Transaction added", "success");
      }
    } catch (error) {
      toaster.show(error.message || "Transaction could not be saved", "error");
    }
  }

  async function updateTransaction(id, patch) {
    try {
      await updateTransactionAPI(id, patch);

      setTransactions((prev) =>
        prev.map((t) => (t.id === id ? { ...t, ...patch } : t))
      );

      toaster.show("Transaction updated successfully", "success");
    } catch (error) {
      toaster.show(error.message || "Transaction update failed", "error");
    }
  }

  async function deleteTransaction(id) {
    try {
      await deleteTransactionAPI(id);

      setTransactions((prev) => prev.filter((t) => t.id !== id));

      toaster.show("Transaction deleted successfully", "success");
    } catch (error) {
      toaster.show(error.message || "Transaction deletion failed", "error");
    }
  }


  async function addGoal(goal) {
    try {
      const response = await createGoal(goal);

      setGoals((prev) => [response.goal, ...prev]);
      toaster.show("Goal created", "success");
    } catch (error) {
      toaster.show(error.message || "Goal creation failed", "error");
    }
  }

  async function updateGoal(id, patch) {
    try {
      await updateGoalAPI(id, patch);

      setGoals((prev) =>
        prev.map((goal) =>
          goal.id === id ? { ...goal, ...patch } : goal
        )
      );

      toaster.show("Goal updated successfully", "success");
    } catch (error) {
      toaster.show(error.message || "Goal update failed", "error");
    }
  }

  async function deleteGoal(id) {
    try {
      await deleteGoalAPI(id);

      setGoals((prev) => prev.filter((goal) => goal.id !== id));
      toaster.show("Goal deleted", "success");
    } catch (error) {
      toaster.show(error.message || "Goal deletion failed", "error");
    }
  }


  async function addRecurring(recurringItem) {
    try {
      const response = await createRecurring(recurringItem);

      setRecurring((prev) => [response.recurring, ...prev]);

      toaster.show("Recurring rule created", "success");
    } catch (error) {
      toaster.show(
        error.message || "Recurring rule creation failed",
        "error"
      );
    }
  }


  async function updateRecurringItem(id, patch) {
    try {
      await updateRecurring(id, patch);

      setRecurring((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, ...patch } : item
        )
      );

      toaster.show("Recurring rule updated", "success");
    } catch (error) {
      toaster.show(
        error.message || "Recurring rule update failed",
        "error"
      );
    }
  }

  async function deleteRecurringItem(id) {
    try {
      await deleteRecurring(id);

      setRecurring((prev) =>
        prev.filter((item) => item.id !== id)
      );

      toaster.show("Recurring rule deleted", "success");
    } catch (error) {
      toaster.show(
        error.message || "Recurring rule deletion failed",
        "error"
      );
    }
  }



  function handleLogout() {
    localStorage.removeItem("arthflow_token");
    localStorage.removeItem("arthflow_user");
    setProfileOpen(false);
    setUser(null);
    setTab("dashboard");
  }


  async function resetAll() {
    if (!confirm("Clear ALL data? This cannot be undone.")) return;

    try {
      const token = localStorage.getItem("arthflow_token");

      const headers = {
        Authorization: `Bearer ${token}`,
      };

      async function deleteRecords(url, records) {
        for (const item of records) {
          const response = await fetch(`${url}/${item.id}`, {
            method: "DELETE",
            headers,
          });

          if (!response.ok) {
            const result = await response.json();
            throw new Error(result.message || "Unable to delete data");
          }
        }
      }

      await deleteRecords(
        `${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api/transactions`,
        transactions
      );

      await deleteRecords(
        `${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api/goals`,
        goals
      );

      await deleteRecords(
        `${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api/recurring`,
        recurring
      );

      setTransactions([]);
      setGoals([]);
      setRecurring([]);
      setBudgets(DEFAULT_BUDGETS);

      toaster.show("All data cleared successfully", "success");
    } catch (error) {
      toaster.show(
        error.message || "Unable to reset data",
        "error"
      );
    }
  }


  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const t of transactions) {
      if (t.type === "income") income += Number(t.amount);
      else expense += Number(t.amount);
    }
    return { income, expense, balance: income - expense };
  }, [transactions]);

  if (!user) {
    return <Auth onLogin={setUser} />;
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-white/80 backdrop-blur-md border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center shadow-sm">
              <Wallet className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-lg leading-tight text-slate-900">ArthFlow</h1>
              <p className="text-[11px] text-slate-500 leading-tight">Track Today. Thrive Tomorrow.</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs sm:text-sm shrink-0">
            <div className="flex items-center gap-2 rounded-full bg-slate-50 border border-slate-200 px-3 py-1.5">
              <span className="text-[10px] uppercase tracking-widest font-semibold text-slate-500">
                Total
              </span>
              <span
                className={`font-semibold tabular-nums text-sm ${totals.balance >= 0 ? "text-slate-900" : "text-rose-600"
                  }`}
              >
                {new Intl.NumberFormat(undefined, {
                  style: "currency",
                  currency: settings.currency,
                  maximumFractionDigits: 0,
                }).format(totals.balance)}
              </span>
            </div>
            <div className="relative">
              <button
                onClick={() => setProfileOpen(!profileOpen)}
                className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 hover:bg-slate-50"
              >
                <UserCircle className="w-5 h-5 text-brand-700" />

                <span className="font-medium text-slate-700">
                  {user?.full_name || "My Account"}
                </span>

                <ChevronDown className="w-4 h-4 text-slate-500" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-xl border border-slate-200 bg-white shadow-xl p-4 z-50">
                  <div className="border-b border-slate-100 pb-3 mb-3">
                    <p className="font-semibold text-slate-900">
                      {user?.full_name}
                    </p>
                    <p className="text-xs text-slate-500 mt-1 break-all">
                      {user?.email}
                    </p>
                    <p className="text-xs text-slate-400 mt-2">
                      User ID: {user?.id}
                    </p>
                  </div>

                  <button
                    onClick={handleLogout}
                    className="flex items-center gap-2 w-full rounded-lg px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
                  >
                    <LogOut className="w-4 h-4" />
                    Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <nav className="max-w-7xl mx-auto px-2 sm:px-4 overflow-x-auto">
          <div className="flex gap-1 pb-1">
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-t-lg whitespace-nowrap transition border-b-2 ${active
                    ? "text-brand-700 border-brand-600 bg-brand-50/60"
                    : "text-slate-600 border-transparent hover:text-slate-900 hover:bg-slate-100"
                    }`}
                >
                  <Icon className="w-4 h-4" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </nav>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {tab === "dashboard" && (
          <Dashboard
            transactions={transactions}
            budgets={budgets}
            goals={goals}
            alerts={alerts}
            currency={settings.currency}
            onAddTransaction={addTransaction}
            onSwitchTab={setTab}
          />
        )}
        {tab === "transactions" && (
          <Transactions
            transactions={transactions}
            onAdd={addTransaction}
            onUpdate={updateTransaction}
            onDelete={deleteTransaction}
            currency={settings.currency}
          />
        )}
        {tab === "goals" && (
          <Goals
            goals={goals}
            setGoals={setGoals}
            onAddGoal={addGoal}
            onUpdateGoal={updateGoal}
            onDeleteGoal={deleteGoal}
            currency={settings.currency}
            toaster={toaster}
          />
        )}
        {tab === "recurring" && (
          <Recurring
            recurring={recurring}
            setRecurring={setRecurring}
            currency={settings.currency}
            toaster={toaster}
            onAddRecurring={addRecurring}
            onUpdateRecurring={updateRecurringItem}
            onDeleteRecurring={deleteRecurringItem}
          />
        )}
        {tab === "report" && (
          <Report transactions={transactions} budgets={budgets} currency={settings.currency} />
        )}
        {tab === "settings" && (
          <SettingsPanel
            budgets={budgets}
            setBudgets={setBudgets}
            settings={settings}
            setSettings={setSettings}
            transactions={transactions}
            goals={goals}
            recurring={recurring}
            onReset={resetAll}
            toaster={toaster}
          />
        )}
      </main>

      <footer className="text-center text-xs text-slate-400 py-4">
        ArthFlow • Developed with ❤️ by mishrasaurabh
      </footer>

      <Toaster items={toaster.items} onDismiss={toaster.dismiss} />
    </div>
  );
}
