import { Link } from "react-router-dom";
import { EquityChart, Orb, Ticker } from "../components";
import { seedStudents } from "../data";
import { Earth } from "../Earth";
import { FloorEnergy } from "../floor";
import { equityCurve, GOAL_DISCLAIMER, hashString, money, programPaid } from "../format";
import { LiveCandles } from "../liveCandles";
import { CountUp } from "../motion";
import { useTitle } from "../useTitle";

const maya = seedStudents().find((student) => student.id === "maya")!;

export function Landing() {
  useTitle("Trading Master");
  const series = equityCurve(hashString(maya.id), maya.pnl);
  const sharePaid = programPaid(maya.payments);

  return (
    <div className="landing">
      <section className="hero hero-quiet">
        <div className="hero-wash" aria-hidden="true" />
        <LiveCandles />
        <Earth />
        <FloorEnergy />
        <div className="wrap hero-center">
          <div className="greet">
            <div className="greet-orb">
              <Orb level={0.22} />
            </div>
            <p className="greet-bubble">Hi. I'll walk the desk with you.</p>
          </div>
          <h1>Follow the trade.</h1>
          <p className="lede hero-lede">
            Keep the account. A guided desk for crypto and futures: you enroll, the route matches your country, and the login stays yours.
          </p>
          <p className="goal-hero">Our goal is to help you reach $10,000,000 with copy trading and bots.</p>
          <p className="goal-note">{GOAL_DISCLAIMER}</p>
          <div className="hero-actions">
            <Link to="/guide" className="btn btn-primary btn-lg cta-celebrate">
              Get started
            </Link>
            <Link to="/dashboard?sample=maya" className="text-link">
              Preview a sample desk
            </Link>
          </div>
        </div>
      </section>

      <section className="section" id="method">
        <div className="wrap">
          <div className="section-head">
            <p className="kicker">How it works</p>
            <h2>Three steps. Then the desk.</h2>
          </div>
          <ol className="steps">
            <li>
              <StepIcon name="enroll" />
              <span>01</span>
              <h3>Enroll</h3>
              <p>$17, once. It opens the intake and does not count toward our share cap. This preview records you and charges nothing.</p>
            </li>
            <li>
              <StepIcon name="voice" />
              <span>02</span>
              <h3>Answer five questions</h3>
              <p>Talk, or tap a card. The guide speaks. The route still comes from the rules, and you open the venue yourself.</p>
            </li>
            <li>
              <StepIcon name="desk" />
              <span>03</span>
              <h3>Open the desk</h3>
              <p>David assigns his bot or his manual book. You see the checklist and your progress toward the $10,000,000 goal. If he switches the book, you re-follow yourself.</p>
            </li>
          </ol>
          <p className="flow-note">
            Country comes first, so a US account never sees an offshore copy book. The table picks Bitget, a US spot venue, your own futures broker, or an education hold. Prop firms sit beside that path, never under a copy feed. The next screen is a picture of checkout, and no card is collected. Sample results stay marked as sample.
          </p>
        </div>
      </section>

      <section className="section" id="sample">
        <div className="wrap desk-showcase">
          <div>
            <p className="kicker">Sample desk</p>
            <h2>A picture of the book. Not a live result.</h2>
            <p className="lede">
              Maya Chen is a fictional student. The curve, the profit, and our share are made up so you can see the desk before you enroll.
            </p>
            <Link to="/dashboard?sample=maya" className="text-link">
              Open Maya's desk
            </Link>
          </div>
          <aside className="desk glass lift" aria-label="Sample desk preview">
            <div className="desk-top">
              <div>
                <p className="eyebrow">Sample desk</p>
                <p className="desk-title">David's bot</p>
              </div>
              <span className="pill">Fictional</span>
            </div>
            <EquityChart values={series} tone="up" />
            <div className="desk-meta">
              <div>
                <p className="eyebrow">Sample profit · $10M goal</p>
                <p className="desk-num good">
                  <CountUp value={maya.pnl} format={(value) => money(Math.round(value))} />
                </p>
              </div>
              <div>
                <p className="eyebrow">Our share paid</p>
                <p className="desk-num">
                  <CountUp value={sharePaid} format={(value) => money(Math.round(value))} />
                </p>
                <p className="fine">of the $1M cap · sample</p>
              </div>
            </div>
            <p className="fine">Maya Chen · Singapore · not a real student and not a live result.</p>
          </aside>
        </div>
        <Ticker />
      </section>

      <section className="section" id="pricing">
        <div className="wrap">
          <div className="section-head">
            <p className="kicker">Pricing</p>
            <h2>A $10,000,000 goal. A share with a cap.</h2>
          </div>
          <div className="price-grid">
            <article className="price-card glass lift">
              <p className="eyebrow">Enrollment</p>
              <p className="price-figure">$17</p>
              <p className="price-unit">once</p>
              <ul>
                <li>Opens the intake and your desk</li>
                <li>Separate from the monthly share</li>
                <li>In this preview, the button records you and charges $0</li>
              </ul>
            </article>
            <article className="price-card feature glass lift">
              <p className="eyebrow">Goal</p>
              <p className="price-figure">$10,000,000</p>
              <p className="price-unit">a goal</p>
              <ul>
                <li>Our goal is to help you reach $10,000,000 with copy trading and bots</li>
                <li>Each month: the higher of $17 and 30% of that month's copy-trading profit</li>
                <li>A month with no profit still bills $17, until the cap</li>
                <li>Our total share is capped at $1,000,000. After that you keep 100%</li>
                <li>Prepay is allowed</li>
              </ul>
              <p className="goal-note">{GOAL_DISCLAIMER}</p>
            </article>
            <article className="price-card glass lift">
              <p className="eyebrow">AI usage</p>
              <p className="price-figure">2×</p>
              <p className="price-unit">cost, by default</p>
              <ul>
                <li>Voice, chat, and metered tools on their own line</li>
                <li>Billed separately. It does not count toward the $1,000,000 cap</li>
                <li>David sets the markup. This preview starts at 2×</li>
              </ul>
            </article>
          </div>
          <div className="closing">
            <Link to="/guide" className="btn btn-primary btn-lg cta-celebrate">
              Get started
            </Link>
          </div>
        </div>
      </section>

      <section className="section tight">
        <div className="wrap">
          <div className="section-head">
            <p className="kicker">From the desk</p>
            <h2>Student stories will land here.</h2>
            <p className="lede narrow">These frames are empty on purpose. This preview does not invent quotes, followers, or results.</p>
          </div>
          <div className="slot-grid">
            {["01", "02", "03"].map((slot) => (
              <article className="slot" key={slot}>
                <p className="eyebrow">Story slot {slot}</p>
                <p className="slot-mark" aria-hidden="true">
                  “ ”
                </p>
                <p>A real note from a student can replace this frame. It is not a testimonial today.</p>
              </article>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

function StepIcon({ name }: { name: "enroll" | "voice" | "desk" }) {
  if (name === "enroll") {
    return (
      <span className="step-icon" aria-hidden="true">
        <svg viewBox="0 0 48 48">
          <rect x="14" y="8" width="20" height="32" rx="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M14 16h20" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="28" cy="26" r="1.7" fill="#E4C27A" />
        </svg>
      </span>
    );
  }
  if (name === "voice") {
    return (
      <span className="step-icon warm" aria-hidden="true">
        <svg viewBox="0 0 48 48">
          <circle cx="24" cy="24" r="7" fill="currentColor" />
          <circle cx="24" cy="24" r="13" fill="none" stroke="currentColor" strokeWidth="1.6" opacity="0.7" />
          <circle cx="24" cy="24" r="18" fill="none" stroke="currentColor" strokeWidth="1.4" opacity="0.35" />
        </svg>
      </span>
    );
  }
  return (
    <span className="step-icon" aria-hidden="true">
      <svg viewBox="0 0 48 48">
        <path d="M8 32c6-2 8-12 14-12s6 8 12 6 6-14 6-14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M34 12h6v6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}
