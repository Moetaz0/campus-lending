import { useState } from "react";
import { motion } from "framer-motion";
import { useAuth } from "../auth.jsx";
import PixelIcon from "../components/PixelIcon.jsx";
import { Button, Field } from "../components/ui.jsx";

const DEMO = [
  { label: "Admin", email: "admin@campus.edu", password: "Admin123!" },
  { label: "Staff", email: "staff@campus.edu", password: "Staff123!" },
  { label: "Student (Alice)", email: "alice@campus.edu", password: "Student123!" },
  { label: "Student (Bob)", email: "bob@campus.edu", password: "Student123!" },
];

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await login(email, password);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-[1fr_28rem]">
      <section className="bg-navy text-white p-8 sm:p-14 flex flex-col justify-center">
        <PixelIcon name="crate" size={10} className="text-lime px-bob" />
        <h1 className="pixel-title text-3xl sm:text-4xl mt-8 leading-snug">Lending Desk</h1>
        <p className="mt-4 text-white/75 max-w-md text-lg">
          Borrow lab kits, cameras and study rooms. Staff approve requests; admins keep the catalog and the audit trail.
        </p>
      </section>

      <section className="p-8 sm:p-12 flex flex-col justify-center">
        <motion.form
          onSubmit={submit}
          className="space-y-5"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
        >
          <h2 className="text-2xl font-bold">Sign in</h2>
          <Field label="Email">
            <input className="field" type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
          </Field>
          <Field label="Password">
            <input className="field" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
          {error && (
            <p role="alert" className="text-sm font-bold text-red-700 bg-red-50 border-2 border-red-200 px-3 py-2">
              {error}
            </p>
          )}
          <Button variant="primary" className="w-full" type="submit" disabled={busy}>
            {busy ? "Signing in" : "Sign in"}
          </Button>
        </motion.form>

        <div className="mt-10">
          <p className="text-sm font-bold mb-2">Demo accounts</p>
          <div className="flex flex-wrap gap-2">
            {DEMO.map((d) => (
              <Button key={d.email} size="sm" onClick={() => { setEmail(d.email); setPassword(d.password); }}>
                {d.label}
              </Button>
            ))}
          </div>
          <p className="text-xs text-muted mt-2">Choosing one fills in the form. These exist only in the seeded sample data.</p>
        </div>
      </section>
    </div>
  );
}
