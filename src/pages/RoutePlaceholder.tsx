import { TransitionLink as Link } from "../components/TransitionLink";

type RoutePlaceholderProps = {
  title: string;
  description: string;
};

export default function RoutePlaceholder({
  title,
  description,
}: RoutePlaceholderProps) {
  return (
    <main className="route-placeholder" id="page-content" tabIndex={-1}>
      <section className="panel route-placeholder-panel">
        <p className="eyebrow">A little more garden to explore</p>
        <h1 id="page-title" tabIndex={-1}>
          {title}
        </h1>
        <p>{description}</p>
        <Link className="button button-primary" to="/app">
          Open Quick Dashboard
        </Link>
      </section>
    </main>
  );
}
