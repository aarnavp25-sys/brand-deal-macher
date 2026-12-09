"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Method = "upi" | "card" | "netbanking";

const METHODS: { id: Method; label: string; hint: string }[] = [
  { id: "upi", label: "UPI", hint: "GPay, PhonePe, Paytm" },
  { id: "card", label: "Card", hint: "Visa, Mastercard, RuPay" },
  { id: "netbanking", label: "Netbanking", hint: "All Indian banks" },
];

const UPI_SAMPLES = ["demo@okaxis", "kindred@okicici", "success@razorpay"];
const BANKS = ["HDFC Bank", "ICICI Bank", "State Bank of India", "Axis Bank"];

/** Opens the page's dummy checkout modal from any button on `/results/[id]`. */
export function openUnlockModal() {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("kindred:open-unlock"));
}

export function UnlockButton({ label = "Unlock creators — ₹99", className = "btn btn-primary h-[52px] px-7 text-base" }: { label?: string; className?: string }) {
  return (
    <button type="button" onClick={openUnlockModal} className={className}>
      {label}
    </button>
  );
}

export function UnlockModal({
  searchId,
  searchTitle,
  creatorCount,
  priceInr = 99,
  autoOpen = false,
}: {
  searchId: string;
  searchTitle: string;
  creatorCount: number;
  priceInr?: number;
  autoOpen?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(autoOpen);
  const [method, setMethod] = useState<Method>("upi");
  const [upiId, setUpiId] = useState("demo@okaxis");
  const [bank, setBank] = useState(BANKS[0]);
  const [cardName, setCardName] = useState("Aarnav Demo");
  const [simulateFail, setSimulateFail] = useState(false);
  const [stage, setStage] = useState<"idle" | "processing" | "success">("idle");
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{ payment_id: string; order_id: string } | null>(null);

  useEffect(() => {
    const onOpen = () => {
      setError(null);
      setStage("idle");
      setOpen(true);
    };
    window.addEventListener("kindred:open-unlock", onOpen);
    return () => window.removeEventListener("kindred:open-unlock", onOpen);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && stage !== "processing") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, stage]);

  async function handlePay(e: React.FormEvent) {
    e.preventDefault();
    if (stage === "processing") return;
    setError(null);
    setStage("processing");

    const label = method === "upi" ? upiId.trim() || "demo@okaxis" : method === "netbanking" ? bank : `Card •••• 4242 (${cardName.trim() || "Demo"})`;

    // Short simulated gateway verification delay so the demo feels authentic.
    await new Promise((r) => setTimeout(r, 750));

    try {
      const res = await fetch("/api/payments/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          search_id: searchId,
          method,
          label,
          simulate_fail: simulateFail,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; payment_id?: string; order_id?: string };
      if (!res.ok || !data.ok) {
        setStage("idle");
        setError(data.error || "Payment could not be completed.");
        return;
      }
      setReceipt({ payment_id: data.payment_id ?? "pay_demo", order_id: data.order_id ?? "order_demo" });
      setStage("success");
      setTimeout(() => {
        setOpen(false);
        router.refresh();
      }, 900);
    } catch {
      setStage("idle");
      setError("Network error while verifying demo payment.");
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="unlock-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && stage !== "processing") setOpen(false);
      }}
    >
      <div className="w-full max-w-[460px] overflow-hidden rounded-[26px] border border-line bg-bg text-ink shadow-[var(--shadow)]">
        <div className="bg-espresso px-6 py-5 text-espresso-ink">
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="mono inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em]">
                <span className="size-1.5 rounded-full bg-accent" aria-hidden />
                Demo Payment · No real charge
              </span>
              <h2 id="unlock-modal-title" className="title mt-3 text-xl">
                Unlock {creatorCount} {creatorCount === 1 ? "creator" : "creators"}
              </h2>
              <p className="mt-0.5 truncate text-sm opacity-75">{searchTitle || "Your search"}</p>
            </div>
            <button
              type="button"
              onClick={() => stage !== "processing" && setOpen(false)}
              aria-label="Close payment modal"
              className="grid size-8 place-items-center rounded-full bg-white/10 text-sm transition-colors hover:bg-white/20"
            >
              ✕
            </button>
          </div>
          <div className="mt-4 flex items-baseline justify-between border-t border-white/10 pt-3">
            <span className="text-xs uppercase tracking-wider opacity-75">Total payable</span>
            <span className="num-apple text-2xl font-bold">₹{priceInr}</span>
          </div>
        </div>

        {stage === "success" ? (
          <div className="p-6 text-center">
            <div className="mx-auto grid size-12 place-items-center rounded-full bg-ok/15 text-xl font-bold text-ok">✓</div>
            <h3 className="title mt-4 text-xl">Payment successful</h3>
            <p className="mt-1 text-sm text-muted">Handles, reel links, and direct contacts are now unlocked.</p>
            {receipt && (
              <div className="mono mt-4 rounded-xl bg-surface px-4 py-3 text-left text-xs text-muted">
                <div>Payment ID: {receipt.payment_id}</div>
                <div className="mt-1">Order ID: {receipt.order_id}</div>
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                router.refresh();
              }}
              className="btn btn-primary mt-5 h-11 w-full text-sm"
            >
              View unlocked creators →
            </button>
          </div>
        ) : (
          <form onSubmit={handlePay} className="p-6">
            <p className="mono text-[11px] uppercase tracking-[0.1em] text-muted">Choose a demo payment method</p>
            <div className="mt-2.5 grid grid-cols-3 gap-2">
              {METHODS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setMethod(m.id);
                    setError(null);
                  }}
                  className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${
                    method === m.id ? "border-espresso bg-espresso text-espresso-ink" : "border-line bg-surface text-ink hover:bg-surface-2"
                  }`}
                >
                  <div className="text-sm font-semibold">{m.label}</div>
                  <div className={`mt-0.5 text-[11px] leading-tight ${method === m.id ? "opacity-75" : "text-muted"}`}>{m.hint}</div>
                </button>
              ))}
            </div>

            {method === "upi" && (
              <div className="mt-4 rounded-2xl bg-surface p-4">
                <label htmlFor="demo-upi-id" className="block text-xs font-semibold text-muted">
                  UPI ID (Demo)
                </label>
                <input
                  id="demo-upi-id"
                  type="text"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="yourname@okaxis"
                  className="mt-1.5 w-full rounded-[12px] border border-line bg-bg px-3.5 py-2.5 text-sm outline-none focus:border-espresso"
                />
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {UPI_SAMPLES.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setUpiId(s)}
                      className={`rounded-full px-2.5 py-1 text-xs transition-colors ${
                        upiId === s ? "bg-espresso text-espresso-ink" : "bg-bg text-muted hover:text-ink"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {method === "card" && (
              <div className="mt-4 grid gap-3 rounded-2xl bg-surface p-4 text-sm">
                <div>
                  <span className="block text-xs font-semibold text-muted">Test Card Number</span>
                  <input
                    type="text"
                    readOnly
                    value="4242  ••••  ••••  4242"
                    className="mono mt-1 w-full rounded-[12px] border border-line bg-bg px-3.5 py-2 text-sm text-muted"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <span className="block text-xs font-semibold text-muted">Expiry</span>
                    <input type="text" readOnly value="12 / 28" className="mono mt-1 w-full rounded-[12px] border border-line bg-bg px-3.5 py-2 text-sm text-muted" />
                  </div>
                  <div>
                    <span className="block text-xs font-semibold text-muted">CVV</span>
                    <input type="text" readOnly value="123" className="mono mt-1 w-full rounded-[12px] border border-line bg-bg px-3.5 py-2 text-sm text-muted" />
                  </div>
                </div>
                <div>
                  <label htmlFor="demo-card-name" className="block text-xs font-semibold text-muted">
                    Name on card
                  </label>
                  <input
                    id="demo-card-name"
                    type="text"
                    value={cardName}
                    onChange={(e) => setCardName(e.target.value)}
                    className="mt-1 w-full rounded-[12px] border border-line bg-bg px-3.5 py-2 text-sm outline-none focus:border-espresso"
                  />
                </div>
              </div>
            )}

            {method === "netbanking" && (
              <div className="mt-4 rounded-2xl bg-surface p-4">
                <p className="text-xs font-semibold text-muted">Select demo bank</p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {BANKS.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setBank(b)}
                      className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors ${
                        bank === b ? "border-espresso bg-espresso text-espresso-ink" : "border-line bg-bg text-ink hover:bg-surface-2"
                      }`}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs text-muted">
              <input
                type="checkbox"
                checked={simulateFail}
                onChange={(e) => setSimulateFail(e.target.checked)}
                className="size-3.5 accent-accent"
              />
              Simulate failed bank response (for testing)
            </label>

            {error && (
              <p role="alert" className="mt-3 rounded-xl bg-accent-soft px-3.5 py-2.5 text-xs font-semibold text-accent-text">
                {error}
              </p>
            )}

            <button type="submit" disabled={stage === "processing"} className="btn btn-primary mt-5 h-12 w-full text-base">
              {stage === "processing" ? "Verifying demo payment…" : `Pay ₹${priceInr} (Demo)`}
            </button>
            <p className="mt-2.5 text-center text-[11px] text-muted">
              Instant unlock for this search · Simulated gateway for OJT demo
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
