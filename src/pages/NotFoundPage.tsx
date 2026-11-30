import { TransitionLink as Link } from "../components/TransitionLink";

export default function NotFoundPage() {
  return (
    <main className="route-placeholder" id="page-content" tabIndex={-1}>
      <section className="panel route-placeholder-panel">
        <p className="eyebrow">This path wandered off</p>
        <h1 id="page-title" tabIndex={-1}>
          We couldn't find that page
        </h1>
        <p>Your garden is still here. Let's head back to a familiar path.</p>
        <Link className="button button-primary" to="/">
          Go home
        </Link>
      </section>
    </main>
  );
}
