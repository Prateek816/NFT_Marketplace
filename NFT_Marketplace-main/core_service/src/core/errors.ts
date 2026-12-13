/**
 * A structured error that every entry point (Express, CLI, other services)
 * can understand. `status` is an HTTP-friendly status code.
 */
export class CoreError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number = 400,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = "CoreError";
  }
}

/**
 * Normalise anything thrown by Umi / web3.js / mpl-core into a CoreError
 * with a readable message. The on-chain program remains the source of truth
 * for permissions; we only translate its answer.
 */
export function toCoreError(error: unknown): CoreError {
  if (error instanceof CoreError) return error;

  const err = error as {
    name?: string;
    message?: string;
    logs?: string[];
    cause?: unknown;
  };
  const message = String(err?.message ?? error ?? "Unknown error");
  const logs = Array.isArray(err?.logs) ? err.logs : undefined;
  const lower = message.toLowerCase();

  if (err?.name === "InvalidPublicKeyError") {
    return new CoreError("INVALID_PUBLIC_KEY", message, 400);
  }
  if (
    err?.name === "AccountNotFoundError" ||
    lower.includes("was not found at the provided address") ||
    lower.includes("account does not exist")
  ) {
    return new CoreError(
      "NOT_FOUND",
      "Account not found on Devnet. Check the address.",
      404
    );
  }
  if (lower.includes("blockhash not found") || lower.includes("block height exceeded")) {
    return new CoreError(
      "BLOCKHASH_EXPIRED",
      "The transaction expired before it was confirmed. Please try again.",
      409
    );
  }
  if (
    lower.includes("insufficient funds") ||
    lower.includes("insufficient lamports") ||
    lower.includes("no record of a prior credit")
  ) {
    return new CoreError(
      "INSUFFICIENT_FUNDS",
      "The wallet does not have enough Devnet SOL. Use a Devnet faucet and retry.",
      400,
      { logs }
    );
  }
  // Errors resolved by the Umi program repository (e.g. mpl-core errors)
  // carry a program-specific name such as "InvalidAuthority".
  if (logs && err?.name && err.name !== "Error") {
    return new CoreError(
      "PROGRAM_ERROR",
      `On-chain program rejected the transaction: ${err.name} — ${message}`,
      400,
      { logs }
    );
  }
  if (logs) {
    return new CoreError("TX_FAILED", message, 400, { logs });
  }
  if (lower.includes("fetch failed") || lower.includes("econnrefused") || lower.includes("429")) {
    return new CoreError(
      "RPC_UNAVAILABLE",
      "Could not reach the Solana RPC (or it is rate limiting). Try again shortly or set SOLANA_RPC_URL.",
      503
    );
  }
  return new CoreError("INTERNAL_ERROR", message, 500);
}
