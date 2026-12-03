
"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export default function SupabaseTestPage() {
  const [status, setStatus] = useState("Checking connection...");

  useEffect(() => {
    async function testConnection() {
      const { error } = await supabase
        .from("artists")
        .select("id")
        .limit(1);

      if (!error) {
        setStatus("Connected successfully! Your database is responding.");
      } else if (error.code === "PGRST205" || error.code === "42P01") {
        setStatus(
          "Supabase is reachable! The artists table has not been created yet. This is expected."
        );
      } else {
        setStatus(`Connection check returned: ${error.message}`);
      }
    }

    testConnection();
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F5F4EC] p-6">
      <div className="w-full max-w-lg rounded-3xl border border-[#DDE2D6] bg-white p-8 shadow-sm">
        <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#DCE8D8] text-2xl font-semibold text-[#416B55]">
          H
        </div>

        <p className="text-xs font-semibold tracking-[0.2em] text-[#527D70]">
          HANA STUDIO
        </p>

        <h1 className="mt-3 text-2xl font-semibold text-[#294B3C]">
          Supabase Connection Test
        </h1>

        <p className="mt-5 rounded-2xl bg-[#F5F4EC] p-5 text-sm leading-7 text-[#416B55]">
          {status}
        </p>

        <a
          href="/"
          className="mt-6 inline-block text-sm font-medium text-[#527D70] hover:underline"
        >
          ← Return to Dashboard
        </a>
      </div>
    </main>
  );
}
