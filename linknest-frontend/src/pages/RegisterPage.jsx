import { Link, useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import Button from "../components/common/Button";
import Input from "../components/common/Input";
import Spinner from "../components/Spinner";
import useAuth from "../hooks/useAuth";

export default function RegisterPage() {
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const { register, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated) {
      navigate("/dashboard", { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const onSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      await register(email.trim(), username.trim(), password);
      navigate("/login", { replace: true });
    } catch (registerError) {
      setError(registerError.message || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-brandOrange px-4 py-12">
      <section className="w-full max-w-md rounded-xl bg-[#c6c6c6] p-8 text-black shadow-float">
        <h1 className="mb-6 text-center text-3xl font-black uppercase">Register</h1>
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
            id="username"
            label="Username"
            type="text"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            placeholder="yourname"
            required
            minLength={3}
          />
          <Input
            id="password"
            label="Password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Choose a strong password"
            required
            minLength={8}
          />

          {error ? <p className="text-sm font-semibold text-red-700">{error}</p> : null}

          <Button type="submit" variant="green" className="w-full" disabled={loading}>
            {loading ? (
              <span className="flex items-center gap-2">
                <Spinner size="sm" />
                Creating
              </span>
            ) : (
              "CREATE ACCOUNT"
            )}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm font-semibold">
          Already have an account? <Link to="/login" className="underline">Login</Link>
        </p>
      </section>
    </main>
  );
}
