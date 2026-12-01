/**
 * Result type for domain/application boundaries — no exceptions across layers.
 */
export type Result<TSuccess, TError> =
  | { readonly ok: true; readonly value: TSuccess }
  | { readonly ok: false; readonly error: TError }

export const ok = <TSuccess>(value: TSuccess): Result<TSuccess, never> => ({ ok: true, value })
export const err = <TError>(error: TError): Result<never, TError> => ({ ok: false, error })

export const isOk = <TSuccess, TError>(r: Result<TSuccess, TError>): r is { ok: true; value: TSuccess } => r.ok
export const isErr = <TSuccess, TError>(r: Result<TSuccess, TError>): r is { ok: false; error: TError } => !r.ok

export const unwrap = <TSuccess, TError>(r: Result<TSuccess, TError>): TSuccess => {
  if (r.ok) return r.value
  throw new Error(`unwrap on Err: ${String((r as { error: TError }).error)}`)
}
