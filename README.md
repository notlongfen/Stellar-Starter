# Stellar Payflow

Stellar Payflow is a Stellar Testnet dApp for connecting wallets, funding testnet accounts, reading balances, and sending signed XLM payments.

## Features

- Multi-wallet connection through Stellar Wallets Kit.
- Freighter-compatible Stellar Testnet flow.
- Wallet disconnect and live account state reset.
- Friendbot testnet funding for connected accounts.
- XLM balance loading from Horizon.
- Signed XLM payment submission on Stellar Testnet.
- Transaction status states: idle, pending, success, and error.

## Local Setup

```bash
pnpm install
pnpm dev
```

Open `http://localhost:3000`.

## Verification

```bash
pnpm exec tsc --noEmit
pnpm test
pnpm lint
pnpm build
```
