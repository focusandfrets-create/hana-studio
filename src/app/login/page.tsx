
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase-browser";

export default function LoginPage() {
  const router = useRouter();
  const supabase = createClient();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setLoading(true);

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }

    router.replace("/manager");
    router.refresh();
  }

  return (
    <main className="min-h-screen bg-[#102c25] flex items-center justify-center px-6 py-12">
      <div className="w-full max-w-md">
        <div className="text-center mb-10">
          <p className="text-[#9ab9a4] text-xs tracking-[0.35em] uppercase mb-4">
            Your Creative Workspace
          </p>

          <h1 className="text-5xl font-semibold text-[#e8eee7] tracking-tight">
            HANA <span className="text-[#91b69b]">STUDIO</span>
          </h1>

          <p className="text-[#b4c7b9] mt-4 text-sm">
            A home for every song, every idea, every generation.
          </p>
        </div>

        <div className="bg-[#f3f1e8] rounded-3xl p-8 shadow-2xl">
          <h2 className="text-2xl font-semibold text-[#19392f]">
            Welcome back
          </h2>

          <p className="text-sm text-[#718078] mt-2 mb-8">
            Sign in to continue creating.
          </p>

          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-[#29483c] mb-2">
                Email address
              </label>

              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                required
                autoComplete="email"
                className="w-full rounded-xl border border-[#d5ded5] bg-white px-4 py-3 text-[#19392f] outline-none focus:ring-2 focus:ring-[#71977d]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#29483c] mb-2">
                Password
              </label>

              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                required
                autoComplete="current-password"
                className="w-full rounded-xl border border-[#d5ded5] bg-white px-4 py-3 text-[#19392f] outline-none focus:ring-2 focus:ring-[#71977d]"
              />
            </div>

            {error && (
              <p className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#244c3c] hover:bg-[#315d49] disabled:opacity-60 text-white font-medium py-3 transition-colors"
            >
              {loading ? "Signing in..." : "Sign in to HANA STUDIO"}
            </button>
          </form>

          <p className="text-center text-xs text-[#89958c] mt-8">
            Private workspace · Authorized access only
          </p>
        </div>

        <p className="text-center text-[#91aa99] text-xs mt-8">
          Made for music, memories and creative possibilities.
        </p>
      </div>
    </main>
  );
}
