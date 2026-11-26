import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";
import { Button, EmptyState, PageHeader, Spinner, fmtDateTime, useToast } from "../components/ui.jsx";

const PAGE = 25;
const ACTIONS = [
  "LOGIN", "LOGIN_FAILED", "USER_REGISTER", "USER_CREATE", "USER_UPDATE", "USER_DELETE",
  "ITEM_CREATE", "ITEM_UPDATE", "ITEM_DELETE",
  "LOAN_CREATE", "LOAN_APPROVE", "LOAN_REJECT", "LOAN_RETURN", "LOAN_OVERDUE",
];

export default function Audit() {
  const notify = useToast();
  const [action, setAction] = useState("");
  const [entity, setEntity] = useState("");
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState(null);

  const load = useCallback(async () => {
    try {
      setRows(await api.get("/audit-logs", { action, entity_type: entity, skip: page * PAGE, limit: PAGE }));
    } catch (e) {
      notify(e.message, "error");
    }
  }, [action, entity, page, notify]);

  useEffect(() => { setRows(null); load(); }, [load]);
  useEffect(() => setPage(0), [action, entity]);

  return (
    <>
      <PageHeader title="Audit log" subtitle="Sign-ins, catalog edits and every loan decision, newest first.">
        <Button onClick={load}>Refresh</Button>
      </PageHeader>

      <div className="px-card p-4 mb-5 grid gap-3 sm:grid-cols-2">
        <select className="field" aria-label="Action" value={action} onChange={(e) => setAction(e.target.value)}>
          <option value="">All actions</option>
          {ACTIONS.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        <select className="field" aria-label="Entity" value={entity} onChange={(e) => setEntity(e.target.value)}>
          <option value="">All entities</option>
          <option value="User">Users</option>
          <option value="Item">Items</option>
          <option value="LoanRequest">Loan requests</option>
        </select>
      </div>

      <div className="px-card overflow-x-auto">
        {!rows ? <Spinner /> : rows.length === 0 ? <EmptyState title="No entries" /> : (
          <table className="w-full min-w-[48rem]">
            <thead>
              <tr>{["When", "Who", "Action", "Entity", "Details"].map((h) => <th key={h} className="th">{h}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-brand-soft/40">
                  <td className="td whitespace-nowrap text-muted">{fmtDateTime(r.created_at)}</td>
                  <td className="td">{r.actor_name || <span className="text-muted">Unknown</span>}</td>
                  <td className="td font-pixel text-xs">{r.action}</td>
                  <td className="td">{r.entity_type}{r.entity_id ? ` #${r.entity_id}` : ""}</td>
                  <td className="td text-xs text-muted font-mono max-w-xs truncate" title={r.details || ""}>{r.details || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="flex items-center justify-end gap-2 mt-4">
        <Button size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>Newer</Button>
        <span className="text-sm text-muted">Page {page + 1}</span>
        <Button size="sm" disabled={!rows || rows.length < PAGE} onClick={() => setPage((p) => p + 1)}>Older</Button>
      </div>
    </>
  );
}
