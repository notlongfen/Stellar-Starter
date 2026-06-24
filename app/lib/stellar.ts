import * as StellarSdk from "@stellar/stellar-sdk";

export const server = new StellarSdk.Horizon.Server(
  "https://horizon-testnet.stellar.org",
);

export const NETWORK = StellarSdk.Networks.TESTNET;

export async function getXlmBalance(publicKey: string) {
  const account = await server.loadAccount(publicKey);

  const nativeBalance = account.balances.find(
    (balance) => balance.asset_type === "native",
  );

  return nativeBalance?.balance ?? "0";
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
  const sourceAccount = await server.loadAccount(source);

  const tx = new StellarSdk.TransactionBuilder(sourceAccount, {
    fee: StellarSdk.BASE_FEE,
    networkPassphrase: NETWORK,
  })
    .addOperation(
      StellarSdk.Operation.payment({
        destination,
        asset: StellarSdk.Asset.native(),
        amount,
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
