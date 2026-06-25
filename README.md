# Stellar Payflow

Stellar Payflow is a Stellar Testnet payment dApp with multi-wallet connection,
XLM payments, live balances, transaction feedback, and a deployed Soroban
Payment Tracker contract. The app covers the Yellow Belt requirements with a
real testnet contract, frontend contract calls, event polling, transaction
status tracking, and CI verification.

## Features

- Multi-wallet connection through Stellar Wallets Kit.
- Freighter-compatible Stellar Testnet flow.
- Wallet connect, switch, and disconnect.
- Friendbot funding for connected testnet accounts.
- XLM balance loading from Horizon.
- Signed XLM payment submission on Stellar Testnet.
- Deployed Soroban Payment Tracker contract call from the frontend.
- Payment Tracker state reads for payment count and total tracked stroops.
- Contract event polling through Stellar RPC.
- Transaction states: idle, pending, success, and error.
- Error classification for wallet not found, user rejection, insufficient
  balance, and execution failures.
- Recent payment activity from Horizon.
- Split-screen responsive Web3 UI with wallet, console, form, activity, and
  contract event surfaces.
- CI workflow for typecheck, frontend tests, contract tests, lint, and build.

## Tech Stack

- Next.js 16 App Router
- React 19
- Tailwind CSS 4
- Stellar SDK 16
- Stellar Wallets Kit 2.3
- Soroban SDK 23
- Rust contract tests
- Node test runner

## Local Setup

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

Open `http://localhost:3000`.

## Environment

```bash
NEXT_PUBLIC_PAYMENT_TRACKER_CONTRACT_ID=CAJSX5GZ6TYYDASWCQMX52BRUYA2GYTXMVXQIYMUF6AXQIBVWEPQRHOX
```

The app defaults to the deployed testnet contract above even when the env file
is not present.

## Verification

```bash
pnpm exec tsc --noEmit
pnpm test
pnpm test:contract
pnpm lint
pnpm build
```

Contract build:

```bash
pnpm build:contract
```

## Deployed Contract Evidence

- Network: Stellar Testnet
- Contract: `PaymentTracker`
- Contract ID: `CAJSX5GZ6TYYDASWCQMX52BRUYA2GYTXMVXQIYMUF6AXQIBVWEPQRHOX`
- WASM hash: `789baddc8e859eb4c51d428de1060e798872f6cadf8b5d0803c6b44968b65353`
- WASM upload transaction: `62c4881cb71f5cc30360f0e564314f25931c160e2b7ede240d25a8cb1f1a3fc8`
- Contract deploy transaction: `745e46ece09a855d4691224e5f7df496ce4e9a55f5149a1ce6b686ba897a46c4`
- Contract call transaction: `1b06d6b2cda09392fc5a50ce3e4aa3d238bb103ff4050eaef2d78bc2f0ebb842`

Explorer:

- Contract:
  `https://stellar.expert/explorer/testnet/contract/CAJSX5GZ6TYYDASWCQMX52BRUYA2GYTXMVXQIYMUF6AXQIBVWEPQRHOX`
- Contract call:
  `https://stellar.expert/explorer/testnet/tx/1b06d6b2cda09392fc5a50ce3e4aa3d238bb103ff4050eaef2d78bc2f0ebb842`

## Contract Workflow

The Soroban workspace lives in `contracts/`.

```bash
pnpm test:contract
pnpm build:contract
```

The deployed contract exposes:

- `record_payment(from, to, amount, memo)` writes a payment record and emits an
  event. The `from` address must authorize the call.
- `get_payment(id)` reads one stored payment.
- `payment_count()` reads the number of stored records.
- `total_amount()` reads the total tracked stroops.
- `version()` returns the contract version.

Frontend Contract mode builds a `record_payment` transaction, asks the connected
wallet to sign it, submits it through Stellar RPC, refreshes contract stats, and
syncs recent contract events.

## Submission Screenshots To Capture

- Wallet options available in the connect modal.
- Wallet connected state.
- XLM balance displayed.
- Successful testnet XLM transaction with hash.
- Contract mode using the deployed Payment Tracker contract.
- Successful contract interaction result with transaction hash.
- Contract event stream after syncing.
- Mobile responsive UI.
- CI workflow running.
- Test output showing frontend and contract tests passing.

## Required Final Submission Fields

- Public GitHub repository: add repository URL here.
- Live demo link: add Vercel, Netlify, or similar URL here.
- Deployed contract address:
  `CAJSX5GZ6TYYDASWCQMX52BRUYA2GYTXMVXQIYMUF6AXQIBVWEPQRHOX`
- Contract interaction transaction hash:
  `1b06d6b2cda09392fc5a50ce3e4aa3d238bb103ff4050eaef2d78bc2f0ebb842`
- Demo video link: add 1 to 2 minute walkthrough URL here.
