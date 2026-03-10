import { Link } from "react-router-dom";

export default function NotFoundPage({ title = "Page Not Found", message = "The page you requested does not exist." }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-black px-4">
      <section className="max-w-md rounded-xl border border-white/10 bg-white/5 p-8 text-center">
        <h1 className="text-3xl font-black uppercase">{title}</h1>
        <p className="mt-3 text-sm text-white/80">{message}</p>
        <Link to="/" className="mt-6 inline-block rounded-full border border-white/70 px-5 py-2 text-xs font-bold uppercase transition hover:bg-white hover:text-black">
          Go Home
        </Link>
      </section>
    </main>
  );
}
