"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import Logo from "@/components/Logo";
import { createClient } from "@/lib/supabase/client";

export default function Navbar() {
  const router = useRouter();

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-20 bg-[#12122b]/80 backdrop-blur border-b border-white/10">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
        <Link href="/dashboard" className="flex items-center gap-2">
          <Logo size={30} />
          <span className="font-bold text-lg tracking-tight">Vidya</span>
        </Link>
        <button
          onClick={signOut}
          className="text-sm text-slate-400 hover:text-indigo-300 font-medium transition-colors"
        >
          Sign out
        </button>
      </div>
    </header>
  );
}
