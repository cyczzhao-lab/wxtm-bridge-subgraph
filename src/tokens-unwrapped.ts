import { TokensUnwrappedRecord } from "../generated/schema";
import {
  Address,
  Bytes,
  ethereum,
  BigInt,
  ByteArray,
  crypto,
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

// The target exactly as burned. graph-node decodes the string parameter
// lossily, so it is read as bytes (the same ABI encoding) from the log itself.
// Without the log, indexing stops rather than record a guess.
function rawTarget(event: ethereum.Event): Bytes {
  const receipt = event.receipt;

  if (receipt) {
    const logs = receipt.logs;
    // Index, emitter and event must all match, so no other log is read.
    const topic = crypto.keccak256(ByteArray.fromUTF8(TOKENS_UNWRAPPED_SIGNATURE));

    for (let i = 0; i < logs.length; i++) {
      if (
        logs[i].logIndex.equals(event.logIndex) &&
        logs[i].address.equals(event.address) &&
        logs[i].topics.length > 0 &&
        logs[i].topics[0].equals(topic)
      ) {
        // A dynamic tuple decodes with its head offset in front.
        const data = Bytes.fromHexString(TUPLE_OFFSET).concat(logs[i].data);
        const decoded = ethereum.decode("(address,bytes,uint256,uint256)", data);

        if (decoded) {
          return decoded.toTuple()[1].toBytes();
        }
      }
    }
  }

  log.critical("No decodable TokensUnwrapped log {} in the receipt of {}", [
    event.logIndex.toString(),
    event.transaction.hash.toHexString(),
  ]);
  return Bytes.empty();
}

const TOKENS_UNWRAPPED_SIGNATURE =
  "TokensUnwrapped(address,string,uint256,uint256)";

const TUPLE_OFFSET =
  "0x0000000000000000000000000000000000000000000000000000000000000020";

function insertTokensUnwrappedRecord(
  event: ethereum.Event,
  transactionDataSignature: TokensUnwrappedRecordSignature,
  nonce: BigInt,
  transactionData: Bytes,
  from: Address,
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
  tokensUnwrappedRecord.targetTariAddressRaw = rawTarget(event);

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
