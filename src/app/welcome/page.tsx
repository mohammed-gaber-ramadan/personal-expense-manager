"use client";
import { APP_NAME } from "@/lib/config";
import { Icon } from "@/components/icon";
export default function Welcome() {
  return (
    <main className="welcome">
      <div className="welcome-nav">
        <a href="/welcome/" className="brand">
          <span className="brand-mark">
            <Icon name="brand" />
          </span>
          {APP_NAME}
        </a>
        <a className="button" href="/signin/">
          Sign in <Icon name="arrow" size={16} />
        </a>
      </div>
      <section className="welcome-hero">
        <span className="eyebrow">A LITTLE CLARITY GOES A LONG WAY</span>
        <h1>
          Your money.
          <br />A calmer perspective.
        </h1>
        <p>
          Make sense of everyday spending, plan for what’s next, and give your
          money a place to call home.
        </p>
        <div className="hero-actions">
          <a href="/signup/" className="button primary">
            Create your workspace
            <Icon name="arrow" size={17} />
          </a>
          <a className="button" href="/?demo=1">
            Explore the demo
          </a>
        </div>
        <small>
          English & العربية · Light & dark · Your data, always yours
        </small>
      </section>
      <div className="welcome-features">
        {[
          [
            "wallet",
            "Everyday, effortless",
            "Capture a purchase while it’s still fresh.",
          ],
          [
            "plan",
            "A little further ahead",
            "Make space for bills, budgets, and your goals.",
          ],
          [
            "shield",
            "A safer money story",
            "Take an encrypted copy wherever life takes you.",
          ],
        ].map(([icon, name, sub]) => (
          <article className="panel" key={name}>
            <Icon name={icon} />
            <h3>{name}</h3>
            <p>{sub}</p>
          </article>
        ))}
      </div>
    </main>
  );
}
