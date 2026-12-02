import {
  assert,
  describe,
  test,
  clearStore,
  afterAll,
  dataSourceMock,
} from "matchstick-as/assembly/index";
import { Address, BigInt, Bytes, ethereum } from "@graphprotocol/graph-ts";
import { handleTokensUnwrapped } from "../src/w-tari-bridge";
import { TokensUnwrappedRecord } from "../generated/schema";
import { createTokensUnwrappedEvent } from "./w-tari-bridge-utils";
import { setReceiptLog } from "./receipt-utils";

describe("wTARI Bridge Entity Assertions", () => {
  afterAll(() => {
    clearStore();
  });

  test("TokensUnwrapped produces one record with contract and transactionData", () => {
    let bridge = Address.fromString("0x2222222222222222222222222222222222222222");
    let from = Address.fromString("0x1234567890123456789012345678901234567890");
    let targetTariAddress = "tari1wtari_target_address";
    let amount = BigInt.fromI32(1000000000);
    let nonce = BigInt.fromI32(42);

    let event = createTokensUnwrappedEvent(from, targetTariAddress, amount, nonce);
    event.address = bridge;
    setReceiptLog(event, from, Bytes.fromUTF8(targetTariAddress), amount, nonce);
    dataSourceMock.setNetwork("base-sepolia");

    handleTokensUnwrapped(event);

    assert.entityCount("TokensUnwrappedRecord", 1);

    let id =
      event.transaction.hash.toHex() +
      "-" +
      event.logIndex.toString() +
      "-" +
      nonce.toString();

    assert.fieldEquals("TokensUnwrappedRecord", id, "contract", bridge.toHexString());
    assert.fieldEquals("TokensUnwrappedRecord", id, "nonce", "42");
    assert.fieldEquals("TokensUnwrappedRecord", id, "signature", "TokensUnwrapped");
    assert.fieldEquals("TokensUnwrappedRecord", id, "chainId", "84532");
    assert.fieldEquals("TokensUnwrappedRecord", id, "from", from.toHexString());
    assert.fieldEquals("TokensUnwrappedRecord", id, "amount", "1000000000");
    assert.fieldEquals(
      "TokensUnwrappedRecord",
      id,
      "targetTariAddressRaw",
      Bytes.fromUTF8(targetTariAddress).toHexString()
    );

    let record = TokensUnwrappedRecord.load(id)!;
    let decoded = ethereum
      .decode("((address,string),uint256)", record.transactionData!)!
      .toTuple();
    let sender = decoded[0].toTuple();

    assert.addressEquals(sender[0].toAddress(), from);
    assert.stringEquals(sender[1].toString(), targetTariAddress);
    assert.bigIntEquals(decoded[1].toBigInt(), amount);
  });

  test("the target is not read from another contract's log at the same index", () => {
    let from = Address.fromString("0x1234567890123456789012345678901234567890");
    let amount = BigInt.fromI32(7);
    let nonce = BigInt.fromI32(44);
    let event = createTokensUnwrappedEvent(from, "tari1real", amount, nonce);
    event.logIndex = BigInt.fromI32(11);
    // The receipt's log at this index was emitted by another contract.
    let realAddress = event.address;
    event.address = Address.fromString("0x3333333333333333333333333333333333333333");
    setReceiptLog(event, from, Bytes.fromHexString("0xff"), amount, nonce);
    event.address = realAddress;
    let logs = event.receipt!.logs;
    let other = logs[0];
    // A genuine log of this event, at the same index, follows it.
    setReceiptLog(event, from, Bytes.fromUTF8("tari1real"), amount, nonce);
    event.receipt!.logs = [other, event.receipt!.logs[0]];

    handleTokensUnwrapped(event);

    let id = event.transaction.hash.toHex() + "-11-" + nonce.toString();
    assert.fieldEquals(
      "TokensUnwrappedRecord",
      id,
      "targetTariAddressRaw",
      Bytes.fromUTF8("tari1real").toHexString()
    );
  });

  test("targetTariAddressRaw holds the log's exact bytes, even when not UTF-8", () => {
    let from = Address.fromString("0x1234567890123456789012345678901234567890");
    let amount = BigInt.fromI32(7);
    let nonce = BigInt.fromI32(43);
    let raw = Bytes.fromHexString("0xff00fe");

    // graph-node would decode these bytes to a lossy string.
    let event = createTokensUnwrappedEvent(from, "\uFFFD", amount, nonce);
    event.logIndex = BigInt.fromI32(9);
    setReceiptLog(event, from, raw, amount, nonce);

    handleTokensUnwrapped(event);

    let id =
      event.transaction.hash.toHex() + "-9-" + nonce.toString();
    assert.fieldEquals("TokensUnwrappedRecord", id, "targetTariAddressRaw", "0xff00fe");
  });
});
