#![no_std]

use soroban_sdk::{
    contract, contractevent, contractimpl, contracttype, symbol_short, Address, Env, String, Symbol,
};

#[derive(Clone)]
#[contracttype]
pub enum DataKey {
    PaymentCount,
    TotalAmount,
    Payment(u64),
}

#[derive(Clone, Debug, Eq, PartialEq)]
#[contracttype]
pub struct PaymentRecord {
    pub id: u64,
    pub from: Address,
    pub to: Address,
    pub amount: i128,
    pub memo: String,
}

#[contractevent(data_format = "map")]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PaymentRecorded {
    #[topic]
    pub from: Address,
    #[topic]
    pub to: Address,
    pub id: u64,
    pub amount: i128,
    pub total_amount: i128,
}

#[contract]
pub struct PaymentTracker;

#[contractimpl]
impl PaymentTracker {
    pub fn record_payment(
        env: Env,
        from: Address,
        to: Address,
        amount: i128,
        memo: String,
    ) -> u64 {
        if amount <= 0 {
            panic!("amount must be positive");
        }

        from.require_auth();

        let next_id = Self::payment_count(env.clone()) + 1;
        let record = PaymentRecord {
            id: next_id,
            from: from.clone(),
            to: to.clone(),
            amount,
            memo,
        };

        env.storage()
            .persistent()
            .set(&DataKey::Payment(next_id), &record);

        env.storage()
            .persistent()
            .set(&DataKey::PaymentCount, &next_id);

        let total_amount = Self::total_amount(env.clone()) + amount;
        env.storage()
            .persistent()
            .set(&DataKey::TotalAmount, &total_amount);

        PaymentRecorded {
            from,
            to,
            id: next_id,
            amount,
            total_amount,
        }
        .publish(&env);

        next_id
    }

    pub fn get_payment(env: Env, id: u64) -> Option<PaymentRecord> {
        env.storage().persistent().get(&DataKey::Payment(id))
    }

    pub fn payment_count(env: Env) -> u64 {
        env.storage()
            .persistent()
            .get(&DataKey::PaymentCount)
            .unwrap_or(0)
    }

    pub fn total_amount(env: Env) -> i128 {
        env.storage()
            .persistent()
            .get(&DataKey::TotalAmount)
            .unwrap_or(0)
    }

    pub fn version(_env: Env) -> Symbol {
        symbol_short!("v1")
    }
}

mod test;
