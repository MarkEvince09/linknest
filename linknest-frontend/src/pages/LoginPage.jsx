import { Link, useLocation, useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import Button from "../components/common/Button";
import Input from "../components/common/Input";
import Spinner from "../components/Spinner";
import useAuth from "../hooks/useAuth";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const redirectTo = location.state?.from?.pathname || "/dashboard";

  useEffect(() => {
    if (isAuthenticated) {
      navigate(redirectTo, { replace: true });
    }
  }, [isAuthenticated, navigate, redirectTo]);

  const onSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      await login(email.trim(), password);
      navigate(redirectTo, { replace: true });
    } catch (loginError) {
      setError(loginError.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-brandOrange px-4 py-12">
      <section className="w-full max-w-md rounded-xl bg-[#c6c6c6] p-8 text-black shadow-float">
        <h1 className="mb-6 text-center text-3xl font-black uppercase">Login</h1>
        <form onSubmit={onSubmit} className="space-y-4">
          <Input
            id="email"
            label="Email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            required
          />
          <Input
            id="password"
            label="Password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Enter password"
            required
            minLength={8}
          />

          {error ? <p className="text-sm font-semibold text-red-700">{error}</p> : null}

          <Button type="submit" variant="green" className="w-full" disabled={loading}>
            {loading ? (
              <span className="flex items-center gap-2">
                <Spinner size="sm" />
                Signing In
              </span>
            ) : (
              "LOGIN"
            )}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm font-semibold">
          No account? <Link to="/register" className="underline">Register</Link>
        </p>
      </section>
    </main>
  );
}
