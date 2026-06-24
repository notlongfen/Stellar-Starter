"use client";

import { useMemo, useState } from "react";
import * as StellarSdk from "@stellar/stellar-sdk";

import { StellarWalletsKit } from "@creit-tech/stellar-wallets-kit/sdk";
import { FreighterModule } from "@creit-tech/stellar-wallets-kit/modules/freighter";
import WalletKitConnect from "./components/WalletKitConnect";

type TxStatus = "idle" | "loading" | "success" | "error";

const HORIZON_TESTNET = "https://horizon-testnet.stellar.org";

function shortAddress(address: string) {
  if (!address) return "";
  return `${address.slice(0, 6)}...${address.slice(-6)}`;
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  return "Something went wrong.";
}

export default function Home() {
  const [publicKey, setPublicKey] = useState("");
  const [balance, setBalance] = useState("");
  const [destination, setDestination] = useState("");
  const [amount, setAmount] = useState("");

  const [status, setStatus] = useState<TxStatus>("idle");
  const [message, setMessage] = useState("");
  const [txHash, setTxHash] = useState("");

  const server = useMemo(() => {
    return new StellarSdk.Horizon.Server(HORIZON_TESTNET);
  }, []);

  function initWalletKit() {
    StellarWalletsKit.init({
      modules: [new FreighterModule()],
      network: StellarSdk.Networks.TESTNET,
    });
  }

  async function fetchBalance(address: string) {
    const account = await server.loadAccount(address);

    const nativeBalance = account.balances.find(
      (item) => item.asset_type === "native",
    );

    return nativeBalance?.balance ?? "0";
  }

  async function handleConnect() {
    try {
      setStatus("loading");
      setMessage("Connecting wallet...");
      setTxHash("");

      initWalletKit();

      const { address } = await StellarWalletsKit.authModal();

      const xlmBalance = await fetchBalance(address);

      setPublicKey(address);
      setBalance(xlmBalance);
      setStatus("idle");
      setMessage("Wallet connected successfully.");
    } catch (error) {
      setStatus("error");
      setMessage(getErrorMessage(error));
    }
  }

  function handleDisconnect() {
    setPublicKey("");
    setBalance("");
    setDestination("");
    setAmount("");
    setStatus("idle");
    setMessage("Wallet disconnected.");
    setTxHash("");
  }

  async function handleRefreshBalance() {
    if (!publicKey) return;

    try {
      setStatus("loading");
      setMessage("Refreshing balance...");

      const xlmBalance = await fetchBalance(publicKey);

      setBalance(xlmBalance);
      setStatus("idle");
      setMessage("Balance refreshed.");
    } catch (error) {
      setStatus("error");
      setMessage(getErrorMessage(error));
    }
  }

  async function handleSendPayment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!publicKey) {
      setStatus("error");
      setMessage("Connect your wallet first.");
      return;
    }

    if (!destination.trim()) {
      setStatus("error");
      setMessage("Enter a destination wallet address.");
      return;
    }

    if (!amount || Number(amount) <= 0) {
      setStatus("error");
      setMessage("Enter a valid XLM amount.");
      return;
    }

    try {
      setStatus("loading");
      setMessage("Building transaction...");
      setTxHash("");

      initWalletKit();

      const sourceAccount = await server.loadAccount(publicKey);

      const transaction = new StellarSdk.TransactionBuilder(sourceAccount, {
        fee: StellarSdk.BASE_FEE,
        networkPassphrase: StellarSdk.Networks.TESTNET,
      })
        .addOperation(
          StellarSdk.Operation.payment({
            destination: destination.trim(),
            asset: StellarSdk.Asset.native(),
            amount: amount.trim(),
          }),
        )
        .setTimeout(60)
        .build();

      setMessage("Waiting for wallet signature...");

      const { signedTxXdr } = await StellarWalletsKit.signTransaction(
        transaction.toXDR(),
        {
          networkPassphrase: StellarSdk.Networks.TESTNET,
          address: publicKey,
        },
      );

      setMessage("Submitting transaction to Stellar Testnet...");

      const signedTransaction = StellarSdk.TransactionBuilder.fromXDR(
        signedTxXdr,
        StellarSdk.Networks.TESTNET,
      );

      const result = await server.submitTransaction(
        signedTransaction as StellarSdk.Transaction,
      );

      const newBalance = await fetchBalance(publicKey);

      setBalance(newBalance);
      setStatus("success");
      setTxHash(result.hash);
      setMessage("Transaction successful.");
      setAmount("");
    } catch (error) {
      setStatus("error");
      setMessage(getErrorMessage(error));
    }
  }

  async function handleWalletAddressChange(address: string | undefined) {
    if (!address) {
      setPublicKey("");
      setBalance("");
      return;
    }

    setPublicKey(address);

    try {
      const xlmBalance = await fetchBalance(address);
      setBalance(xlmBalance);
      setMessage("Wallet connected successfully.");
      setStatus("idle");
    } catch (error) {
      setStatus("error");
      setMessage(getErrorMessage(error));
    }
  }

  function handleKitDisconnect() {
    setPublicKey("");
    setBalance("");
    setDestination("");
    setAmount("");
    setStatus("idle");
    setMessage("Wallet disconnected.");
    setTxHash("");
  }

  const isConnected = Boolean(publicKey);
  const isLoading = status === "loading";

  return (
    <main className="min-h-screen bg-slate-950 text-white">
      <section className="mx-auto flex min-h-screen max-w-5xl flex-col px-6 py-10">
        <header className="mb-10 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="mb-2 text-sm font-medium text-cyan-300">
              Level 1 — White Belt
            </p>
            <h1 className="text-4xl font-bold tracking-tight md:text-5xl">
              Stellar Testnet Pay
            </h1>
            <p className="mt-3 max-w-2xl text-slate-300">
              Connect Freighter, view your XLM balance, and send a real Stellar
              Testnet transaction.
            </p>
          </div>

          <div className="rounded-full border border-cyan-400/30 bg-cyan-400/10 px-4 py-2 text-sm text-cyan-200">
            Stellar Testnet
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
          <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 shadow-2xl">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-semibold">Wallet</h2>
                <p className="text-sm text-slate-400">
                  Connect using Freighter wallet.
                </p>
              </div>

              <div
                className={`h-3 w-3 rounded-full ${
                  isConnected ? "bg-emerald-400" : "bg-slate-500"
                }`}
              />
            </div>

            <WalletKitConnect
              onAddressChange={handleWalletAddressChange}
              onDisconnect={handleKitDisconnect}
            />
          </section>

          <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 shadow-2xl">
            <h2 className="text-xl font-semibold">Send XLM</h2>
            <p className="mt-1 text-sm text-slate-400">
              Send a small amount to another funded Stellar Testnet account.
            </p>

            <form onSubmit={handleSendPayment} className="mt-6 space-y-5">
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-300">
                  Destination Address
                </label>
                <input
                  value={destination}
                  onChange={(event) => setDestination(event.target.value)}
                  placeholder="G..."
                  className="w-full rounded-2xl border border-white/10 bg-slate-900 px-4 py-3 font-mono text-sm outline-none transition placeholder:text-slate-600 focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-300">
                  Amount
                </label>
                <div className="flex overflow-hidden rounded-2xl border border-white/10 bg-slate-900 focus-within:border-cyan-400">
                  <input
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    placeholder="1.5"
                    type="number"
                    step="0.0000001"
                    min="0"
                    className="w-full bg-transparent px-4 py-3 outline-none"
                  />
                  <span className="border-l border-white/10 px-4 py-3 text-slate-400">
                    XLM
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={!isConnected || isLoading}
                className="w-full rounded-2xl bg-emerald-400 px-5 py-3 font-semibold text-slate-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isLoading ? "Processing..." : "Send XLM"}
              </button>
            </form>

            <div className="mt-6 rounded-2xl border border-white/10 bg-slate-900/80 p-4">
              <p className="mb-2 text-sm font-medium text-slate-300">
                Transaction Feedback
              </p>

              {status === "idle" && !message && (
                <p className="text-sm text-slate-500">
                  Transaction result will appear here.
                </p>
              )}

              {message && (
                <div
                  className={`rounded-xl p-3 text-sm ${
                    status === "success"
                      ? "bg-emerald-400/10 text-emerald-300"
                      : status === "error"
                        ? "bg-red-400/10 text-red-300"
                        : "bg-cyan-400/10 text-cyan-300"
                  }`}
                >
                  {status === "success" && "✅ "}
                  {status === "error" && "❌ "}
                  {status === "loading" && "⏳ "}
                  {message}
                </div>
              )}

              {txHash && (
                <div className="mt-4">
                  <p className="text-sm text-slate-400">Transaction Hash</p>
                  <p className="mt-1 break-all font-mono text-xs text-cyan-300">
                    {txHash}
                  </p>

                  <a
                    href={`https://stellar.expert/explorer/testnet/tx/${txHash}`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-block text-sm font-medium text-cyan-300 hover:text-cyan-200"
                  >
                    View on Stellar Expert →
                  </a>
                </div>
              )}
            </div>
          </section>
        </div>

        <section className="mt-6 rounded-3xl border border-white/10 bg-white/[0.04] p-6">
          <h2 className="text-lg font-semibold">Submission Screenshots</h2>
          <div className="mt-4 grid gap-3 text-sm text-slate-300 md:grid-cols-4">
            <div className="rounded-2xl bg-slate-900/80 p-4">
              1. Wallet connected state
            </div>
            <div className="rounded-2xl bg-slate-900/80 p-4">
              2. Balance displayed
            </div>
            <div className="rounded-2xl bg-slate-900/80 p-4">
              3. Successful transaction
            </div>
            <div className="rounded-2xl bg-slate-900/80 p-4">
              4. Transaction hash shown
            </div>
          </div>
        </section>
      </section>
    </main>
  );
}
