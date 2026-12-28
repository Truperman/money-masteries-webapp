import { Link } from "react-router-dom";
import { useTitle } from "../useTitle";

export function Terms() {
  useTitle("Risk and terms");
  return (
    <div className="wrap page prose">
      <header className="page-head">
        <p className="kicker">Terms</p>
        <h1>Risk, advice, and what this preview is.</h1>
      </header>
      <h2>Not financial advice</h2>
      <p>
        Trading Mastery is a student desk from Money Masteries. It is education and software around a setup process. It is not financial advice, investment advice, trading advice, a solicitation, or an offer to buy or sell any instrument. David is not, on the strength of this preview, your advisor, your broker, or the manager of your account.
      </p>
      <h2>You can lose the money</h2>
      <p>
        Crypto, futures, and leveraged products can go to zero, and futures can lose more than a cash deposit depending on the contract and the broker. Past results, sample curves, and fictional student P&amp;L in this preview are not results. They are layout. Nobody should fund an account because a sample chart points up.
      </p>
      <h2>The $10,000,000 goal</h2>
      <p>
        Our goal is to help you reach $10,000,000 with copy trading and bots. That figure is a goal, not a promise. Trading involves risk of loss; past or sample results don&apos;t guarantee future results. It is not money already in your account, and it is not profit that has been earned.
      </p>
      <h2>What you pay</h2>
      <p>
        Membership is $17 a month: the same All-Access membership that opens all three niches. It is not a second or one-time fee. Each month the program payment is the higher of $17 and 30% of that month&apos;s profit from the copy trading. A month with no profit, or a loss, still bills the $17 floor unless our cap is already reached. Our total share is capped at $1,000,000. After that you keep 100%. Prepay is allowed and counts toward the cap. AI usage is billed separately based on what you use. It does not count toward the cap. This preview does not charge any of these amounts.
      </p>
      <h2>Your account stays yours</h2>
      <p>
        The intended live product routes you to a venue you open yourself. You choose size. You can unfollow or unsubscribe. This preview does not send or store API keys, passwords, or card numbers. A later version may ask for a read-only key to compute P&amp;L. It should never ask for a withdrawal permission.
      </p>
      <h2>Affiliate disclosure</h2>
      <p>
        Links to exchanges, brokers, software, and prop firms may be affiliate or invite links. Money Masteries may earn a commission if you open an account or buy a plan through them, at no extra charge to you. That is a material connection and it is shown next to the links, not only here. Partner buttons open only the official Money Masteries partner link for that venue. Until a link is switched on, the button says so and opens nothing; it never sends you to a generic signup page.
      </p>
      <h2>Prop firms are a different track</h2>
      <p>
        Apex, Topstep, Tradeify, MyFundedFutures, and Take Profit Trader are offered only as referrals for independent trading. Their public rules restrict copying or mirroring another person. Do not attach a copy feed, a bot, a manual book, or a signal relay to an evaluation account. Read the firm's own rule before you pay them.
      </p>
      <h2>Countries and venues</h2>
      <p>
        Offshore copy venues do not serve every country. This preview will not hand a Bitget, Bybit, or BingX link to a student in the United States, Canada, France, Germany, or Japan. That list is not complete. Confirm the venue accepts you before you apply. US crypto stays on Kraken or Coinbase spot through a TradersPost-style subscription. Futures stay on a broker account you control.
      </p>
      <h2>Sample data</h2>
      <p>
        Names, emails, profits, and share figures for Maya Chen, Andre Silva, and the other desks are fictional. They exist so the interface can be reviewed. Emails end in sample.tradingmaster.test. Nothing is a real customer record.
      </p>
      <h2>Voice</h2>
      <p>
        The orb in the intake is a visual element. It does not record audio.
      </p>
      <p>
        <Link to="/">Back to Trading Mastery</Link>
      </p>
    </div>
  );
}
