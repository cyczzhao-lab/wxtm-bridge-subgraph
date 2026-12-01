import { newMockEvent } from "matchstick-as";
import {
  Address,
  BigInt,
  ByteArray,
  Bytes,
  crypto,
  ethereum,
} from "@graphprotocol/graph-ts";

// Gives the event a receipt holding its own log, with the target as these
// raw bytes, as graph-node passes it with `receipt: true`.
export function setReceiptLog(
  event: ethereum.Event,
  from: Address,
  target: Bytes,
  amount: BigInt,
  nonce: BigInt
): void {
  const values: Array<ethereum.Value> = [
    ethereum.Value.fromAddress(from),
    ethereum.Value.fromBytes(target),
    ethereum.Value.fromUnsignedBigInt(amount),
    ethereum.Value.fromUnsignedBigInt(nonce),
  ];
  const encoded = ethereum.encode(
    ethereum.Value.fromTuple(changetype<ethereum.Tuple>(values))
  )!;
  // Log data is the tuple without its leading head offset.
  const data = Bytes.fromUint8Array(encoded.subarray(32));
  const mock = newMockEvent();
  const topic = Bytes.fromByteArray(
    crypto.keccak256(
      ByteArray.fromUTF8("TokensUnwrapped(address,string,uint256,uint256)")
    )
  );
  const receiptLog = new ethereum.Log(
    event.address,
    [topic],
    data,
    mock.block.hash,
    Bytes.fromI32(1),
    event.transaction.hash,
    BigInt.fromI32(0),
    event.logIndex,
    event.logIndex,
    "",
    null
  );

  event.receipt!.logs = [receiptLog];
}
