import { newMockEvent } from "matchstick-as";
import { ethereum, Address, BigInt, Bytes } from "@graphprotocol/graph-ts";
import { setReceiptLog } from "./receipt-utils";
import { TokensUnwrapped } from "../generated/wTARIBridge/wTARIBridge";

export function createTokensUnwrappedEvent(
  from: Address,
  targetTariAddress: string,
  amount: BigInt,
  nonce: BigInt
): TokensUnwrapped {
  let tokensUnwrappedEvent = changetype<TokensUnwrapped>(newMockEvent());

  tokensUnwrappedEvent.parameters = new Array();

  tokensUnwrappedEvent.parameters.push(
    new ethereum.EventParam("from", ethereum.Value.fromAddress(from))
  );
  tokensUnwrappedEvent.parameters.push(
    new ethereum.EventParam(
      "targetTariAddress",
      ethereum.Value.fromString(targetTariAddress)
    )
  );
  tokensUnwrappedEvent.parameters.push(
    new ethereum.EventParam("amount", ethereum.Value.fromUnsignedBigInt(amount))
  );
  tokensUnwrappedEvent.parameters.push(
    new ethereum.EventParam("nonce", ethereum.Value.fromUnsignedBigInt(nonce))
  );

  setReceiptLog(
    tokensUnwrappedEvent,
    from,
    Bytes.fromUTF8(targetTariAddress),
    amount,
    nonce
  );

  return tokensUnwrappedEvent;
}
