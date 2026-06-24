// app/components/WalletKitConnect.tsx
"use client";

import { useEffect, useRef } from "react";
import { Networks } from "@stellar/stellar-sdk";
import { StellarWalletsKit } from "@creit-tech/stellar-wallets-kit/sdk";
import { defaultModules } from "@creit-tech/stellar-wallets-kit/modules/utils";
import {
  KitEventType,
  SwkAppDarkTheme,
} from "@creit-tech/stellar-wallets-kit/types";
import { ButtonMode } from "@creit-tech/stellar-wallets-kit/components";

let kitStarted = false;

type Props = {
  onAddressChange: (address: string | undefined) => void;
  onDisconnect: () => void;
};

export default function WalletKitConnect({
  onAddressChange,
  onDisconnect,
}: Props) {
  const buttonRef = useRef<HTMLDivElement | null>(null);
  const onAddressChangeRef = useRef(onAddressChange);
  const onDisconnectRef = useRef(onDisconnect);

  useEffect(() => {
    onAddressChangeRef.current = onAddressChange;
    onDisconnectRef.current = onDisconnect;
  }, [onAddressChange, onDisconnect]);

  useEffect(() => {
    if (!buttonRef.current) return;

    if (!kitStarted) {
      StellarWalletsKit.init({
        network: Networks.TESTNET,
        modules: defaultModules(),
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
          shadow: "0 28px 90px rgba(0,0,0,0.55)",
          "border-radius": "1rem",
          "font-family": "Inter, ui-sans-serif, system-ui, sans-serif",
        },
        authModal: {
          showInstallLabel: true,
          hideUnsupportedWallets: true,
        },
      });

      kitStarted = true;
    }

    buttonRef.current.innerHTML = "";

    StellarWalletsKit.createButton(buttonRef.current, {
      mode: ButtonMode.free,
      classes:
        "wallet-kit-cta rounded-full bg-lime-300 px-5 py-3 font-semibold text-emerald-950 transition hover:bg-white",
    });

    const unsubscribeState = StellarWalletsKit.on(
      KitEventType.STATE_UPDATED,
      (event) => {
        onAddressChangeRef.current(event.payload.address);
      },
    );

    const unsubscribeDisconnect = StellarWalletsKit.on(
      KitEventType.DISCONNECT,
      () => {
        onDisconnectRef.current();
      },
    );

    StellarWalletsKit.getAddress()
      .then(({ address }) => {
        onAddressChangeRef.current(address);
      })
      .catch(() => {
        onAddressChangeRef.current(undefined);
      });

    return () => {
      unsubscribeState();
      unsubscribeDisconnect();
    };
  }, []);

  return <div ref={buttonRef} />;
}
