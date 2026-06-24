"use client";

import { useEffect, useState } from "react";
import { StellarWalletsKit } from "@creit-tech/stellar-wallets-kit/sdk";
import { getXlmBalance, NETWORK, shortAddress } from "./lib/stellar";
import { initWalletKit } from "./lib/wallet-kit";

export default function Home() {
  const [publicKey, setPublicKey] = useState("");
  const [balance, setBalance] = useState("");
  const [message, setMessage] = useState("Connect a wallet to start on testnet.");

  useEffect(() => {
    initWalletKit();
  }, []);

  async function connectWallet() {
    setMessage("Opening wallet selector...");
    const { address } = await StellarWalletsKit.authModal();
    setPublicKey(address);
    setBalance(await getXlmBalance(address));
    setMessage("Wallet connected on Stellar Testnet.");
  }

  return (
    <main className="relative min-h-screen bg-[#07100e] p-5 text-white">
      <div className="chain-grid" />
      <section className="relative mx-auto grid max-w-7xl gap-5 lg:grid-cols-[390px_minmax(0,1fr)]">
        <aside className="rounded-3xl border border-white/10 bg-[#0b1714] p-5">
          <p className="text-xs uppercase tracking-[0.18em] text-lime-100/60">Wallet</p>
          <h1 className="mt-2 text-2xl font-semibold">Connect your testnet wallet</h1>
          <button type="button" onClick={connectWallet} className="mt-5 w-full rounded-2xl bg-lime-300 px-5 py-4 font-black text-emerald-950">
            {publicKey ? "Switch wallet" : "Connect wallet"}
          </button>
          <div className="mt-5 rounded-2xl border border-white/10 bg-black/20 p-4">
            <p className="font-mono text-sm">{publicKey ? shortAddress(publicKey) : "No wallet connected"}</p>
            <p className="mt-3 text-2xl text-lime-100">{balance || "0.00"} XLM</p>
          </div>
        </aside>
        <section className="rounded-3xl border border-white/10 bg-[#0b1714] p-6">
          <p className="text-sm text-lime-100">{NETWORK}</p>
          <h2 className="mt-3 text-3xl font-semibold">Send payment</h2>
          <p className="mt-3 text-emerald-100/70">{message}</p>
        </section>
      </section>
    </main>
  );
}
