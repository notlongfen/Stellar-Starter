# Payment Tracker Contract

This workspace contains the Soroban `PaymentTracker` contract used by the
Stellar Payflow frontend for Yellow Belt submission evidence.

## Commands

From the repository root:

```bash
pnpm test:contract
pnpm build:contract
```

From this directory:

```bash
cargo test
stellar contract build
```

## Testnet Deployment

- Contract ID: `CAJSX5GZ6TYYDASWCQMX52BRUYA2GYTXMVXQIYMUF6AXQIBVWEPQRHOX`
- WASM hash: `789baddc8e859eb4c51d428de1060e798872f6cadf8b5d0803c6b44968b65353`
- WASM upload transaction: `62c4881cb71f5cc30360f0e564314f25931c160e2b7ede240d25a8cb1f1a3fc8`
- Contract deploy transaction: `745e46ece09a855d4691224e5f7df496ce4e9a55f5149a1ce6b686ba897a46c4`
- Contract call transaction: `1b06d6b2cda09392fc5a50ce3e4aa3d238bb103ff4050eaef2d78bc2f0ebb842`

## Interface

- `record_payment(from, to, amount, memo) -> u64`
- `get_payment(id) -> Option<PaymentRecord>`
- `payment_count() -> u64`
- `total_amount() -> i128`
- `version() -> Symbol`
