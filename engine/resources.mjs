const hour = 3_600_000;

export function validResourceLedger(ledger) {
    return ledger && Number.isSafeInteger(ledger.accruedMs) && ledger.accruedMs >= 0 &&
        Number.isSafeInteger(ledger.since) && ledger.since >= 0 && ledger.since <= 8640000000000000;
}

export function resourceLedger(soldier) {
    if (soldier.resourceLedger) return soldier.resourceLedger;
    const created = Date.parse(soldier.createdAt);
    const stopped = Date.parse(soldier.updatedAt);
    const since = Number.isFinite(created) ? created : null;
    return {
        since,
        accruedMs: soldier.status === "dead" && since !== null && Number.isFinite(stopped)
            ? Math.max(0, stopped - since) : 0
    };
}

export function accrueUntil(soldier, now) {
    const { since, accruedMs } = resourceLedger(soldier);
    const checkpoint = Math.max(now, since ?? now);
    return {
        since: checkpoint,
        accruedMs: accruedMs + (soldier.status === "alive" && since !== null ? checkpoint - since : 0)
    };
}

export function villageResources(roster, now = Date.now()) {
    let totalMs = 0;
    for (const soldier of roster) totalMs += accrueUntil(soldier, now).accruedMs;
    return Math.floor(totalMs / hour);
}
