const SETTLE_TIME = 5000

/**
 * A snapshot can arrive after a later change was confirmed and still not have
 * it. Until this has passed, trust the confirmed change over the snapshot.
 */
export const isSettled = (savedAt: number) => Date.now() - savedAt > SETTLE_TIME
