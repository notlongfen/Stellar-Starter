# Stellar Payflow

Stellar Payflow is a Stellar Testnet dApp built for the White, Yellow, and
Orange Belt submission path. It connects Stellar wallets through Stellar
Wallets Kit, funds testnet accounts, displays XLM balance, sends signed XLM
payments, tracks transaction feedback, discovers multiple wallet modules, and
adds a configurable Soroban/Stellar Asset Contract path with RPC event polling.

## Features

- Multi-wallet connection through Stellar Wallets Kit.
- Freighter-compatible Stellar Testnet flow.
- Wallet disconnect and live account state reset.
- Friendbot testnet funding for connected accounts.
- XLM balance loading from Horizon.
- Signed XLM payment submission on Stellar Testnet.
- Transaction status states: idle, pending, success, and error.
- Error classification for wallet not found, user rejection, insufficient
  balance, and execution failures.
- Recent payment activity from Horizon.
- Optional Stellar Asset Contract transfer path using Stellar RPC.
- Contract event polling for a supplied deployed contract address.
- Responsive Web3 UI with animated grid, execution console, and submission
  evidence panels.
- CI workflow for typecheck, tests, lint, and production build.

## Tech Stack

- Next.js 16 App Router
- React 19
- Tailwind CSS 4
- Stellar SDK 16
- Stellar Wallets Kit 2.3
- Node test runner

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

The test command currently reports 5 passing helper tests for Stellar address
validation, contract address validation, amount normalization, XLM-to-stroops
conversion, and identifier shortening.

## Submission Screenshots To Capture

- Wallet options available in the connect modal.
- Wallet connected state on the execution console.
- XLM balance displayed after connection or Friendbot funding.
- Successful testnet transaction with status message.
- Transaction hash shown in the console and linked to Stellar Expert.
- Contract address entered and event sync result shown.
- Mobile responsive UI.
- CI workflow running.
- Test output showing 5 passing tests.

## Contract Notes

The frontend includes a real contract-ready path, but this repository does not
ship a deployed Soroban contract ID by default. To use the contract flow:

1. Deploy a Soroban contract or Stellar Asset Contract on testnet.
2. Paste the deployed contract address into the Contract mode field.
3. Send a contract transfer or use Sync events to read recent events through
   `https://soroban-testnet.stellar.org`.
4. Add the deployed contract address and a verifiable transaction hash to this
   README before final submission.

## Required Final Submission Fields

- Public GitHub repository: add repository URL here.
- Live demo link: add Vercel, Netlify, or similar URL here.
- Deployed contract address: add testnet contract address here.
- Contract interaction transaction hash: add Stellar Expert hash here.
- Demo video link: add 1 to 2 minute walkthrough URL here.

