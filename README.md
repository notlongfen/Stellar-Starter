## Wallet Integration

This project uses Stellar Wallets Kit as the wallet SDK layer.

For the Level 1 White Belt requirement, the app configures the SDK with FreighterModule and uses Stellar Testnet.

Wallet flow:

1. User connects Freighter through Stellar Wallets Kit.
2. App fetches the connected public address.
3. App loads the account balance from Stellar Testnet Horizon.
4. App builds a payment transaction.
5. User signs the transaction through the wallet SDK.
6. App submits the signed transaction to Stellar Testnet.
7. App displays success/failure feedback and transaction hash.
