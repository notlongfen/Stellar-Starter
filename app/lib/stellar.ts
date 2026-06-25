import * as StellarSdk from "@stellar/stellar-sdk";

export const HORIZON_TESTNET = "https://horizon-testnet.stellar.org";
export const SOROBAN_TESTNET_RPC = "https://soroban-testnet.stellar.org";
export const NETWORK = StellarSdk.Networks.TESTNET;
export const DEFAULT_PAYMENT_TRACKER_CONTRACT_ID =
  process.env.NEXT_PUBLIC_PAYMENT_TRACKER_CONTRACT_ID ??
  "CAJSX5GZ6TYYDASWCQMX52BRUYA2GYTXMVXQIYMUF6AXQIBVWEPQRHOX";

export const server = new StellarSdk.Horizon.Server(
  HORIZON_TESTNET,
);

export const rpcServer = new StellarSdk.rpc.Server(SOROBAN_TESTNET_RPC);

export type PaymentRecord = {
  id: string;
  hash: string;
  createdAt: string;
  amount: string;
  from: string;
  to: string;
};

export type ContractEventRecord = {
  id: string;
  ledger: number;
  topic: string;
  value: string;
};

export type PaymentTrackerStats = {
  paymentCount: string;
  totalAmount: string;
};

export function isValidAccountAddress(address: string) {
  return StellarSdk.StrKey.isValidEd25519PublicKey(address.trim());
}

export function isValidContractAddress(contractId: string) {
  return StellarSdk.StrKey.isValidContract(contractId.trim());
}

export function shortAddress(address: string, lead = 6, tail = 6) {
  if (!address) return "";
  return `${address.slice(0, lead)}...${address.slice(-tail)}`;
}

export function normalizeAmount(amount: string) {
  const parsed = Number(amount);

  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error("Enter a valid positive XLM amount.");
  }

  return parsed.toFixed(7).replace(/\.?0+$/, "");
}

export function xlmToStroops(amount: string) {
  const normalized = normalizeAmount(amount);
  const [whole, fraction = ""] = normalized.split(".");
  const paddedFraction = fraction.padEnd(7, "0").slice(0, 7);

  return BigInt(whole) * BigInt(10_000_000) + BigInt(paddedFraction || "0");
}

export async function getXlmBalance(publicKey: string) {
  if (!isValidAccountAddress(publicKey)) {
    throw new Error("The connected wallet address is not a valid Stellar public key.");
  }

  const account = await server.loadAccount(publicKey);

  const nativeBalance = account.balances.find(
    (balance) => balance.asset_type === "native",
  );

  return nativeBalance?.balance ?? "0";
}

export async function fundTestnetAccount(publicKey: string) {
  if (!isValidAccountAddress(publicKey)) {
    throw new Error("Connect a valid Stellar testnet account first.");
  }

  const response = await fetch(
    `https://friendbot.stellar.org?addr=${encodeURIComponent(publicKey)}`,
  );

  if (!response.ok) {
    throw new Error("Friendbot could not fund this account. It may already be funded.");
  }

  return response.json() as Promise<{ hash?: string }>;
}

export async function buildPaymentXdr({
  source,
  destination,
  amount,
}: {
  source: string;
  destination: string;
  amount: string;
}) {
  if (!isValidAccountAddress(source)) {
    throw new Error("Connect a valid source wallet.");
  }

  if (!isValidAccountAddress(destination)) {
    throw new Error("Enter a valid Stellar destination address.");
  }

  const sourceAccount = await server.loadAccount(source);

  const tx = new StellarSdk.TransactionBuilder(sourceAccount, {
    fee: StellarSdk.BASE_FEE,
    networkPassphrase: NETWORK,
  })
    .addOperation(
      StellarSdk.Operation.payment({
        destination,
        asset: StellarSdk.Asset.native(),
        amount: normalizeAmount(amount),
      }),
    )
    .setTimeout(60)
    .build();

  return tx.toXDR();
}

export async function submitSignedXdr(signedTxXdr: string) {
  const tx = StellarSdk.TransactionBuilder.fromXDR(signedTxXdr, NETWORK);

  return server.submitTransaction(tx);
}

export async function submitSignedSorobanXdr(signedTxXdr: string) {
  const tx = StellarSdk.TransactionBuilder.fromXDR(signedTxXdr, NETWORK);
  const sent = await rpcServer.sendTransaction(tx);

  if (sent.status === "ERROR") {
    throw new Error(sent.errorResult?.toString() ?? "Contract transaction failed.");
  }

  if (sent.status === "PENDING") {
    return rpcServer.pollTransaction(sent.hash);
  }

  return sent;
}

export async function getRecentPayments(publicKey: string) {
  if (!isValidAccountAddress(publicKey)) return [];

  const records = await server
    .payments()
    .forAccount(publicKey)
    .order("desc")
    .limit(8)
    .call();

  return records.records
    .filter((record) => record.type === "payment")
    .map((record) => {
      const payment = record as StellarSdk.Horizon.HorizonApi.PaymentOperationResponse;

      return {
        id: payment.id,
        hash: payment.transaction_hash,
        createdAt: payment.created_at,
        amount: payment.amount,
        from: payment.from,
        to: payment.to,
      } satisfies PaymentRecord;
    });
}

export async function getRpcSnapshot() {
  const [health, latestLedger, network] = await Promise.all([
    rpcServer.getHealth(),
    rpcServer.getLatestLedger(),
    rpcServer.getNetwork(),
  ]);

  return {
    health: health.status,
    ledger: latestLedger.sequence,
    networkPassphrase: network.passphrase,
  };
}

export async function getContractEvents(contractId: string) {
  if (!isValidContractAddress(contractId)) {
    throw new Error("Enter a valid deployed Stellar contract address.");
  }

  const latestLedger = await rpcServer.getLatestLedger();
  const startLedger = Math.max(1, latestLedger.sequence - 2_000);
  const response = await rpcServer.getEvents({
    startLedger,
    filters: [
      {
        type: "contract",
        contractIds: [contractId.trim()],
      },
    ],
    limit: 8,
  });

  return response.events.map((event) => {
    const topic = event.topic
      .map((item) => {
        try {
          return JSON.stringify(StellarSdk.scValToNative(item));
        } catch {
          return item.toXDR("base64");
        }
      })
      .join(" / ");

    let value = "";

    try {
      value = JSON.stringify(StellarSdk.scValToNative(event.value));
    } catch {
      value = event.value.toXDR("base64");
    }

    return {
      id: event.id,
      ledger: event.ledger,
      topic,
      value,
    } satisfies ContractEventRecord;
  });
}

async function simulateContractRead({
  source,
  contractId,
  method,
}: {
  source: string;
  contractId: string;
  method: string;
}) {
  if (!isValidAccountAddress(source)) {
    throw new Error("Connect a valid source wallet before reading contract state.");
  }

  if (!isValidContractAddress(contractId)) {
    throw new Error("Enter a valid deployed Payment Tracker contract address.");
  }

  const sourceAccount = await rpcServer.getAccount(source);
  const paymentTracker = new StellarSdk.Contract(contractId.trim());
  const transaction = new StellarSdk.TransactionBuilder(sourceAccount, {
    fee: StellarSdk.BASE_FEE,
    networkPassphrase: NETWORK,
  })
    .addOperation(paymentTracker.call(method))
    .setTimeout(60)
    .build();

  const simulation = await rpcServer.simulateTransaction(transaction);

  if (!StellarSdk.rpc.Api.isSimulationSuccess(simulation) || !simulation.result) {
    throw new Error(`Contract read failed for ${method}.`);
  }

  return StellarSdk.scValToNative(simulation.result.retval);
}

export async function readPaymentTrackerStats({
  source,
  contractId,
}: {
  source: string;
  contractId: string;
}): Promise<PaymentTrackerStats> {
  const [paymentCount, totalAmount] = await Promise.all([
    simulateContractRead({ source, contractId, method: "payment_count" }),
    simulateContractRead({ source, contractId, method: "total_amount" }),
  ]);

  return {
    paymentCount: paymentCount.toString(),
    totalAmount: totalAmount.toString(),
  };
}

export async function buildPaymentTrackerRecordXdr({
  source,
  contractId,
  destination,
  amount,
  memo,
}: {
  source: string;
  contractId: string;
  destination: string;
  amount: string;
  memo: string;
}) {
  if (!isValidAccountAddress(source)) {
    throw new Error("Connect a valid source wallet.");
  }

  if (!isValidAccountAddress(destination)) {
    throw new Error("Enter a valid Stellar destination address.");
  }

  if (!isValidContractAddress(contractId)) {
    throw new Error("Enter a valid Payment Tracker contract address.");
  }

  const sourceAccount = await rpcServer.getAccount(source);
  const paymentTracker = new StellarSdk.Contract(contractId.trim());
  const rawTransaction = new StellarSdk.TransactionBuilder(sourceAccount, {
    fee: StellarSdk.BASE_FEE,
    networkPassphrase: NETWORK,
  })
    .addOperation(
      paymentTracker.call(
        "record_payment",
        StellarSdk.Address.fromString(source).toScVal(),
        StellarSdk.Address.fromString(destination.trim()).toScVal(),
        StellarSdk.nativeToScVal(xlmToStroops(amount), { type: "i128" }),
        StellarSdk.nativeToScVal(memo.trim() || "payment", { type: "string" }),
      ),
    )
    .setTimeout(60)
    .build();

  const preparedTransaction =
    await rpcServer.prepareTransaction(rawTransaction);

  return preparedTransaction.toXDR();
}
