import { FormEvent, useState } from "react";
import { flushSync } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { ENROLL_FEE, money } from "../format";
import { ConfettiBurst } from "../motion";
import { useStore } from "../store";
import { useTitle } from "../useTitle";

export function Checkout() {
  useTitle("Checkout");
  const { enroll, you } = useStore();
  const navigate = useNavigate();
  const [name, setName] = useState(you?.name ?? "");
  const [email, setEmail] = useState(you?.email && !you.email.endsWith(".test") ? you.email : "");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [burst, setBurst] = useState(0);

  function submit(event: FormEvent) {
    event.preventDefault();
    const nextName = name.trim();
    const nextEmail = email.trim();
    if (nextName.length < 2) {
      setError("Add the name you want on the desk.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
      setError("Add a real-looking email. It stays in this browser.");
      return;
    }
    setError("");
    setPending(true);
    setBurst((value) => value + 1);
    window.setTimeout(() => {
      flushSync(() => enroll(nextName, nextEmail));
      navigate("/guide");
    }, 700);
  }

  return (
    <div className="wrap page">
      <ConfettiBurst burst={burst} />
      <header className="page-head">
        <p className="kicker">Checkout · preview</p>
        <h1>Enroll for {money(ENROLL_FEE)}.</h1>
        <p className="lede narrow">
          The live product bills $17 a month plus usage in Stripe. Here the card is a picture, the button charges nothing, and your name is saved only on this device. Results are not guaranteed.
        </p>
      </header>
      <div className="split">
        <form className="panel glass" onSubmit={submit} noValidate>
          <p className="sample-banner">No payment is sent. Do not type a real card number — there is nowhere to put one.</p>
          <label className="field">
            <span>Name</span>
            <input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" placeholder="Your name" />
          </label>
          <label className="field">
            <span>Email</span>
            <input value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" inputMode="email" placeholder="you@email.com" />
          </label>
          <div className="fake-card" aria-hidden="true">
            <div className="fake-card-top">
              <span>Sample card</span>
              <span>Preview</span>
            </div>
            <p className="fake-pan">4242 ···· ···· 4242</p>
            <div className="fake-card-foot">
              <span>12 / 30</span>
              <span>CVC ···</span>
            </div>
          </div>
          <p className="fine">4242 is Stripe's public test number, printed here so the layout reads as checkout. It is not an input.</p>
          {error ? <p className="error">{error}</p> : null}
          <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={pending}>
            {pending ? "Recording enrollment…" : `Complete preview enrollment · ${money(ENROLL_FEE)}`}
          </button>
        </form>
        <aside className="panel summary glass">
          <p className="eyebrow">Due in the live product</p>
          <p className="price-figure small">{money(ENROLL_FEE)}</p>
          <p className="fine">Due in this preview: $0</p>
          <ul className="plain-list">
            <li>Student desk on this device</li>
            <li>Intake and a rules-based route</li>
            <li>Setup checklist for that route</li>
            <li>Your $10,000,000 goal, and a $1,000,000 cap on Money Masteries' share</li>
          </ul>
          <p className="fine">
            Each month copy trading bills the higher of $17 and 30% of that month's profit. Money Masteries' total share stops at $1,000,000. The $10,000,000 figure is your goal. <Link to="/terms">Read the risk note</Link>.
          </p>
        </aside>
      </div>
    </div>
  );
}
