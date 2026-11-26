import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";
import { useAuth } from "../auth.jsx";
import { Button, EmptyState, Field, Modal, PageHeader, Spinner, StatusPill, useToast } from "../components/ui.jsx";

const BLANK = { full_name: "", email: "", password: "", role: "STUDENT", is_active: true };

export default function Users() {
  const { user: me } = useAuth();
  const notify = useToast();
  const [users, setUsers] = useState(null);
  const [q, setQ] = useState("");
  const [form, setForm] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setUsers(await api.get("/users", { q }));
    } catch (e) {
      notify(e.message, "error");
    }
  }, [q, notify]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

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

  async function save(e) {
    e.preventDefault();
    const { id, ...f } = form;
    let ok;
    if (id) {
      const body = { full_name: f.full_name, role: f.role, is_active: f.is_active };
      if (f.password) body.password = f.password;
      ok = await run(() => api.patch(`/users/${id}`, body), "User saved");
    } else {
      ok = await run(() => api.post("/users", f), "User created");
    }
    if (ok) setForm(null);
  }

  return (
    <>
      <PageHeader title="Users" subtitle="Create accounts, assign roles and deactivate people who no longer need access.">
        <Button variant="primary" onClick={() => setForm({ ...BLANK })}>Add user</Button>
      </PageHeader>

      <div className="px-card p-4 mb-5">
        <input className="field" type="search" placeholder="Search by name or email" aria-label="Search users" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <div className="px-card overflow-x-auto">
        {!users ? <Spinner /> : users.length === 0 ? <EmptyState title="No users found" /> : (
          <table className="w-full min-w-[40rem]">
            <thead>
              <tr>{["Name", "Email", "Role", "Account", ""].map((h) => <th key={h} className="th">{h}</th>)}</tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-brand-soft/40">
                  <td className="td font-bold">{u.full_name}</td>
                  <td className="td text-muted">{u.email}</td>
                  <td className="td"><StatusPill value={u.role} /></td>
                  <td className="td">{u.is_active ? "Active" : <span className="text-red-700 font-bold">Deactivated</span>}</td>
                  <td className="td">
                    <div className="flex gap-2 justify-end">
                      <Button size="sm" onClick={() => setForm({ ...u, password: "" })}>Edit</Button>
                      <Button size="sm" variant="danger" disabled={u.id === me.id} onClick={() => setDeleting(u)}>Delete</Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <Modal open={Boolean(form)} onClose={() => setForm(null)} title={form?.id ? "Edit user" : "Add user"}>
        {form && (
          <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name"><input className="field" required minLength={2} value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></Field>
            <Field label="Email"><input className="field" type="email" required disabled={Boolean(form.id)} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
            <Field label="Role">
              <select className="field" value={form.role} disabled={form.id === me.id} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                <option value="STUDENT">Student</option>
                <option value="STAFF">Staff</option>
                <option value="ADMIN">Admin</option>
              </select>
            </Field>
            <Field label={form.id ? "New password (optional)" : "Password"} hint="At least 8 characters.">
              <input className="field" type="password" minLength={8} required={!form.id} autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            </Field>
            <label className="sm:col-span-2 flex items-center gap-2 text-sm font-bold">
              <input type="checkbox" checked={form.is_active} disabled={form.id === me.id} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
              Account is active
            </label>
            <div className="sm:col-span-2 flex justify-end gap-2">
              <Button onClick={() => setForm(null)}>Cancel</Button>
              <Button variant="primary" type="submit" disabled={busy}>Save user</Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(deleting)} onClose={() => setDeleting(null)} title="Delete user">
        <p>Delete <strong>{deleting?.full_name}</strong> ({deleting?.email})?</p>
        <p className="text-sm text-muted mt-2">People with loan history cannot be deleted. Deactivate them instead.</p>
        <div className="flex justify-end gap-2 mt-6">
          <Button onClick={() => setDeleting(null)}>Cancel</Button>
          <Button variant="danger" disabled={busy} onClick={async () => { if (await run(() => api.del(`/users/${deleting.id}`), "User deleted")) setDeleting(null); }}>
            Delete user
          </Button>
        </div>
      </Modal>
    </>
  );
}
