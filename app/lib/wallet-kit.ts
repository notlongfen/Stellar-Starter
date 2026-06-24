"use client";

import { StellarWalletsKit } from "@creit-tech/stellar-wallets-kit/sdk";
import { FreighterModule } from "@creit-tech/stellar-wallets-kit/modules/freighter";
import { Networks } from "@stellar/stellar-sdk";

let initialized = false;

export function initWalletKit() {
  if (typeof window === "undefined") return;
  if (initialized) return;

  StellarWalletsKit.init({
    modules: [new FreighterModule()],
    network: Networks.TESTNET,
  });

  initialized = true;
}

export async function connectWallet() {
  initWalletKit();

  const { address } = await StellarWalletsKit.authModal();

  return address;
}

export async function getActiveWalletAddress() {
  initWalletKit();

  const { address } = await StellarWalletsKit.getAddress();

  return address;
}

export async function signWithWallet(xdr: string, address: string) {
  initWalletKit();

  const { signedTxXdr } = await StellarWalletsKit.signTransaction(xdr, {
    networkPassphrase: Networks.TESTNET,
    address,
  });

  return signedTxXdr;
}
