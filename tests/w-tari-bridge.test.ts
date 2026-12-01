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
