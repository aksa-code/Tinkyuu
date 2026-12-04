"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { CoupleAvatars } from "@/components/CoupleAvatars";
import {
  BellIcon,
  BudgetIcon,
  GoalIcon,
  HomeIcon,
  LogoutIcon,
  ReportIcon,
  SettingsIcon,
  TinkyuMark,
  WalletIcon,
} from "@/components/Icons";
import { ModalDialog } from "@/components/ModalDialog";
import { PasscodeGate, type AuthStatusPayload } from "@/components/PasscodeGate";
import { ErrorState, LoadingState } from "@/components/StateViews";
import { QuickThemeButton } from "@/components/ThemeToggle";
import { TransactionForm } from "@/components/TransactionForm";
import { TransactionHistoryDialog } from "@/components/TransactionHistoryDialog";
import { TransactionModal } from "@/components/TransactionModal";
import { BudgetsView } from "@/components/views/BudgetsView";
import { GoalsView } from "@/components/views/GoalsView";
import { OverviewView, type NavTab } from "@/components/views/OverviewView";
import { ReportsView } from "@/components/views/ReportsView";
import { SettingsView } from "@/components/views/SettingsView";
import { WalletsView } from "@/components/views/WalletsView";
import { formatIDR, getBudgetCycle, isDateInRange } from "@/lib/format";
import { computeWalletBalances } from "@/lib/wallets";
import type { Category, SharedTransaction, WorkspaceBundle } from "@/types/tinkyu";

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  shortLabel: string;
  group: "main" | "settings";
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "beranda", label: "Beranda", shortLabel: "Beranda", group: "main", Icon: HomeIcon },
  { id: "dompet", label: "Dompet", shortLabel: "Dompet", group: "main", Icon: WalletIcon },
  { id: "anggaran", label: "Anggaran", shortLabel: "Anggaran", group: "main", Icon: BudgetIcon },
  { id: "laporan", label: "Laporan", shortLabel: "Laporan", group: "main", Icon: ReportIcon },
  { id: "goals", label: "Goals", shortLabel: "Goals", group: "main", Icon: GoalIcon },
  { id: "pengaturan", label: "Pengaturan", shortLabel: "Atur", group: "settings", Icon: SettingsIcon },
];

export function TinkyuApp() {
  const [authStatus, setAuthStatus] = useState<AuthStatusPayload | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState("");

  const [bundle, setBundle] = useState<WorkspaceBundle | null>(null);
  const [bundleLoading, setBundleLoading] = useState(false);
  const [bundleError, setBundleError] = useState("");

  const [activeTab, setActiveTab] = useState<NavTab>("beranda");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [hideAmounts, setHideAmounts] = useState(false);

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<SharedTransaction | null>(null);
  const [goalCreateExternal, setGoalCreateExternal] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);

  const fetchAuthStatus = useCallback(async () => {
    setAuthLoading(true);
    setAuthError("");
    try {
      const res = await fetch("/api/auth/status", { cache: "no-store" });
      const data = (await res.json()) as AuthStatusPayload;
      setAuthStatus(data);
    } catch {
      setAuthError("Gagal memeriksa status ruang kerja. Periksa koneksi jaringan Anda.");
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const fetchWorkspace = useCallback(async () => {
    setBundleLoading(true);
    setBundleError("");
    try {
      const res = await fetch("/api/workspace", { cache: "no-store" });
      if (res.status === 401) {
        await fetchAuthStatus();
        return;
      }
      const data = (await res.json()) as WorkspaceBundle & { message?: string };
      if (!res.ok) {
        setBundleError(data.message || "Gagal memuat data ruang bersama.");
        return;
      }
      setBundle(data);
    } catch {
      setBundleError("Tidak dapat memuat data dari server. Coba beberapa saat lagi.");
    } finally {
      setBundleLoading(false);
    }
  }, [fetchAuthStatus]);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/status", { cache: "no-store" })
      .then((res) => res.json() as Promise<AuthStatusPayload>)
      .then((data) => {
        if (!active) return;
        setAuthStatus(data);
        setAuthError("");
      })
      .catch(() => {
        if (!active) return;
        setAuthError("Gagal memeriksa status ruang kerja. Periksa koneksi jaringan Anda.");
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1280px)");
    const handleChange = (event: MediaQueryListEvent) => {
      if (event.matches) setTxModalOpen(false);
    };
    media.addEventListener("change", handleChange);
    return () => media.removeEventListener("change", handleChange);
  }, []);

  useEffect(() => {
    if (!authStatus?.configured || !authStatus?.authenticated) return;
    let active = true;
    fetch("/api/workspace", { cache: "no-store" })
      .then(async (res) => {
        if (!active) return;
        if (res.status === 401) {
          await fetchAuthStatus();
          return;
        }
        const data = (await res.json()) as WorkspaceBundle & { message?: string };
        if (!res.ok) {
          setBundleError(data.message || "Gagal memuat data ruang bersama.");
          return;
        }
        setBundle(data);
        setBundleError("");
      })
      .catch(() => {
        if (!active) return;
        setBundleError("Tidak dapat memuat data dari server. Coba beberapa saat lagi.");
      })
      .finally(() => {
        if (active) setBundleLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authStatus?.configured, authStatus?.authenticated, fetchAuthStatus]);

  const handleLock = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setBundle(null);
    await fetchAuthStatus();
  };

  const handleCategoryCreated = useCallback((category: Category) => {
    setBundle((prev) => {
      if (!prev) return prev;
      if (prev.categories.some((item) => item.id === category.id)) return prev;
      return { ...prev, categories: [...prev.categories, category] };
    });
  }, []);

  const handleTransactionSaved = useCallback(
    (transaction?: SharedTransaction, deletedId?: string) => {
      setBundle((prev) => {
        if (!prev) return prev;

        let nextTransactions: SharedTransaction[];
        if (deletedId) {
          nextTransactions = prev.transactions.filter((tx) => tx.id !== deletedId);
        } else {
          if (!transaction) return prev;
          const exists = prev.transactions.some((tx) => tx.id === transaction.id);
          nextTransactions = exists
            ? prev.transactions.map((tx) => (tx.id === transaction.id ? transaction : tx))
            : [transaction, ...prev.transactions];

          nextTransactions.sort((a, b) => {
            if (a.occurred_at !== b.occurred_at) {
              return a.occurred_at < b.occurred_at ? 1 : -1;
            }
            if (a.created_at !== b.created_at) {
              return a.created_at < b.created_at ? 1 : -1;
            }
            return 0;
          });
        }

        return {
          ...prev,
          transactions: nextTransactions,
          walletBalances: computeWalletBalances(
            prev.wallets,
            prev.walletAdjustments,
            nextTransactions
          ),
        };
      });
    },
    []
  );

  const budgetAlerts = useMemo(() => {
    if (!bundle) return [];
    const cycle = getBudgetCycle(bundle.workspace.cycle_start_day, 0);
    const spentMap = new Map<string, number>();

    for (const tx of bundle.transactions) {
      if (tx.type !== "expense" || !tx.category_id) continue;
      if (!isDateInRange(tx.occurred_at, cycle.startDate, cycle.endDate)) continue;
      spentMap.set(tx.category_id, (spentMap.get(tx.category_id) ?? 0) + tx.amount);
    }

    const items: Array<{ id: string; title: string; detail: string; level: "warn" | "over" | "ok" }> = [];
    for (const cat of bundle.categories) {
      if (cat.monthly_limit <= 0) continue;
      const spent = spentMap.get(cat.id) ?? 0;
      const pct = Math.round((spent / cat.monthly_limit) * 100);
      if (spent > cat.monthly_limit) {
        items.push({
          id: `over-${cat.id}`,
          title: `${cat.name} melebihi batas (${pct}%)`,
          detail: `Terpakai ${formatIDR(spent)} dari batas ${formatIDR(cat.monthly_limit)}.`,
          level: "over",
        });
      } else if (pct >= 80) {
        items.push({
          id: `warn-${cat.id}`,
          title: `${cat.name} mendekati batas (${pct}%)`,
          detail: `Terpakai ${formatIDR(spent)} dari batas ${formatIDR(cat.monthly_limit)}.`,
          level: "warn",
        });
      }
    }

    for (const goal of bundle.goals) {
      if (goal.status === "completed") {
        items.push({
          id: `goal-${goal.id}`,
          title: `Goal "${goal.title}" tercapai`,
          detail: `Dana terkumpul ${formatIDR(goal.current_amount)}.`,
          level: "ok",
        });
      }
    }

    return items;
  }, [bundle]);

  if (authLoading && !authStatus) {
    return (
      <main id="main-content" className="min-h-dvh flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <LoadingState message="Menyiapkan ruang bersama Tinkyu..." />
        </div>
      </main>
    );
  }

  if (authError) {
    return (
      <main id="main-content" className="min-h-dvh flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <ErrorState message={authError} onRetry={() => void fetchAuthStatus()} />
        </div>
      </main>
    );
  }

  if (!authStatus || !authStatus.configured || authStatus.schemaReady === false || !authStatus.authenticated) {
    return (
      <PasscodeGate
        status={
          authStatus ?? {
            configured: false,
            initialized: false,
            authenticated: false,
          }
        }
        onSuccess={() => void fetchAuthStatus()}
        onRetryStatus={() => void fetchAuthStatus()}
      />
    );
  }

  const focusTransactionPanel = () => {
    const panel = document.getElementById("transaction-panel");
    if (!panel) return false;

    panel.scrollIntoView({ behavior: "smooth", block: "start" });
    window.requestAnimationFrame(() => {
      panel.querySelector<HTMLInputElement>('input[inputmode="numeric"]')?.focus();
    });
    return true;
  };

  const isDesktopViewport = () =>
    typeof window !== "undefined" && window.matchMedia("(min-width: 1280px)").matches;

  const openNewTransaction = () => {
    setEditingTx(null);

    if (isDesktopViewport() && focusTransactionPanel()) {
      setTxModalOpen(false);
      return;
    }

    setTxModalOpen(true);
  };

  const openEditTransaction = (tx: SharedTransaction) => {
    setEditingTx(tx);

    if (isDesktopViewport() && focusTransactionPanel()) {
      setTxModalOpen(false);
      return;
    }

    setTxModalOpen(true);
  };

  const openNewTransactionFromHistory = () => {
    setHistoryOpen(false);
    window.setTimeout(openNewTransaction, 0);
  };

  const openEditTransactionFromHistory = (tx: SharedTransaction) => {
    setHistoryOpen(false);
    window.setTimeout(() => openEditTransaction(tx), 0);
  };

  const openNewGoal = () => {
    setActiveTab("goals");
    setGoalCreateExternal(true);
  };

  const openWalletPage = () => {
    setTxModalOpen(false);
    setEditingTx(null);
    setActiveTab("dompet");
  };

  const mainNavItems = NAV_ITEMS.filter((i) => i.group === "main");
  const settingsNavItem = NAV_ITEMS.find((i) => i.id === "pengaturan")!;
  const mobileBottomItems = NAV_ITEMS.filter((i) => i.id !== "pengaturan");

  return (
    <div className="min-h-dvh flex flex-col md:flex-row text-[var(--text-primary)]">
      {/* Desktop & tablet navigation rail */}
      <aside
        aria-label="Navigasi ruang bersama"
        className={`hidden md:flex md:flex-col md:justify-between md:sticky md:top-0 md:h-dvh shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-[width] ${
          sidebarCollapsed ? "md:w-[82px]" : "md:w-60 lg:w-64"
        }`}
      >
        <div className="p-4 space-y-6">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("beranda")}
              aria-label="Tinkyu, kembali ke Beranda"
              title="Ke Beranda"
              className="flex min-h-[44px] min-w-0 items-center gap-2.5 rounded-xl px-1 hover:bg-[var(--bg-hover)]"
            >
              <TinkyuMark />
              {!sidebarCollapsed ? (
                <span className="truncate text-lg font-bold tracking-tight">Tinkyu</span>
              ) : null}
            </button>
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              aria-expanded={!sidebarCollapsed}
              aria-label={sidebarCollapsed ? "Perluas bilah navigasi" : "Perkecil bilah navigasi"}
              title={sidebarCollapsed ? "Perluas menu" : "Perkecil menu"}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
            >
              {sidebarCollapsed ? "»" : "«"}
            </button>
          </div>

          <nav aria-label="Menu utama" className="space-y-4">
            <div>
              {!sidebarCollapsed ? (
                <p className="px-3 mb-1.5 text-[11px] font-semibold text-[var(--text-muted)]">
                  Ruang Bersama
                </p>
              ) : null}
              <ul className="space-y-1">
                {mainNavItems.map(({ id, label, Icon }) => {
                  const active = activeTab === id;
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        onClick={() => setActiveTab(id)}
                        aria-current={active ? "page" : undefined}
                        aria-label={label}
                        title={sidebarCollapsed ? label : undefined}
                        className={`flex w-full min-h-[44px] items-center gap-3 rounded-xl px-3 text-sm transition-colors ${
                          sidebarCollapsed ? "justify-center" : ""
                        } ${
                          active
                            ? "bg-[var(--nav-active-bg)] text-[var(--nav-active-text)] font-semibold"
                            : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] font-medium"
                        }`}
                      >
                        <Icon className="w-5 h-5 shrink-0" />
                        {!sidebarCollapsed ? <span className="truncate">{label}</span> : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div>
              {!sidebarCollapsed ? (
                <p className="px-3 mb-1.5 text-[11px] font-semibold text-[var(--text-muted)]">
                  Ruang & Akses
                </p>
              ) : null}
              <button
                type="button"
                onClick={() => setActiveTab("pengaturan")}
                aria-current={activeTab === "pengaturan" ? "page" : undefined}
                aria-label={settingsNavItem.label}
                title={sidebarCollapsed ? settingsNavItem.label : undefined}
                className={`flex w-full min-h-[44px] items-center gap-3 rounded-xl px-3 text-sm transition-colors ${
                  sidebarCollapsed ? "justify-center" : ""
                } ${
                  activeTab === "pengaturan"
                    ? "bg-[var(--nav-active-bg)] text-[var(--nav-active-text)] font-semibold"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] font-medium"
                }`}
              >
                <SettingsIcon className="w-5 h-5 shrink-0" />
                {!sidebarCollapsed ? <span>{settingsNavItem.label}</span> : null}
              </button>
            </div>
          </nav>
        </div>

        <div className="p-4 space-y-3 border-t border-[var(--border-subtle)]">
          {!sidebarCollapsed ? (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
              <CoupleAvatars
                avatarA={bundle?.workspace.partner_a_avatar ?? null}
                avatarB={bundle?.workspace.partner_b_avatar ?? null}
                onOpenProfileSettings={() => setActiveTab("pengaturan")}
              />
              <p className="mt-2 text-xs font-medium leading-relaxed text-[var(--text-secondary)]">
                Kelola keuangan lebih mudah bersama.
              </p>
            </div>
          ) : null}
          <button
            type="button"
            onClick={() => void handleLock()}
            aria-label="Kunci sesi dan keluar"
            title={sidebarCollapsed ? "Keluar / Kunci" : undefined}
            className={`flex w-full min-h-[44px] items-center gap-3 rounded-xl px-3 text-sm font-medium text-[var(--negative)] hover:bg-[var(--negative-bg)] transition-colors ${
              sidebarCollapsed ? "justify-center" : ""
            }`}
          >
            <LogoutIcon className="w-5 h-5 shrink-0" />
            {!sidebarCollapsed ? <span>Keluar</span> : null}
          </button>
        </div>
      </aside>

      {/* Main area + desktop transaction panel */}
      <div className="flex-1 flex min-w-0">
        <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-sm">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 py-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setActiveTab("beranda")}
                aria-label="Tinkyu, kembali ke Beranda"
                className="flex min-h-[44px] items-center gap-2 md:hidden"
              >
                <TinkyuMark className="w-8 h-8" />
                <span className="text-base font-bold tracking-tight">Tinkyu</span>
              </button>
              <div className="hidden md:block min-w-0">
                <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                  {bundle?.workspace.name ?? authStatus.workspaceName ?? "Ruang Tinkyu"}
                </p>
                {bundle ? (
                  <p className="text-xs text-[var(--text-muted)]">
                    Siklus {getBudgetCycle(bundle.workspace.cycle_start_day, 0).label}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <QuickThemeButton />

              <button
                type="button"
                onClick={() => setAlertsOpen(true)}
                aria-label={`Peringatan anggaran (${budgetAlerts.length})`}
                className="relative inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
              >
                <BellIcon className="w-5 h-5" />
                {budgetAlerts.length > 0 ? (
                  <span
                    aria-hidden="true"
                    className="absolute right-1.5 top-1.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--accent-lime)] px-1 text-[10px] font-bold text-[var(--accent-lime-ink)]"
                  >
                    {budgetAlerts.length}
                  </span>
                ) : null}
              </button>

              <CoupleAvatars
                avatarA={bundle?.workspace.partner_a_avatar ?? null}
                avatarB={bundle?.workspace.partner_b_avatar ?? null}
                onOpenProfileSettings={() => setActiveTab("pengaturan")}
              />
            </div>
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          aria-busy={bundleLoading}
          className="@container mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 pt-5 pb-28 md:pb-10"
        >
          {bundleError && !bundle ? (
            <ErrorState message={bundleError} onRetry={() => void fetchWorkspace()} />
          ) : !bundle ? (
            <LoadingState />
          ) : (
            <>
              {bundleError ? (
                <div
                  role="alert"
                  className="mb-4 flex flex-col gap-2 rounded-xl border border-[var(--negative)] bg-[var(--negative-bg)] px-4 py-3 text-sm text-[var(--negative)] sm:flex-row sm:items-center sm:justify-between"
                >
                  <p>{bundleError} Data sebelumnya masih ditampilkan.</p>
                  <button
                    type="button"
                    onClick={() => void fetchWorkspace()}
                    className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-lg border border-[var(--negative)] px-3 font-semibold"
                  >
                    Coba lagi
                  </button>
                </div>
              ) : null}

              {activeTab === "beranda" ? (
                <OverviewView
                  workspace={bundle.workspace}
                  categories={bundle.categories}
                  wallets={bundle.wallets}
                  walletBalances={bundle.walletBalances}
                  transactions={bundle.transactions}
                  goals={bundle.goals}
                  hideAmounts={hideAmounts}
                  onToggleHideAmounts={() => setHideAmounts((prev) => !prev)}
                  onNavigate={setActiveTab}
                  onOpenNewTransaction={openNewTransaction}
                  onOpenHistory={() => setHistoryOpen(true)}
                  onEditTransaction={openEditTransaction}
                  onOpenNewGoal={openNewGoal}
                  quickAdd={{
                    categories: bundle.categories,
                    wallets: bundle.wallets,
                    walletBalances: bundle.walletBalances,
                    onSaved: handleTransactionSaved,
                    onCategoryCreated: handleCategoryCreated,
                    onCreateWallet: openWalletPage,
                    onOpenFull: openNewTransaction,
                  }}
                />
              ) : null}

              {activeTab === "dompet" ? (
                <WalletsView
                  wallets={bundle.wallets}
                  walletBalances={bundle.walletBalances}
                  onRefresh={fetchWorkspace}
                />
              ) : null}

              {activeTab === "anggaran" ? (
                <BudgetsView
                  workspace={bundle.workspace}
                  categories={bundle.categories}
                  transactions={bundle.transactions}
                  hideAmounts={hideAmounts}
                  onRefresh={fetchWorkspace}
                />
              ) : null}

              {activeTab === "laporan" ? (
                <ReportsView
                  workspace={bundle.workspace}
                  categories={bundle.categories}
                  transactions={bundle.transactions}
                  hideAmounts={hideAmounts}
                  onOpenNewTransaction={openNewTransaction}
                />
              ) : null}

              {activeTab === "goals" ? (
                <GoalsView
                  goals={bundle.goals}
                  goalEntries={bundle.goalEntries}
                  hideAmounts={hideAmounts}
                  createOpenExternal={goalCreateExternal}
                  onCloseCreateExternal={() => setGoalCreateExternal(false)}
                  onRefresh={fetchWorkspace}
                />
              ) : null}

              {activeTab === "pengaturan" ? (
                <SettingsView
                  key={`${bundle.workspace.name}-${bundle.workspace.cycle_start_day}`}
                  bundle={bundle}
                  onRefresh={fetchWorkspace}
                  onLockWorkspace={handleLock}
                />
              ) : null}
            </>
          )}
        </main>
        </div>

        {bundle ? (
          <aside
            id="transaction-panel"
            aria-label="Catat transaksi bersama"
            className="hidden xl:flex xl:w-[380px] xl:shrink-0 xl:flex-col xl:sticky xl:top-0 xl:h-dvh border-l border-[var(--border-subtle)] bg-[var(--bg-surface)]"
          >
            <div className="border-b border-[var(--border-subtle)] px-5 py-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold tracking-tight">
                    {editingTx ? "Ubah Transaksi" : "Catat Transaksi"}
                  </h2>
                  <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
                    {editingTx
                      ? "Perbarui catatan yang sudah ada."
                      : "Langsung masuk ke anggaran bersama."}
                  </p>
                </div>
                {editingTx ? (
                  <button
                    type="button"
                    onClick={() => setEditingTx(null)}
                    className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-lg border border-[var(--border-strong)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                  >
                    Batal
                  </button>
                ) : (
                  <span className="shrink-0 rounded-full bg-[var(--nav-active-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--nav-active-text)]">
                    Bersama
                  </span>
                )}
              </div>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto px-5 py-5">
              <TransactionForm
                key={editingTx?.id ?? "new"}
                categories={bundle.categories}
                wallets={bundle.wallets}
                walletBalances={bundle.walletBalances}
                editingTransaction={editingTx}
                onSaved={handleTransactionSaved}
                onCategoryCreated={handleCategoryCreated}
                onDone={() => setEditingTx(null)}
                onCreateWallet={openWalletPage}
                variant="panel"
              />
            </div>
          </aside>
        ) : null}
      </div>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Navigasi bawah mobile"
        className="fixed bottom-0 inset-x-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] md:hidden pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="grid grid-cols-5">
          {mobileBottomItems.map(({ id, shortLabel, Icon }) => {
            const active = activeTab === id;
            return (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => setActiveTab(id)}
                  aria-current={active ? "page" : undefined}
                  className={`flex w-full min-h-[58px] flex-col items-center justify-center gap-0.5 px-1 text-[11px] transition-colors ${
                    active
                      ? "text-[var(--positive)] font-semibold"
                      : "text-[var(--text-secondary)] font-medium"
                  }`}
                >
                  <span
                    className={`inline-flex h-7 w-11 items-center justify-center rounded-full ${
                      active ? "bg-[var(--nav-active-bg)] text-[var(--nav-active-text)]" : ""
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <span className="truncate max-w-full">{shortLabel}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {bundle ? (
        <TransactionModal
          key={`${txModalOpen ? "open" : "closed"}-${editingTx?.id ?? "new"}`}
          open={txModalOpen}
          onClose={() => setTxModalOpen(false)}
          categories={bundle.categories}
          wallets={bundle.wallets}
          walletBalances={bundle.walletBalances}
          editingTransaction={editingTx}
          onSaved={handleTransactionSaved}
          onCategoryCreated={handleCategoryCreated}
          onCreateWallet={openWalletPage}
        />
      ) : null}

      {bundle ? (
        <TransactionHistoryDialog
          open={historyOpen}
          onClose={() => setHistoryOpen(false)}
          workspace={bundle.workspace}
          categories={bundle.categories}
          wallets={bundle.wallets}
          transactions={bundle.transactions}
          hideAmounts={hideAmounts}
          onOpenNewTransaction={openNewTransactionFromHistory}
          onEditTransaction={openEditTransactionFromHistory}
        />
      ) : null}

      <ModalDialog
        open={alertsOpen}
        onClose={() => setAlertsOpen(false)}
        title="Peringatan Anggaran & Goals"
        subtitle="Ringkasan status batas kategori siklus ini dan pencapaian goal."
      >
        {budgetAlerts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)]/50 p-5 text-center">
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              Belum ada peringatan anggaran
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Peringatan akan muncul otomatis bila ada kategori yang mencapai 80% batas atau goal yang tercapai.
            </p>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {budgetAlerts.map((alert) => (
              <li
                key={alert.id}
                className={`rounded-xl border p-3.5 ${
                  alert.level === "over"
                    ? "border-[var(--negative)]/40 bg-[var(--negative-bg)]"
                    : alert.level === "warn"
                      ? "border-[var(--warning)]/40 bg-[var(--warning-bg)]"
                      : "border-[var(--positive)]/40 bg-[var(--positive-bg)]"
                }`}
              >
                <p className="text-sm font-semibold text-[var(--text-primary)]">{alert.title}</p>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{alert.detail}</p>
              </li>
            ))}
          </ul>
        )}
      </ModalDialog>
    </div>
  );
}
