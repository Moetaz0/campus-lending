import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { api } from "../api.js";
import { Button, EmptyState, PageHeader, Spinner, StatusPill, fmtDate, useToast } from "../components/ui.jsx";

const KPIS = [
  { key: "total_items", label: "Total items" },
  { key: "available_items", label: "Available now" },
  { key: "pending_requests", label: "Pending requests" },
  { key: "active_loans", label: "Active loans" },
  { key: "overdue_count", label: "Overdue", warn: true },
];
const STATUS_COLORS = {
  PENDING: "#d99a00", APPROVED: "#2f9e44", REJECTED: "#d6336c", RETURNED: "#3b7ddd", OVERDUE: "#e8590c",
};

function SegmentBar({ value, max, color }) {
  const filled = max ? Math.max(value ? 1 : 0, Math.round((value / max) * 20)) : 0;
  return (
    <div className="flex gap-px" aria-hidden>
      {Array.from({ length: 20 }, (_, i) => (
        <span key={i} className="h-3 flex-1 max-w-3" style={{ background: i < filled ? color : "#dbe1ec" }} />
      ))}
    </div>
  );
}

export default function Dashboard() {
  const notify = useToast();
  const [category, setCategory] = useState("");
  const [summary, setSummary] = useState(null);
  const [pending, setPending] = useState(null);

  const load = useCallback(async () => {
    try {
      const [s, p] = await Promise.all([
        api.get("/dashboard/summary", { category }),
        api.get("/loans", { status: "PENDING", limit: 5 }),
      ]);
      setSummary(s);
      setPending(p);
    } catch (e) {
      notify(e.message, "error");
    }
  }, [category, notify]);

  useEffect(() => { load(); }, [load]);

  const maxStatus = summary ? Math.max(1, ...Object.values(summary.loans_by_status)) : 1;

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Where the catalog and the loan queue stand right now.">
        <select className="field !w-auto" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category">
          <option value="">All categories</option>
          <option value="EQUIPMENT">Equipment only</option>
          <option value="ROOM">Rooms only</option>
        </select>
        <Button onClick={load}>Refresh</Button>
      </PageHeader>

      {!summary ? (
        <Spinner />
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            {KPIS.map((k, i) => (
              <motion.div
                key={k.key}
                className="px-card px-card-ink p-4"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06, duration: 0.18 }}
              >
                <div className={`pixel-title text-3xl tabular-nums ${k.warn && summary[k.key] > 0 ? "text-orange-700" : ""}`}>
                  {summary[k.key]}
                </div>
                <div className="text-sm font-bold mt-2">{k.label}</div>
              </motion.div>
            ))}
          </div>

          <div className="grid lg:grid-cols-2 gap-6 mt-8">
            <section className="px-card p-5">
              <h2 className="font-bold mb-4">Loans by status</h2>
              <div className="space-y-3">
                {Object.entries(summary.loans_by_status).map(([status, n]) => (
                  <div key={status} className="grid grid-cols-[7.5rem_1fr_2rem] items-center gap-3">
                    <StatusPill value={status} />
                    <SegmentBar value={n} max={maxStatus} color={STATUS_COLORS[status]} />
                    <span className="text-sm font-bold tabular-nums text-right">{n}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="px-card p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-bold">Waiting for a decision</h2>
                <Link to="/loans" className="text-sm font-bold text-brand underline">Open the queue</Link>
              </div>
              {!pending ? <Spinner /> : pending.length === 0 ? (
                <EmptyState title="Queue is clear">No pending requests.</EmptyState>
              ) : (
                <ul className="divide-y divide-line/70">
                  {pending.map((l) => (
                    <li key={l.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="font-bold truncate">{l.item.name}</div>
                        <div className="text-sm text-muted truncate">
                          {l.user.full_name} · {fmtDate(l.start_date)} to {fmtDate(l.end_date)}
                        </div>
                      </div>
                      <StatusPill value={l.status} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}
