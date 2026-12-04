# Huginn Safety Tests

Recorded outputs from automated safety and invariant tests run on `main`.

## 1. Relayer Safety Tests (`npm test --workspace=@huginn/relayer`)

- Missing or invalid bearer token rejected with HTTP 401.
- Replayed relayer request with same `idempotencyKey` does not double-bet (`submitBet` called once).
- Bet placed after kickoff (`kickoffAt < now`) rejected with HTTP 400.
- Rate limiting enforced (`429` after `rateLimitMax` requests in window).
- Anchor program errors translated to user-facing messages (`mapProgramError`).

Observed output:
```text
> @huginn/relayer@1.0.0 test
> tsx --test test/*.test.ts

✔ mapProgramError translates Anchor errors into user-facing messages
✔ relayer rejects missing or invalid bearer token
✔ relayer enforces idempotency keys without double-betting
✔ relayer rejects bets after kickoff
✔ relayer enforces rate limiting
tests 5, pass 5, fail 0
```

## 2. Anchor Program Invariant Tests (`NO_DNA=1 cargo test -p huginn --lib`)

- `bet_payer_must_match_owner_or_authorized_chat_relayer`
- `early_propose_is_rejected_before_min_match_seconds`
- `min_bet_enforces_one_usdc_floor`
- `proposed_market_is_blocked_from_time_based_refund`
- `payouts_across_winners_do_not_exceed_the_pool`

Observed output:
```text
running 10 tests
test result: ok. 10 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out
```

## 3. Unverified Live-Net Scenarios

- Live devnet transaction for revoking chat key and failing a subsequent chat bet: UNVERIFIED (requires live Redis + relayer + funded user vault).
- Live devnet transaction for withdrawing from a vault with a non-owner wallet: UNVERIFIED (enforced by Anchor `has_one = owner` constraint in `Withdraw` accounts).
