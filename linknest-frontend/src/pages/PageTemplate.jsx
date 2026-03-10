import { Link } from "react-router-dom";
import useAuth from "../hooks/useAuth";

export default function PageTemplate({ title, description, features, customSection = null }) {
  const { isAuthenticated } = useAuth();

  return (
    <main className="bg-black text-white">
      <section className="bg-brandOrange px-4 py-10 text-black sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <h1 className="font-display text-4xl font-black uppercase leading-tight sm:text-5xl">{title}</h1>
        </div>
      </section>

      {customSection ? customSection : null}

      <section className="bg-black px-4 pb-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl rounded-xl border border-white/10 bg-white/5 p-8 text-center">
          <h3 className="text-3xl font-black uppercase text-white">Get Started with LinkNest</h3>
          <p className="mx-auto mt-3 max-w-2xl text-sm font-semibold text-white/80">
            Launch short links, improve campaign performance, and keep your team aligned in one platform.
          </p>
          {isAuthenticated ? (
            <Link
              to="/dashboard"
              className="mt-6 inline-flex rounded-full bg-brandOrange px-6 py-3 text-sm font-black uppercase text-black transition-transform duration-200 ease-in-out hover:-translate-y-0.5"
            >
              Go to Dashboard
            </Link>
          ) : (
            <Link
              to="/register"
              className="mt-6 inline-flex rounded-full bg-brandOrange px-6 py-3 text-sm font-black uppercase text-black transition-transform duration-200 ease-in-out hover:-translate-y-0.5"
            >
              Start Free Trial
            </Link>
          )}
        </div>
      </section>
    </main>
  );
}
