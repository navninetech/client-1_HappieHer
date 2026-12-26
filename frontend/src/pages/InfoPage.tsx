import { Link } from "react-router-dom";

interface InfoPageProps {
  title: string;
  description: string;
}

export default function InfoPage({ title, description }: InfoPageProps) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <Link to="/" className="text-sm font-medium text-blush hover:underline">
        &larr; Back to Home
      </Link>
      <div className="mt-5 rounded-3xl border border-blush/15 bg-pure-white p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-navy sm:text-3xl">{title}</h1>
        <p className="mt-4 text-sm leading-relaxed text-ink/80">
          {description}
        </p>
      </div>
    </div>
  );
}
