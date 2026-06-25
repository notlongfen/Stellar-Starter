"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { StellarWalletsKit } from "@creit-tech/stellar-wallets-kit/sdk";
import type { ISupportedWallet } from "@creit-tech/stellar-wallets-kit/types";

import {
  buildPaymentXdr,
  buildPaymentTrackerRecordXdr,
  DEFAULT_PAYMENT_TRACKER_CONTRACT_ID,
  fundTestnetAccount,
  getContractEvents,
  getRecentPayments,
  getRpcSnapshot,
  getXlmBalance,
  HORIZON_TESTNET,
  isValidAccountAddress,
  isValidContractAddress,
  NETWORK,
  readPaymentTrackerStats,
  shortAddress,
  submitSignedSorobanXdr,
  submitSignedXdr,
  type ContractEventRecord,
  type PaymentTrackerStats,
  type PaymentRecord,
} from "./lib/stellar";
import { disconnectWallet, initWalletKit, signWithWallet } from "./lib/wallet-kit";

type TxStatus = "idle" | "pending" | "success" | "error";
type SendMode = "xlm" | "contract";

type RpcSnapshot = {
  health: string;
  ledger: number;
  networkPassphrase: string;
};

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;

  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }

  return "Something went wrong. Check the wallet state and try again.";
}

function classifyError(message: string) {
  const lower = message.toLowerCase();

  if (lower.includes("not installed") || lower.includes("no wallet")) {
    return "Wallet not found";
  }

  if (
    lower.includes("reject") ||
    lower.includes("closed") ||
    lower.includes("denied")
  ) {
    return "Signature rejected";
  }

  if (
    lower.includes("underfunded") ||
    lower.includes("insufficient") ||
    lower.includes("op_underfunded") ||
    lower.includes("tx_insufficient")
  ) {
    return "Insufficient balance";
  }

  return "Execution error";
}

function formatXlm(balance: string) {
  const parsed = Number(balance);
  if (!Number.isFinite(parsed)) return "0.0000";

  return parsed.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 7,
  });
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
}

export default function Home() {
  const [publicKey, setPublicKey] = useState("");
  const [balance, setBalance] = useState("");
  const [destination, setDestination] = useState("");
  const [amount, setAmount] = useState("1");
  const [contractId, setContractId] = useState(DEFAULT_PAYMENT_TRACKER_CONTRACT_ID);
  const [contractMemo, setContractMemo] = useState("yellow belt payment");
  const [sendMode, setSendMode] = useState<SendMode>("xlm");
  const [status, setStatus] = useState<TxStatus>("idle");
  const [message, setMessage] = useState("Connect a wallet to start on testnet.");
  const [errorType, setErrorType] = useState("");
  const [txHash, setTxHash] = useState("");
  const [walletOptions, setWalletOptions] = useState<ISupportedWallet[]>([]);
  const [activity, setActivity] = useState<PaymentRecord[]>([]);
  const [events, setEvents] = useState<ContractEventRecord[]>([]);
  const [trackerStats, setTrackerStats] = useState<PaymentTrackerStats | null>(null);
  const [rpcSnapshot, setRpcSnapshot] = useState<RpcSnapshot | null>(null);

  const isConnected = Boolean(publicKey);
  const isPending = status === "pending";
  const availableWallets = useMemo(
    () => walletOptions.filter((wallet) => wallet.isAvailable),
    [walletOptions],
  );

  const refreshBalance = useCallback(async (address: string) => {
    const xlmBalance = await getXlmBalance(address);
    setBalance(xlmBalance);
  }, []);

  const refreshActivity = useCallback(async (address: string) => {
    const recentPayments = await getRecentPayments(address);
    setActivity(recentPayments);
  }, []);

  const refreshRpc = useCallback(async () => {
    const snapshot = await getRpcSnapshot();
    setRpcSnapshot(snapshot);
  }, []);

  const refreshTrackerStats = useCallback(async (address: string, targetContractId: string) => {
    if (!isValidContractAddress(targetContractId)) return;

    const stats = await readPaymentTrackerStats({
      source: address,
      contractId: targetContractId,
    });
    setTrackerStats(stats);
  }, []);

  useEffect(() => {
    initWalletKit();

    StellarWalletsKit.refreshSupportedWallets()
      .then(setWalletOptions)
      .catch(() => setWalletOptions([]));

    const timer = window.setTimeout(() => {
      refreshRpc().catch(() => {
        setRpcSnapshot(null);
      });
    }, 0);

    return () => window.clearTimeout(timer);
  }, [refreshRpc]);

  useEffect(() => {
    if (!publicKey) return;

    const interval = window.setInterval(() => {
      refreshBalance(publicKey).catch(() => undefined);
      refreshActivity(publicKey).catch(() => undefined);
    }, 20_000);

    return () => window.clearInterval(interval);
  }, [publicKey, refreshActivity, refreshBalance]);

  async function handleWalletAddressChange(address: string | undefined) {
    setTxHash("");
    setErrorType("");

    if (!address) {
      setPublicKey("");
      setBalance("");
      setActivity([]);
      setMessage("Wallet disconnected.");
      setStatus("idle");
      return;
    }

    setPublicKey(address);
    setStatus("pending");
    setMessage("Wallet connected. Loading testnet account data...");

    try {
      await Promise.all([
        refreshBalance(address),
        refreshActivity(address),
        refreshRpc(),
        refreshTrackerStats(address, contractId),
      ]);
      setStatus("idle");
      setMessage("Wallet connected on Stellar Testnet.");
    } catch (error) {
      const nextMessage = getErrorMessage(error);
      setStatus("error");
      setErrorType(classifyError(nextMessage));
      setMessage(nextMessage);
    }
  }

  async function handleConnectWallet() {
    setStatus("pending");
    setMessage("Opening wallet selector...");
    setErrorType("");
    setTxHash("");

    try {
      initWalletKit();
      const { address } = await StellarWalletsKit.authModal();
      await handleWalletAddressChange(address);
    } catch (error) {
      const nextMessage = getErrorMessage(error);
      setStatus("error");
      setErrorType(classifyError(nextMessage));
      setMessage(nextMessage);
    }
  }

  async function handleDisconnect() {
    await disconnectWallet().catch(() => undefined);
    setPublicKey("");
    setBalance("");
    setDestination("");
    setActivity([]);
    setStatus("idle");
    setMessage("Wallet disconnected.");
    setTxHash("");
    setErrorType("");
  }

  async function handleFundAccount() {
    if (!publicKey) return;

    setStatus("pending");
    setMessage("Requesting testnet XLM from Friendbot...");
    setErrorType("");
    setTxHash("");

    try {
      const result = await fundTestnetAccount(publicKey);
      await Promise.all([refreshBalance(publicKey), refreshActivity(publicKey)]);
      setStatus("success");
      setTxHash(result.hash ?? "");
      setMessage("Testnet account funded.");
    } catch (error) {
      const nextMessage = getErrorMessage(error);
      setStatus("error");
      setErrorType(classifyError(nextMessage));
      setMessage(nextMessage);
    }
  }

  async function handleRefreshAll() {
    if (!publicKey) return;

    setStatus("pending");
    setMessage("Refreshing balance, activity, and RPC state...");
    setErrorType("");

    try {
      await Promise.all([refreshBalance(publicKey), refreshActivity(publicKey), refreshRpc()]);
      if (isValidContractAddress(contractId)) {
        const [latestEvents] = await Promise.all([
          getContractEvents(contractId),
          refreshTrackerStats(publicKey, contractId),
        ]);
        setEvents(latestEvents);
      }
      setStatus("idle");
      setMessage("Live state refreshed.");
    } catch (error) {
      const nextMessage = getErrorMessage(error);
      setStatus("error");
      setErrorType(classifyError(nextMessage));
      setMessage(nextMessage);
    }
  }

  async function handleLoadEvents() {
    setStatus("pending");
    setMessage("Reading contract events from Stellar RPC...");
    setErrorType("");

    try {
      const latestEvents = await getContractEvents(contractId);
      setEvents(latestEvents);
      setStatus("success");
      setMessage(
        latestEvents.length
          ? "Contract event stream synchronized."
          : "No recent events found for this contract.",
      );
    } catch (error) {
      const nextMessage = getErrorMessage(error);
      setStatus("error");
      setErrorType(classifyError(nextMessage));
      setMessage(nextMessage);
    }
  }

  async function handleSendPayment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!publicKey) {
      setStatus("error");
      setErrorType("Wallet not found");
      setMessage("Connect a wallet before sending.");
      return;
    }

    if (!isValidAccountAddress(destination)) {
      setStatus("error");
      setErrorType("Execution error");
      setMessage("Enter a valid destination public key.");
      return;
    }

    setStatus("pending");
    setMessage(
      sendMode === "contract"
        ? "Preparing Payment Tracker contract call..."
        : "Building Stellar payment transaction...",
    );
    setTxHash("");
    setErrorType("");

    try {
      const xdr =
        sendMode === "contract"
          ? await buildPaymentTrackerRecordXdr({
              source: publicKey,
              destination,
              amount,
              contractId,
              memo: contractMemo,
            })
          : await buildPaymentXdr({
              source: publicKey,
              destination,
              amount,
            });

      setMessage("Waiting for wallet signature...");
      const signedXdr = await signWithWallet(xdr, publicKey);

      setMessage(
        sendMode === "contract"
          ? "Submitting Payment Tracker contract call to Stellar RPC..."
          : "Submitting payment to Horizon...",
      );

      const result =
        sendMode === "contract"
          ? await submitSignedSorobanXdr(signedXdr)
          : await submitSignedXdr(signedXdr);

      const hash = "hash" in result ? result.hash : "";

      await Promise.all([refreshBalance(publicKey), refreshActivity(publicKey), refreshRpc()]);

      if (sendMode === "contract" && isValidContractAddress(contractId)) {
        const [latestEvents] = await Promise.all([
          getContractEvents(contractId),
          refreshTrackerStats(publicKey, contractId),
        ]);
        setEvents(latestEvents);
      }

      setStatus("success");
      setTxHash(hash);
      setMessage(
        sendMode === "contract"
          ? "Payment Tracker contract call confirmed."
          : "XLM payment confirmed on Stellar Testnet.",
      );
    } catch (error) {
      const nextMessage = getErrorMessage(error);
      setStatus("error");
      setErrorType(classifyError(nextMessage));
      setMessage(nextMessage);
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#07100e] text-[#f6fff9]">
      <div className="chain-grid" />
      <div className="radial-field" />

      <section className="relative mx-auto flex min-h-screen w-full max-w-7xl flex-col px-4 py-5 sm:px-6 lg:px-8">
        <header className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#0b1714]/80 px-4 py-3 backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-xl bg-lime-300 text-sm font-black text-emerald-950 shadow-[0_0_38px_rgba(190,255,80,0.35)]">
              SP
            </div>
            <div>
              <p className="text-sm font-semibold leading-none">Stellar Payflow</p>
              <p className="text-xs text-emerald-100/55">Testnet payments</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-full border border-lime-300/25 px-3 py-1 text-xs text-lime-100">
              {NETWORK}
            </span>
            <span className="hidden rounded-full border border-white/10 px-3 py-1 text-xs text-emerald-100/70 sm:inline-flex">
              {rpcSnapshot ? `Ledger ${rpcSnapshot.ledger}` : "RPC pending"}
            </span>
          </div>
        </header>

        <section className="grid flex-1 gap-5 py-5 lg:grid-cols-[390px_minmax(0,1fr)]">
          <aside className="space-y-5">
            <section className="rounded-3xl border border-white/10 bg-[#0b1714]/86 p-5 shadow-2xl backdrop-blur-xl">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-lime-100/60">
                    Wallet
                  </p>
                  <h1 className="mt-2 text-2xl font-semibold text-white">
                    Connect your testnet wallet
                  </h1>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    isConnected
                      ? "bg-lime-300 text-emerald-950"
                      : "bg-white/10 text-emerald-100/65"
                  }`}
                >
                  {isConnected ? "Connected" : "Not connected"}
                </span>
              </div>

              <button
                type="button"
                onClick={handleConnectWallet}
                disabled={isPending}
                className="mt-5 w-full rounded-2xl bg-lime-300 px-5 py-4 text-sm font-black uppercase tracking-[0.12em] text-emerald-950 shadow-[0_18px_55px_rgba(190,255,80,0.18)] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isConnected ? "Switch wallet" : "Connect wallet"}
              </button>

              <div className="mt-5 rounded-2xl border border-white/10 bg-black/18 p-4">
                <p className="text-xs uppercase tracking-[0.16em] text-emerald-100/45">
                  Account
                </p>
                <p className="mt-2 break-all font-mono text-sm text-white">
                  {publicKey || "No wallet connected"}
                </p>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-white/10 bg-white/[0.045] p-4">
                  <p className="text-xs text-emerald-100/45">Balance</p>
                  <p className="mt-2 text-2xl font-semibold text-lime-100">
                    {balance ? formatXlm(balance) : "0.00"}
                  </p>
                  <p className="text-xs text-emerald-100/40">XLM</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/[0.045] p-4">
                  <p className="text-xs text-emerald-100/45">Wallets</p>
                  <p className="mt-2 text-2xl font-semibold text-white">
                    {availableWallets.length}/{walletOptions.length || 0}
                  </p>
                  <p className="text-xs text-emerald-100/40">available</p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleFundAccount}
                  disabled={!isConnected || isPending}
                  className="rounded-2xl border border-lime-300/25 bg-lime-300/10 px-4 py-3 text-sm font-semibold text-lime-100 transition hover:bg-lime-300 hover:text-emerald-950 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Fund testnet
                </button>
                <button
                  type="button"
                  onClick={handleDisconnect}
                  disabled={!isConnected || isPending}
                  className="rounded-2xl border border-white/12 px-4 py-3 text-sm font-semibold text-emerald-50 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Disconnect
                </button>
              </div>
            </section>

            <section
              className={`rounded-3xl border p-5 backdrop-blur-xl ${
                status === "success"
                  ? "border-lime-300/25 bg-lime-300/10"
                  : status === "error"
                    ? "border-rose-300/25 bg-rose-300/10"
                    : status === "pending"
                      ? "border-cyan-200/25 bg-cyan-200/10"
                      : "border-white/10 bg-[#0b1714]/72"
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-100/50">
                  Status
                </p>
                <span className="rounded-full bg-black/20 px-3 py-1 text-xs capitalize text-white/75">
                  {status}
                </span>
              </div>
              <p className="mt-3 text-sm leading-6 text-emerald-50/82">{message}</p>
              {errorType && (
                <p className="mt-3 rounded-xl bg-black/20 px-3 py-2 text-xs font-semibold text-rose-100">
                  {errorType}
                </p>
              )}
              {txHash && (
                <div className="mt-4 rounded-2xl bg-black/22 p-3">
                  <p className="text-xs text-emerald-100/45">Transaction hash</p>
                  <p className="mt-1 break-all font-mono text-xs text-lime-100">
                    {txHash}
                  </p>
                  <a
                    href={`https://stellar.expert/explorer/testnet/tx/${txHash}`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-flex text-xs font-semibold text-white underline-offset-4 hover:underline"
                  >
                    View on Stellar Expert
                  </a>
                </div>
              )}
            </section>

            <section className="rounded-3xl border border-white/10 bg-[#0b1714]/72 p-5 backdrop-blur-xl">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-lime-100/55">
                    Wallet options
                  </p>
                  <h2 className="mt-1 text-lg font-semibold">Available connectors</h2>
                </div>
                <span className="rounded-full bg-white/10 px-3 py-1 text-xs text-emerald-100/65">
                  {walletOptions.length || 0}
                </span>
              </div>
              <div className="mt-4 grid gap-2">
                {(walletOptions.length ? walletOptions.slice(0, 5) : []).map((wallet) => (
                  <div
                    key={wallet.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/18 px-3 py-2.5"
                  >
                    <span className="truncate text-sm text-white">{wallet.name}</span>
                    <span
                      className={`size-2.5 rounded-full ${
                        wallet.isAvailable ? "bg-lime-300" : "bg-white/20"
                      }`}
                    />
                  </div>
                ))}
                {!walletOptions.length && (
                  <p className="rounded-2xl border border-dashed border-white/12 p-4 text-sm text-emerald-100/50">
                    Wallet modules load after the app initializes.
                  </p>
                )}
              </div>
            </section>
          </aside>

          <section className="space-y-5">
            <form
              onSubmit={handleSendPayment}
              className="rounded-3xl border border-white/10 bg-[#0b1714]/86 p-5 shadow-2xl backdrop-blur-xl sm:p-6"
            >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-lime-100/55">
                  Send payment
                </p>
                <h2 className="mt-2 text-3xl font-semibold">Transfer XLM</h2>
                <p className="mt-2 max-w-xl text-sm leading-6 text-emerald-100/55">
                  Connect a wallet, paste a recipient address, enter an amount,
                  and submit. Contract mode records the same payment intent in
                  the deployed Payment Tracker Soroban contract.
                </p>
              </div>
              <div className="grid grid-cols-2 rounded-2xl border border-white/10 bg-black/20 p-1 text-sm">
                <button
                  type="button"
                  onClick={() => setSendMode("xlm")}
                  className={`rounded-xl px-4 py-2 transition ${
                    sendMode === "xlm"
                      ? "bg-lime-300 text-emerald-950"
                      : "text-emerald-100/65 hover:text-white"
                  }`}
                >
                  XLM
                </button>
                <button
                  type="button"
                  onClick={() => setSendMode("contract")}
                  className={`rounded-xl px-4 py-2 transition ${
                    sendMode === "contract"
                      ? "bg-lime-300 text-emerald-950"
                      : "text-emerald-100/65 hover:text-white"
                  }`}
                >
                  Contract
                </button>
              </div>
            </div>

            <div className="mt-6 space-y-4">
              <label className="block">
                <span className="text-sm text-emerald-50/72">Destination address</span>
                <input
                  value={destination}
                  onChange={(event) => setDestination(event.target.value.trim())}
                  placeholder="G..."
                  className="mt-2 w-full rounded-2xl border border-white/10 bg-black/25 px-4 py-4 font-mono text-sm text-white outline-none transition placeholder:text-emerald-100/25 focus:border-lime-300/55"
                />
              </label>

              <label className="block">
                <span className="text-sm text-emerald-50/72">Amount</span>
                <div className="mt-2 flex rounded-2xl border border-white/10 bg-black/25 focus-within:border-lime-300/55">
                  <input
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                    placeholder="1.0000000"
                    type="number"
                    step="0.0000001"
                    min="0"
                    className="w-full bg-transparent px-4 py-4 text-white outline-none"
                  />
                  <span className="border-l border-white/10 px-4 py-4 text-sm text-emerald-100/55">
                    XLM
                  </span>
                </div>
              </label>

              {sendMode === "contract" && (
                <label className="block">
                  <span className="text-sm text-emerald-50/72">
                    Payment Tracker contract address
                  </span>
                  <input
                    value={contractId}
                    onChange={(event) => setContractId(event.target.value.trim())}
                    placeholder="C..."
                    className="mt-2 w-full rounded-2xl border border-white/10 bg-black/25 px-4 py-4 font-mono text-sm text-white outline-none transition placeholder:text-emerald-100/25 focus:border-lime-300/55"
                  />
                </label>
              )}

              {sendMode === "contract" && (
                <label className="block">
                  <span className="text-sm text-emerald-50/72">Contract memo</span>
                  <input
                    value={contractMemo}
                    onChange={(event) => setContractMemo(event.target.value)}
                    placeholder="yellow belt payment"
                    className="mt-2 w-full rounded-2xl border border-white/10 bg-black/25 px-4 py-4 text-sm text-white outline-none transition placeholder:text-emerald-100/25 focus:border-lime-300/55"
                  />
                </label>
              )}
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-[1fr_auto]">
              <button
                type="submit"
                disabled={!isConnected || isPending}
                className="rounded-2xl bg-lime-300 px-6 py-4 text-sm font-black uppercase tracking-[0.12em] text-emerald-950 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-45"
              >
                {isPending ? "Processing" : sendMode === "contract" ? "Record contract payment" : "Send XLM"}
              </button>
              <button
                type="button"
                onClick={handleRefreshAll}
                disabled={!isConnected || isPending}
                className="rounded-2xl border border-white/12 px-6 py-4 text-sm font-semibold text-emerald-50 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-45"
              >
                Refresh
              </button>
            </div>
          </form>

            <section className="rounded-3xl border border-white/10 bg-[#0b1714]/72 p-5 backdrop-blur-xl sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-lime-100/55">
                    Contract events
                  </p>
                  <h2 className="mt-2 text-xl font-semibold">RPC event stream</h2>
                </div>
                <button
                  type="button"
                  onClick={handleLoadEvents}
                  disabled={!isValidContractAddress(contractId) || isPending}
                  className="rounded-2xl border border-lime-300/20 px-4 py-2 text-sm font-semibold text-lime-100 transition hover:bg-lime-300 hover:text-emerald-950 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Sync events
                </button>
              </div>

              <div className="mt-5 space-y-3">
                {events.length ? (
                  events.map((event) => (
                    <div
                      key={event.id}
                      className="rounded-2xl border border-white/10 bg-black/20 p-4"
                    >
                      <div className="mb-2 flex items-center justify-between gap-3">
                        <span className="text-xs text-emerald-100/45">
                          Ledger {event.ledger}
                        </span>
                        <span className="font-mono text-[11px] text-lime-100">
                          {event.id}
                        </span>
                      </div>
                      <p className="break-all text-sm text-white/82">{event.topic}</p>
                      <p className="mt-2 break-all font-mono text-xs text-emerald-100/55">
                        {event.value}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="rounded-2xl border border-dashed border-white/12 p-5 text-sm text-emerald-100/55">
                    The deployed Payment Tracker contract is prefilled. Sync
                    events after a contract call to show recent activity.
                  </p>
                )}
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-white/10 bg-black/18 p-4">
                  <p className="text-xs text-emerald-100/45">Contract records</p>
                  <p className="mt-2 text-2xl font-semibold text-lime-100">
                    {trackerStats?.paymentCount ?? "0"}
                  </p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/18 p-4">
                  <p className="text-xs text-emerald-100/45">Tracked stroops</p>
                  <p className="mt-2 text-2xl font-semibold text-white">
                    {trackerStats?.totalAmount ?? "0"}
                  </p>
                </div>
              </div>
            </section>

            <section className="rounded-3xl border border-white/10 bg-[#0b1714]/72 p-5 backdrop-blur-xl sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-lime-100/55">
                  Activity
                </p>
                <h2 className="mt-2 text-xl font-semibold">Recent payments</h2>
              </div>
              <a
                href={publicKey ? `https://stellar.expert/explorer/testnet/account/${publicKey}` : HORIZON_TESTNET}
                target="_blank"
                rel="noreferrer"
                className="rounded-2xl border border-white/12 px-4 py-2 text-sm text-emerald-50 transition hover:bg-white/10"
              >
                Explorer
              </a>
            </div>

            <div className="mt-5 overflow-hidden rounded-3xl border border-white/10">
              {activity.length ? (
                activity.map((payment) => (
                  <div
                    key={payment.id}
                    className="grid gap-3 border-b border-white/10 bg-black/18 p-4 last:border-b-0 md:grid-cols-[1fr_auto]"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-mono text-xs text-emerald-100/55">
                        {shortAddress(payment.from)} to {shortAddress(payment.to)}
                      </p>
                      <p className="mt-1 text-sm text-white">{formatDate(payment.createdAt)}</p>
                    </div>
                    <div className="text-left md:text-right">
                      <p className="font-semibold text-lime-100">{formatXlm(payment.amount)} XLM</p>
                      <a
                        href={`https://stellar.expert/explorer/testnet/tx/${payment.hash}`}
                        target="_blank"
                        rel="noreferrer"
                        className="font-mono text-xs text-emerald-100/45 hover:text-white"
                      >
                        {shortAddress(payment.hash, 8, 8)}
                      </a>
                    </div>
                  </div>
                ))
              ) : (
                <p className="p-5 text-sm text-emerald-100/55">
                  Payment history appears after the connected account has testnet activity.
                </p>
              )}
            </div>
          </section>

          </section>
        </section>
      </section>
    </main>
  );
}
