import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";
import { isAdmin, useAuth } from "../auth.jsx";
import {
  Button, EmptyState, Field, Modal, PageHeader, Spinner, StatusPill, StockMeter, useToast,
} from "../components/ui.jsx";

const BLANK_ITEM = { sku: "", name: "", category: "EQUIPMENT", total_qty: 1, location: "", status: "ACTIVE" };
const today = () => new Date().toISOString().slice(0, 10);

export default function Catalog() {
  const { user } = useAuth();
  const notify = useToast();
  const admin = isAdmin(user);
  const student = user.role === "STUDENT";

  const [filters, setFilters] = useState({ q: "", category: "", available: "", status: "" });
  const [items, setItems] = useState(null);
  const [editing, setEditing] = useState(null); // item form (admin)
  const [deleting, setDeleting] = useState(null);
  const [requesting, setRequesting] = useState(null); // item being requested (student)
  const [req, setReq] = useState({ start_date: today(), end_date: today(), notes: "" });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setItems(await api.get("/items", filters));
    } catch (e) {
      notify(e.message, "error");
    }
  }, [filters, notify]);

  useEffect(() => {
    const t = setTimeout(load, 250); // debounce keyword typing
    return () => clearTimeout(t);
  }, [load]);

  const setFilter = (k) => (e) => setFilters((f) => ({ ...f, [k]: e.target.value }));

  async function run(fn, success) {
    setBusy(true);
    try {
      await fn();
      notify(success);
      await load();
      return true;
    } catch (e) {
      notify(e.message, "error");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function saveItem(e) {
    e.preventDefault();
    const { id, ...f } = editing;
    const body = { ...f, total_qty: Number(f.total_qty) };
    if (id) body.available_qty = Number(f.available_qty);
    else delete body.available_qty;
    if (await run(() => (id ? api.patch(`/items/${id}`, body) : api.post("/items", body)), id ? "Item saved" : "Item added")) {
      setEditing(null);
    }
  }

  async function submitRequest(e) {
    e.preventDefault();
    if (await run(() => api.post("/loans", { item_id: requesting.id, ...req, notes: req.notes || null }), "Request sent. Staff will review it.")) {
      setRequesting(null);
    }
  }

  return (
    <>
      <PageHeader
        title="Catalog"
        subtitle={student ? "Find what you need, then send a request for the dates you want." : "All equipment and rooms."}
      >
        {admin && <Button variant="primary" onClick={() => setEditing({ ...BLANK_ITEM })}>Add item</Button>}
      </PageHeader>

      <div className="px-card p-4 mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <input className="field" type="search" placeholder="Search name, SKU or location" aria-label="Search" value={filters.q} onChange={setFilter("q")} />
        <select className="field" aria-label="Category" value={filters.category} onChange={setFilter("category")}>
          <option value="">All categories</option>
          <option value="EQUIPMENT">Equipment</option>
          <option value="ROOM">Rooms</option>
        </select>
        <select className="field" aria-label="Availability" value={filters.available} onChange={setFilter("available")}>
          <option value="">Any availability</option>
          <option value="true">Available now</option>
          <option value="false">Fully booked</option>
        </select>
        <select className="field" aria-label="Item status" value={filters.status} onChange={setFilter("status")}>
          <option value="">Any status</option>
          <option value="ACTIVE">Active</option>
          <option value="MAINTENANCE">Maintenance</option>
          <option value="RETIRED">Retired</option>
        </select>
      </div>

      <div className="px-card overflow-x-auto">
        {!items ? <Spinner /> : items.length === 0 ? (
          <EmptyState title="Nothing matches">Try a different keyword or clear a filter.</EmptyState>
        ) : (
          <table className="w-full min-w-[46rem]">
            <thead>
              <tr>
                {["SKU", "Name", "Type", "Location", "Available", "Status", ""].map((h) => (
                  <th key={h} className="th">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.map((it) => (
                <tr key={it.id} className="hover:bg-brand-soft/40">
                  <td className="td font-pixel text-xs">{it.sku}</td>
                  <td className="td font-bold">{it.name}</td>
                  <td className="td"><StatusPill value={it.category} /></td>
                  <td className="td text-muted">{it.location || "-"}</td>
                  <td className="td"><StockMeter available={it.available_qty} total={it.total_qty} /></td>
                  <td className="td"><StatusPill value={it.status} /></td>
                  <td className="td">
                    <div className="flex gap-2 justify-end">
                      {student && (
                        <Button
                          size="sm"
                          variant="primary"
                          disabled={it.status !== "ACTIVE"}
                          onClick={() => { setReq({ start_date: today(), end_date: today(), notes: "" }); setRequesting(it); }}
                        >
                          Request
                        </Button>
                      )}
                      {admin && (
                        <>
                          <Button size="sm" onClick={() => setEditing({ ...it })}>Edit</Button>
                          <Button size="sm" variant="danger" onClick={() => setDeleting(it)}>Delete</Button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Admin: create / edit */}
      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.id ? "Edit item" : "Add item"}>
        {editing && (
          <form onSubmit={saveItem} className="grid gap-4 sm:grid-cols-2">
            <Field label="SKU"><input className="field" required minLength={2} value={editing.sku} onChange={(e) => setEditing({ ...editing, sku: e.target.value })} /></Field>
            <Field label="Name"><input className="field" required minLength={2} value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></Field>
            <Field label="Type">
              <select className="field" value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })}>
                <option value="EQUIPMENT">Equipment</option>
                <option value="ROOM">Room</option>
              </select>
            </Field>
            <Field label="Status">
              <select className="field" value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value })}>
                <option value="ACTIVE">Active</option>
                <option value="MAINTENANCE">Maintenance</option>
                <option value="RETIRED">Retired</option>
              </select>
            </Field>
            <Field label="Total quantity">
              <input className="field" type="number" min={0} required value={editing.total_qty} onChange={(e) => setEditing({ ...editing, total_qty: e.target.value })} />
            </Field>
            {editing.id && (
              <Field label="Available quantity" hint="Between 0 and the total.">
                <input className="field" type="number" min={0} max={editing.total_qty} required value={editing.available_qty} onChange={(e) => setEditing({ ...editing, available_qty: e.target.value })} />
              </Field>
            )}
            <div className="sm:col-span-2">
              <Field label="Location"><input className="field" value={editing.location} onChange={(e) => setEditing({ ...editing, location: e.target.value })} /></Field>
            </div>
            <div className="sm:col-span-2 flex justify-end gap-2 mt-2">
              <Button onClick={() => setEditing(null)}>Cancel</Button>
              <Button variant="primary" type="submit" disabled={busy}>Save item</Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Admin: delete confirmation */}
      <Modal open={Boolean(deleting)} onClose={() => setDeleting(null)} title="Delete item">
        <p>Delete <strong>{deleting?.name}</strong> ({deleting?.sku})? This cannot be undone.</p>
        <p className="text-sm text-muted mt-2">Items with loan history cannot be deleted. Set them to Retired instead.</p>
        <div className="flex justify-end gap-2 mt-6">
          <Button onClick={() => setDeleting(null)}>Cancel</Button>
          <Button variant="danger" disabled={busy} onClick={async () => { if (await run(() => api.del(`/items/${deleting.id}`), "Item deleted")) setDeleting(null); }}>
            Delete item
          </Button>
        </div>
      </Modal>

      {/* Student: request */}
      <Modal open={Boolean(requesting)} onClose={() => setRequesting(null)} title={`Request ${requesting?.name ?? ""}`}>
        {requesting && (
          <form onSubmit={submitRequest} className="grid gap-4 sm:grid-cols-2">
            <Field label="From"><input className="field" type="date" required min={today()} value={req.start_date} onChange={(e) => setReq({ ...req, start_date: e.target.value })} /></Field>
            <Field label="Until"><input className="field" type="date" required min={req.start_date} value={req.end_date} onChange={(e) => setReq({ ...req, end_date: e.target.value })} /></Field>
            <div className="sm:col-span-2">
              <Field label="What is it for? (optional)">
                <textarea className="field" rows={3} maxLength={500} value={req.notes} onChange={(e) => setReq({ ...req, notes: e.target.value })} />
              </Field>
            </div>
            <div className="sm:col-span-2 flex justify-end gap-2">
              <Button onClick={() => setRequesting(null)}>Cancel</Button>
              <Button variant="primary" type="submit" disabled={busy}>Send request</Button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
