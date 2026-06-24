"use client";

import { useEffect, useState } from "react";
import { NETWORK } from "./lib/stellar";
import { initWalletKit } from "./lib/wallet-kit";

export default function Home() {
  const [message, setMessage] = useState("Connect a wallet to start on testnet.");

  useEffect(() => {
    initWalletKit();
  }, []);

  return (
    <main className="min-h-screen bg-[#07100e] p-6 text-white">
      <section className="mx-auto max-w-5xl rounded-3xl border border-white/10 bg-[#0b1714] p-6">
        <p className="text-sm text-lime-100">{NETWORK}</p>
        <h1 className="mt-4 text-4xl font-semibold">Stellar Payflow</h1>
        <p className="mt-3 text-emerald-100/70">{message}</p>
        <button
          type="button"
          onClick={() => setMessage("Wallet selector is ready.")}
          className="mt-6 rounded-2xl bg-lime-300 px-5 py-3 font-semibold text-emerald-950"
        >
          Connect wallet
        </button>
      </section>
    </main>
  );
}
