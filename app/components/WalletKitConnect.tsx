"use client";

import { useEffect, useRef } from "react";
import { Networks } from "@stellar/stellar-sdk";
import { StellarWalletsKit } from "@creit-tech/stellar-wallets-kit/sdk";
import { defaultModules } from "@creit-tech/stellar-wallets-kit/modules/utils";
import {
  KitEventType,
  SwkAppDarkTheme,
} from "@creit-tech/stellar-wallets-kit/types";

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
        theme: SwkAppDarkTheme,
        network: Networks.TESTNET,
        modules: defaultModules(),
        authModal: {
          showInstallLabel: true,
          hideUnsupportedWallets: false,
        },
      });

      kitStarted = true;
    }

    buttonRef.current.innerHTML = "";

    StellarWalletsKit.createButton(buttonRef.current);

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
