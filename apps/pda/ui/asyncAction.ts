// Keep device activation synchronous. Actions handle expected failures locally.
// Unexpected errors reach the browser error channel rather than an orphan promise.
export function asyncAction<Args extends unknown[]>(
  action: (...args: Args) => Promise<unknown>,
  failed: (error: unknown) => void = (error) => globalThis.reportError(error)
) {
  return (...args: Args): void => {
    action(...args).catch(failed)
  }
}
