#![cfg(test)]

use super::*;
use soroban_sdk::{testutils::Address as _, Address, Env, String};

#[test]
fn records_authorized_payment() {
    let env = Env::default();
    env.mock_all_auths();

    let contract_id = env.register(PaymentTracker, ());
    let client = PaymentTrackerClient::new(&env, &contract_id);
    let from = Address::generate(&env);
    let to = Address::generate(&env);
    let memo = String::from_str(&env, "yellow-belt");

    let id = client.record_payment(&from, &to, &25_000_000, &memo);
    let record = client.get_payment(&id).unwrap();

    assert_eq!(id, 1);
    assert_eq!(record.id, id);
    assert_eq!(record.from, from);
    assert_eq!(record.to, to);
    assert_eq!(record.amount, 25_000_000);
    assert_eq!(record.memo, memo);
    assert_eq!(client.payment_count(), 1);
    assert_eq!(client.total_amount(), 25_000_000);
}

#[test]
fn accumulates_multiple_payments() {
    let env = Env::default();
    env.mock_all_auths();

    let contract_id = env.register(PaymentTracker, ());
    let client = PaymentTrackerClient::new(&env, &contract_id);
    let from = Address::generate(&env);
    let to = Address::generate(&env);

    client.record_payment(&from, &to, &10, &String::from_str(&env, "first"));
    client.record_payment(&from, &to, &15, &String::from_str(&env, "second"));

    assert_eq!(client.payment_count(), 2);
    assert_eq!(client.total_amount(), 25);
}

#[test]
#[should_panic(expected = "amount must be positive")]
fn rejects_zero_amount() {
    let env = Env::default();
    env.mock_all_auths();

    let contract_id = env.register(PaymentTracker, ());
    let client = PaymentTrackerClient::new(&env, &contract_id);
    let from = Address::generate(&env);
    let to = Address::generate(&env);

    client.record_payment(&from, &to, &0, &String::from_str(&env, "bad"));
}

#[test]
fn exposes_contract_version() {
    let env = Env::default();
    let contract_id = env.register(PaymentTracker, ());
    let client = PaymentTrackerClient::new(&env, &contract_id);

    assert_eq!(client.version(), symbol_short!("v1"));
}
