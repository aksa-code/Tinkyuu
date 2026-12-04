import { WalletGlyph } from "@/components/Icons";
import { formatIDR } from "@/lib/format";
import { WALLET_KIND_LABELS } from "@/lib/wallets";
import type { Wallet } from "@/types/tinkyu";

interface WalletFaceProps {
  wallet: Wallet;
  balance: number;
  size?: "sm" | "md";
  hideAmounts?: boolean;
}

function patternFor(kind: Wallet["kind"]): {
  backgroundImage: string;
  backgroundSize?: string;
} {
  const overlay = "linear-gradient(135deg, rgba(15,23,42,0.52), rgba(15,23,42,0.78))";

  switch (kind) {
    case "cash":
      return {
        backgroundImage: `${overlay}, repeating-linear-gradient(135deg, rgba(255,255,255,0.14) 0 2px, transparent 2px 14px)`,
      };
    case "bank":
      return {
        backgroundImage: `${overlay}, linear-gradient(to bottom, transparent 56%, rgba(255,255,255,0.22) 56% 63%, transparent 63%)`,
      };
    case "ewallet":
      return {
        backgroundImage: `${overlay}, radial-gradient(circle at 88% 12%, rgba(255,255,255,0.24) 0 18%, transparent 19%), radial-gradient(circle at 6% 92%, rgba(255,255,255,0.18) 0 22%, transparent 23%)`,
      };
    default:
      return {
        backgroundImage: `${overlay}, radial-gradient(rgba(255,255,255,0.18) 1px, transparent 1px)`,
        backgroundSize: "auto, 12px 12px",
      };
  }
}

export function WalletFace({
  wallet,
  balance,
  size = "md",
  hideAmounts = false,
}: WalletFaceProps) {
  const compact = size === "sm";
  const pattern = patternFor(wallet.kind);

  return (
    <div
      className={`relative overflow-hidden rounded-2xl text-white shadow-sm ring-1 ring-black/10 ${
        compact ? "p-4" : "p-5"
      }`}
      style={{
        backgroundColor: wallet.color,
        backgroundImage: pattern.backgroundImage,
        backgroundSize: pattern.backgroundSize,
      }}
    >
      <div className="relative z-10 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={`truncate font-semibold ${compact ? "text-sm" : "text-base"}`}>
            {wallet.name}
          </p>
          <p className={`mt-0.5 text-white/75 ${compact ? "text-[11px]" : "text-xs"}`}>
            {WALLET_KIND_LABELS[wallet.kind]}
            {wallet.include_in_total ? "" : " · tidak dihitung"}
          </p>
        </div>
        <span
          className={`grid shrink-0 place-items-center rounded-full bg-white/15 backdrop-blur-sm ${
            compact ? "h-8 w-8" : "h-10 w-10"
          }`}
        >
          <WalletGlyph
            icon={wallet.icon}
            className={compact ? "h-4 w-4" : "h-5 w-5"}
          />
        </span>
      </div>

      <div className={compact ? "mt-5" : "mt-8"}>
        <p
          className={`text-white/70 uppercase tracking-wide ${
            compact ? "text-[10px]" : "text-xs"
          }`}
        >
          Saldo
        </p>
        <p
          className={`mt-1 font-semibold tabular-nums ${
            compact ? "text-lg" : "text-2xl"
          }`}
        >
          {hideAmounts ? "••••" : formatIDR(balance)}
        </p>
      </div>

      {!compact && (
        <p className="relative z-10 mt-4 flex items-center gap-1.5 text-[11px] text-white/60">
          <span className="h-1.5 w-1.5 rounded-full bg-white/50" />
          {wallet.include_in_total
            ? "Masuk total saldo"
            : "Tidak masuk total saldo"}
        </p>
      )}
    </div>
  );
}
