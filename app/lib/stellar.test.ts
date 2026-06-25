import assert from "node:assert/strict";
import test from "node:test";

import {
  DEFAULT_PAYMENT_TRACKER_CONTRACT_ID,
  isValidAccountAddress,
  isValidContractAddress,
  normalizeAmount,
  shortAddress,
  xlmToStroops,
} from "./stellar.ts";

const TEST_ACCOUNT =
  "GDXKB6FX3DY7OETX6Q7WWJHQ7TZX7LBBUWMYXKOVBDFNY67TKPGWZ5JI";
const TEST_CONTRACT =
  "CAAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQC526";

test("validates Stellar account addresses", () => {
  assert.equal(isValidAccountAddress(TEST_ACCOUNT), true);
  assert.equal(isValidAccountAddress("not-a-stellar-address"), false);
});

test("validates Stellar contract addresses", () => {
  assert.equal(isValidContractAddress(TEST_CONTRACT), true);
  assert.equal(isValidContractAddress(TEST_ACCOUNT), false);
});

test("ships a valid default Payment Tracker contract", () => {
  assert.equal(isValidContractAddress(DEFAULT_PAYMENT_TRACKER_CONTRACT_ID), true);
});

test("normalizes positive XLM amounts", () => {
  assert.equal(normalizeAmount("1.2300000"), "1.23");
  assert.equal(normalizeAmount("0.0000001"), "0.0000001");
  assert.throws(() => normalizeAmount("0"), /positive XLM amount/);
});

test("converts XLM to stroops", () => {
  assert.equal(xlmToStroops("1").toString(), "10000000");
  assert.equal(xlmToStroops("2.5000001").toString(), "25000001");
});

test("shortens long identifiers", () => {
  assert.equal(shortAddress(TEST_ACCOUNT), "GDXKB6...GWZ5JI");
});
