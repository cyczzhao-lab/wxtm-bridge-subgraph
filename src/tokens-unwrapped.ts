import { TokensUnwrappedRecord } from "../generated/schema";
import {
  Address,
  Bytes,
  ethereum,
  BigInt,
  dataSource,
  log,
} from "@graphprotocol/graph-ts";

// Shared by the wXTMBridge and wTARIBridge handlers; both emit the same TokensUnwrapped event.
export function saveTokensUnwrappedRecord(
  event: ethereum.Event,
  from: Address,
  targetTariAddress: string,
  amount: BigInt,
  nonce: BigInt
): void {
  const data = encodeTokensUnwrappedNotification(from, targetTariAddress, amount);

  insertTokensUnwrappedRecord(
    event,
    TokensUnwrappedRecordSignature.TokensUnwrapped,
    nonce,
    data,
    from,
    targetTariAddress,
    amount
  );
}

// The chain id of the network this deployment indexes. An unknown network
// stops indexing rather than writing records under a wrong id.
function chainIdOf(network: string): i32 {
  if (network == "mainnet") return 1;
  if (network == "sepolia") return 11155111;
  if (network == "base") return 8453;
  if (network == "base-sepolia") return 84532;
  log.critical("No chain id for network {}", [network]);
  return 0;
}

function insertTokensUnwrappedRecord(
  event: ethereum.Event,
  transactionDataSignature: TokensUnwrappedRecordSignature,
  nonce: BigInt,
  transactionData: Bytes,
  from: Address,
  targetTariAddress: string,
  amount: BigInt
): void {
  let tokensUnwrappedRecord = new TokensUnwrappedRecord(
    `${event.transaction.hash.toHex()}-${event.logIndex.toString()}-${nonce.toString()}`
  );

  tokensUnwrappedRecord.nonce = nonce;
  tokensUnwrappedRecord.contract = event.address;
  tokensUnwrappedRecord.timestamp = event.block.timestamp;
  tokensUnwrappedRecord.blockHash = event.block.hash;
  tokensUnwrappedRecord.blockNumber = event.block.number;
  tokensUnwrappedRecord.transactionHash = event.transaction.hash;
  tokensUnwrappedRecord.logIndex = event.logIndex;
  tokensUnwrappedRecord.signature = transactionDataSignature;
  tokensUnwrappedRecord.transactionData = transactionData;
  tokensUnwrappedRecord.chainId = chainIdOf(dataSource.network());
  tokensUnwrappedRecord.from = from;
  tokensUnwrappedRecord.amount = amount;
  // shortcut: the UTF-8 of the string graph-node decoded, which is lossy for an
  // invalid UTF-8 target; read the log itself if the exact bytes ever matter.
  tokensUnwrappedRecord.targetTariAddressRaw = Bytes.fromUTF8(targetTariAddress);

  tokensUnwrappedRecord.save();
}

function encodeTokensUnwrappedNotification(
  from: Address,
  targetTariAddress: string,
  amount: BigInt
): Bytes {
  const fixedSizedArray = ethereum.Value.fromFixedSizedArray([
    ethereum.Value.fromAddress(from),
    ethereum.Value.fromString(targetTariAddress),
  ]);

  const tupleArray: Array<ethereum.Value> = [
    fixedSizedArray,
    ethereum.Value.fromUnsignedBigInt(amount),
  ];
  const tuple = changetype<ethereum.Tuple>(tupleArray);
  const encoded = ethereum.encode(ethereum.Value.fromTuple(tuple))!;

  return encoded;
}

export namespace TokensUnwrappedRecordSignature {
  export const TokensUnwrapped = "TokensUnwrapped";
}

export type TokensUnwrappedRecordSignature = string;
