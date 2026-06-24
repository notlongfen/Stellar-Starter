"use client";

import { StellarWalletsKit } from "@creit-tech/stellar-wallets-kit/sdk";
import { defaultModules } from "@creit-tech/stellar-wallets-kit/modules/utils";
import { SwkAppDarkTheme } from "@creit-tech/stellar-wallets-kit/types";
import { Networks } from "@stellar/stellar-sdk";

let initialized = false;

export function initWalletKit() {
  if (typeof window === "undefined") return;
  if (initialized) return;

  StellarWalletsKit.init({
    modules: defaultModules(),
    network: Networks.TESTNET,
    theme: {
      ...SwkAppDarkTheme,
      background: "#07110f",
      "background-secondary": "#0f1f1b",
      "foreground-strong": "#f8fff9",
      foreground: "#e7f7ed",
      "foreground-secondary": "#9fb4aa",
      primary: "#b8f34d",
      "primary-foreground": "#07110f",
      border: "rgba(199, 255, 102, 0.18)",
      shadow: "0 28px 90px rgba(0, 0, 0, 0.55)",
      "border-radius": "1rem",
      "font-family": "Inter, ui-sans-serif, system-ui, sans-serif",
    },
    authModal: {
      showInstallLabel: true,
      hideUnsupportedWallets: true,
    },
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

export async function disconnectWallet() {
  initWalletKit();

  await StellarWalletsKit.disconnect();
}
