import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";
import { isStaff, useAuth } from "../auth.jsx";
import { Button, EmptyState, PageHeader, Spinner, StatusPill, fmtDate, useToast } from "../components/ui.jsx";

const TABS = ["", "PENDING", "APPROVED", "OVERDUE", "RETURNED", "REJECTED"];

// Which workflow buttons make sense for each status (the backend enforces this too).
const ACTIONS = {
  PENDING: [
    { action: "approve", label: "Approve", variant: "primary", done: "Request approved" },
    { action: "reject", label: "Reject", variant: "danger", done: "Request rejected" },
  ],
  APPROVED: [
    { action: "return", label: "Mark returned", variant: "primary", done: "Marked as returned" },
    { action: "overdue", label: "Mark overdue", variant: "danger", done: "Marked as overdue" },
  ],
  OVERDUE: [{ action: "return", label: "Mark returned", variant: "primary", done: "Marked as returned" }],
};

export default function Loans() {
  const { user } = useAuth();
  const notify = useToast();
  const staff = isStaff(user);
  const [status, setStatus] = useState(staff ? "PENDING" : "");
  const [loans, setLoans] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    try {
      setLoans(await api.get("/loans", { status }));
    } catch (e) {
      notify(e.message, "error");
    }
  }, [status, notify]);

  useEffect(() => { setLoans(null); load(); }, [load]);

  async function act(loan, a) {
    setBusyId(loan.id);
    try {
      await api.post(`/loans/${loan.id}/${a.action}`);
      notify(a.done);
    } catch (e) {
      notify(e.message, "error"); // e.g. quota reached, dates overlap, out of stock
    } finally {
      setBusyId(null);
      load();
    }
  }

  return (
    <>
      <PageHeader
        title={staff ? "Loan requests" : "My loans"}
        subtitle={staff ? "Review requests and track what is out on loan." : "Every request you have sent and where it stands."}
      />

      <div className="flex flex-wrap gap-2 mb-5" role="tablist" aria-label="Filter by status">
        {TABS.map((t) => (
          <button
            key={t || "all"}
            role="tab"
            aria-selected={status === t}
            onClick={() => setStatus(t)}
            className={`px-btn px-btn-sm ${status === t ? "!bg-ink !text-white" : ""}`}
          >
            {t ? t.charAt(0) + t.slice(1).toLowerCase() : "All"}
          </button>
        ))}
      </div>

      <div className="px-card overflow-x-auto">
        {!loans ? <Spinner /> : loans.length === 0 ? (
          <EmptyState title="No requests here">
            {staff ? "Nothing in this status yet." : "Browse the catalog to send your first request."}
          </EmptyState>
        ) : (
          <table className="w-full min-w-[52rem]">
            <thead>
              <tr>
                {["#", "Item", ...(staff ? ["Requested by"] : []), "Dates", "Status", "Notes", ...(staff ? [""] : [])].map((h, i) => (
                  <th key={h + i} className="th">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loans.map((l) => (
                <tr key={l.id} className="hover:bg-brand-soft/40">
                  <td className="td font-pixel text-xs">{l.id}</td>
                  <td className="td">
                    <div className="font-bold">{l.item.name}</div>
                    <div className="text-xs text-muted font-pixel">{l.item.sku}</div>
                  </td>
                  {staff && (
                    <td className="td">
                      <div>{l.user.full_name}</div>
                      <div className="text-xs text-muted">{l.user.email}</div>
                    </td>
                  )}
                  <td className="td whitespace-nowrap">{fmtDate(l.start_date)} to {fmtDate(l.end_date)}</td>
                  <td className="td"><StatusPill value={l.status} /></td>
                  <td className="td text-muted max-w-[14rem] truncate" title={l.notes || ""}>{l.notes || "-"}</td>
                  {staff && (
                    <td className="td">
                      <div className="flex gap-2 justify-end">
                        {(ACTIONS[l.status] || []).map((a) => (
                          <Button key={a.action} size="sm" variant={a.variant} disabled={busyId === l.id} onClick={() => act(l, a)}>
                            {a.label}
                          </Button>
                        ))}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
