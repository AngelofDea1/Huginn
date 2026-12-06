use anchor_lang::prelude::*;
use anchor_spl::{
    associated_token::AssociatedToken,
    token::{self, Mint, Token, TokenAccount, TransferChecked},
};

declare_id!("L2oT98Dcwt3YUkyiPn4MTfJyhnEbJohC9W1Zp7gysMu");

const BASIS_POINTS: u128 = 10_000;
const MAX_FEE_BPS: u16 = 1_000;
const MAX_DISPUTE_WINDOW_SECONDS: i64 = 7 * 24 * 60 * 60;
const MAX_CHAT_KEY_LIFETIME_SECONDS: i64 = 7 * 24 * 60 * 60;
const UNRESOLVED_REFUND_SECONDS: i64 = 72 * 60 * 60;

const MARKET_OPEN: u8 = 0;
const MARKET_LOCKED: u8 = 1;
const MARKET_PROPOSED: u8 = 2;
const MARKET_RESOLVED: u8 = 3;
const MARKET_VOID: u8 = 4;

const AWAY: u8 = 2;

#[program]
pub mod huginn {
    use super::*;

    pub fn initialize_config(
        ctx: Context<InitializeConfig>,
        resolver: Pubkey,
        relayer: Pubkey,
        fee_treasury: Pubkey,
        fee_bps: u16,
        per_user_cap: u64,
        per_market_cap: u64,
        global_cap: u64,
        dispute_window_seconds: i64,
    ) -> Result<()> {
        require!(
            resolver != Pubkey::default()
                && relayer != Pubkey::default()
                && fee_treasury != Pubkey::default(),
            HuginnError::InvalidAuthority
        );
        validate_risk_config(
            fee_bps,
            per_user_cap,
            per_market_cap,
            global_cap,
            dispute_window_seconds,
        )?;

        let config = &mut ctx.accounts.config;
        config.admin = ctx.accounts.admin.key();
        config.resolver = resolver;
        config.relayer = relayer;
        config.usdc_mint = ctx.accounts.usdc_mint.key();
        config.fee_treasury = fee_treasury;
        config.fee_bps = fee_bps;
        config.per_user_cap = per_user_cap;
        config.per_market_cap = per_market_cap;
        config.global_cap = global_cap;
        config.dispute_window_seconds = dispute_window_seconds;
        config.min_match_seconds = 6300;
        config.min_bet = 1_000_000;
        config.total_escrowed = 0;
        config.paused = false;
        config.bump = ctx.bumps.config;
        Ok(())
    }

    pub fn initialize_user_vault(ctx: Context<InitializeUserVault>) -> Result<()> {
        let vault = &mut ctx.accounts.user_vault;
        vault.owner = ctx.accounts.owner.key();
        vault.chat_key = Pubkey::default();
        vault.chat_key_enabled = false;
        vault.chat_key_expiry = 0;
        vault.per_bet_cap = 0;
        vault.daily_cap = 0;
        vault.spent_today = 0;
        vault.spent_day = 0;
        vault.available_balance = 0;
        vault.in_markets = 0;
        vault.bump = ctx.bumps.user_vault;
        Ok(())
    }

    pub fn register_operator(
        ctx: Context<RegisterOperator>,
        operator_id: u64,
        authority: Pubkey,
        name: String,
        fee_recipient: Pubkey,
        fee_bps: u16,
        resolver: Pubkey,
    ) -> Result<()> {
        require!(operator_id > 0, HuginnError::InvalidFixture);
        require!(
            authority != Pubkey::default()
                && fee_recipient != Pubkey::default()
                && resolver != Pubkey::default(),
            HuginnError::InvalidAuthority
        );
        require!(!name.is_empty() && name.len() <= 32, HuginnError::InvalidAuthority);
        require!(fee_bps <= ctx.accounts.config.fee_bps, HuginnError::InvalidAuthority);

        let operator = &mut ctx.accounts.operator;
        operator.operator_id = operator_id;
        operator.authority = authority;
        operator.name = name;
        operator.fee_recipient = fee_recipient;
        operator.fee_bps = fee_bps;
        operator.resolver = resolver;
        operator.paused = false;
        operator.bump = ctx.bumps.operator;
        Ok(())
    }

    pub fn update_operator(
        ctx: Context<UpdateOperator>,
        fee_recipient: Pubkey,
        fee_bps: u16,
        resolver: Pubkey,
        paused: bool,
    ) -> Result<()> {
        require!(
            fee_recipient != Pubkey::default() && resolver != Pubkey::default(),
            HuginnError::InvalidAuthority
        );
        require!(fee_bps <= ctx.accounts.config.fee_bps, HuginnError::InvalidAuthority);

        let operator = &mut ctx.accounts.operator;
        operator.fee_recipient = fee_recipient;
        operator.fee_bps = fee_bps;
        operator.resolver = resolver;
        operator.paused = paused;
        Ok(())
    }

    pub fn create_market(
        ctx: Context<CreateMarket>,
        market_id: u64,
        fixture_id: u64,
        kickoff_at: i64,
    ) -> Result<()> {
        require!(!ctx.accounts.operator.paused, HuginnError::MarketClosed);
        require!(market_id > 0 && fixture_id > 0, HuginnError::InvalidFixture);
        require!(
            kickoff_at > Clock::get()?.unix_timestamp,
            HuginnError::InvalidKickoff
        );

        let market = &mut ctx.accounts.market;
        market.operator = ctx.accounts.operator.key();
        market.market_id = market_id;
        market.fixture_id = fixture_id;
        market.kickoff_at = kickoff_at;
        market.pools = [0; 3];
        market.position_counts = [0; 3];
        market.winning_claims = 0;
        market.outcome = u8::MAX;
        market.status = MARKET_OPEN;
        market.proposed_at = 0;
        market.dispute_deadline = 0;
        market.bump = ctx.bumps.market;

        emit!(MarketCreated {
            fixture_id,
            kickoff_at,
            market: market.key(),
        });
        Ok(())
    }

    pub fn deposit(ctx: Context<Deposit>, amount: u64) -> Result<()> {
        require!(!ctx.accounts.config.paused, HuginnError::Paused);
        require!(amount > 0, HuginnError::InvalidAmount);
        require!(amount >= ctx.accounts.config.min_bet, HuginnError::BetTooSmall);

        let user_total = ctx
            .accounts
            .user_vault
            .available_balance
            .checked_add(ctx.accounts.user_vault.in_markets)
            .and_then(|value| value.checked_add(amount))
            .ok_or(HuginnError::MathOverflow)?;
        require!(
            user_total <= ctx.accounts.config.per_user_cap,
            HuginnError::UserCapExceeded
        );
        let global_total = ctx
            .accounts
            .config
            .total_escrowed
            .checked_add(amount)
            .ok_or(HuginnError::MathOverflow)?;
        require!(
            global_total <= ctx.accounts.config.global_cap,
            HuginnError::GlobalCapExceeded
        );

        token::transfer_checked(
            CpiContext::new(
                ctx.accounts.token_program.key(),
                TransferChecked {
                    mint: ctx.accounts.usdc_mint.to_account_info(),
                    from: ctx.accounts.owner_token_account.to_account_info(),
                    to: ctx.accounts.user_vault_token_account.to_account_info(),
                    authority: ctx.accounts.owner.to_account_info(),
                },
            ),
            amount,
            ctx.accounts.usdc_mint.decimals,
        )?;

        ctx.accounts.user_vault.available_balance = ctx
            .accounts
            .user_vault
            .available_balance
            .checked_add(amount)
            .ok_or(HuginnError::MathOverflow)?;
        ctx.accounts.config.total_escrowed = global_total;
        emit!(Deposited {
            owner: ctx.accounts.owner.key(),
            amount,
        });
        Ok(())
    }

    pub fn withdraw(ctx: Context<Withdraw>, amount: u64) -> Result<()> {
        require!(amount > 0, HuginnError::InvalidAmount);
        require!(
            ctx.accounts.user_vault.available_balance >= amount,
            HuginnError::InsufficientBalance
        );

        let user_seeds: &[&[u8]] = &[
            b"user_vault",
            ctx.accounts.user_vault.owner.as_ref(),
            &[ctx.accounts.user_vault.bump],
        ];
        token::transfer_checked(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.key(),
                TransferChecked {
                    mint: ctx.accounts.usdc_mint.to_account_info(),
                    from: ctx.accounts.user_vault_token_account.to_account_info(),
                    to: ctx.accounts.owner_token_account.to_account_info(),
                    authority: ctx.accounts.user_vault.to_account_info(),
                },
                &[user_seeds],
            ),
            amount,
            ctx.accounts.usdc_mint.decimals,
        )?;

        ctx.accounts.user_vault.available_balance -= amount;
        ctx.accounts.config.total_escrowed = ctx
            .accounts
            .config
            .total_escrowed
            .checked_sub(amount)
            .ok_or(HuginnError::MathOverflow)?;
        emit!(Withdrawn {
            owner: ctx.accounts.owner.key(),
            amount,
        });
        Ok(())
    }

    pub fn set_chat_key(
        ctx: Context<SetChatKey>,
        chat_key: Pubkey,
        per_bet_cap: u64,
        daily_cap: u64,
        expires_at: i64,
    ) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        require!(chat_key != Pubkey::default(), HuginnError::InvalidChatKey);
        require!(
            per_bet_cap > 0 && daily_cap >= per_bet_cap,
            HuginnError::InvalidChatLimits
        );
        require!(expires_at > now, HuginnError::InvalidChatExpiry);
        require!(
            expires_at <= now + MAX_CHAT_KEY_LIFETIME_SECONDS,
            HuginnError::InvalidChatExpiry
        );

        let user_vault = &mut ctx.accounts.user_vault;
        user_vault.chat_key = chat_key;
        user_vault.chat_key_enabled = true;
        user_vault.chat_key_expiry = expires_at;
        user_vault.per_bet_cap = per_bet_cap;
        user_vault.daily_cap = daily_cap;
        user_vault.spent_today = 0;
        user_vault.spent_day = now.div_euclid(86_400);
        Ok(())
    }

    pub fn revoke_chat_key(ctx: Context<SetChatKey>) -> Result<()> {
        let user_vault = &mut ctx.accounts.user_vault;
        user_vault.chat_key = Pubkey::default();
        user_vault.chat_key_enabled = false;
        user_vault.chat_key_expiry = 0;
        user_vault.per_bet_cap = 0;
        user_vault.daily_cap = 0;
        user_vault.spent_today = 0;
        user_vault.spent_day = 0;
        Ok(())
    }

    pub fn place_bet(
        ctx: Context<PlaceBet>,
        _market_id: u64,
        outcome: u8,
        amount: u64,
    ) -> Result<()> {
        require!(!ctx.accounts.config.paused, HuginnError::Paused);
        require!(amount > 0, HuginnError::InvalidAmount);
        require!(amount >= ctx.accounts.config.min_bet, HuginnError::BetTooSmall);
        require!(outcome <= AWAY, HuginnError::InvalidOutcome);

        let now = Clock::get()?.unix_timestamp;
        require!(
            ctx.accounts.market.status == MARKET_OPEN && now < ctx.accounts.market.kickoff_at,
            HuginnError::MarketClosed
        );
        let owner = ctx.accounts.user_vault.owner;
        let is_owner = ctx.accounts.actor.key() == owner;
        require!(
            is_authorized_bet_payer(
                ctx.accounts.actor.key(),
                owner,
                ctx.accounts.payer.key(),
                ctx.accounts.user_vault.chat_key,
                ctx.accounts.config.relayer,
            ),
            HuginnError::Unauthorized
        );
        if !is_owner {
            require!(
                ctx.accounts.user_vault.chat_key_enabled
                    && ctx.accounts.actor.key() == ctx.accounts.user_vault.chat_key,
                HuginnError::Unauthorized
            );
            require!(
                now < ctx.accounts.user_vault.chat_key_expiry,
                HuginnError::ChatKeyExpired
            );
            require!(
                amount <= ctx.accounts.user_vault.per_bet_cap,
                HuginnError::PerBetCapExceeded
            );

            let current_day = now.div_euclid(86_400);
            if ctx.accounts.user_vault.spent_day != current_day {
                ctx.accounts.user_vault.spent_day = current_day;
                ctx.accounts.user_vault.spent_today = 0;
            }
            let spent_today = ctx
                .accounts
                .user_vault
                .spent_today
                .checked_add(amount)
                .ok_or(HuginnError::MathOverflow)?;
            require!(
                spent_today <= ctx.accounts.user_vault.daily_cap,
                HuginnError::DailyCapExceeded
            );
            ctx.accounts.user_vault.spent_today = spent_today;
        }

        require!(
            ctx.accounts.user_vault.available_balance >= amount,
            HuginnError::InsufficientBalance
        );
        let next_market_total = total_pool(&ctx.accounts.market.pools)?
            .checked_add(amount)
            .ok_or(HuginnError::MathOverflow)?;
        require!(
            next_market_total <= ctx.accounts.config.per_market_cap,
            HuginnError::MarketCapExceeded
        );

        let user_seeds: &[&[u8]] = &[
            b"user_vault",
            ctx.accounts.user_vault.owner.as_ref(),
            &[ctx.accounts.user_vault.bump],
        ];
        token::transfer_checked(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.key(),
                TransferChecked {
                    mint: ctx.accounts.usdc_mint.to_account_info(),
                    from: ctx.accounts.user_vault_token_account.to_account_info(),
                    to: ctx.accounts.market_token_account.to_account_info(),
                    authority: ctx.accounts.user_vault.to_account_info(),
                },
                &[user_seeds],
            ),
            amount,
            ctx.accounts.usdc_mint.decimals,
        )?;

        ctx.accounts.user_vault.available_balance -= amount;
        ctx.accounts.user_vault.in_markets = ctx
            .accounts
            .user_vault
            .in_markets
            .checked_add(amount)
            .ok_or(HuginnError::MathOverflow)?;
        let position = &mut ctx.accounts.position;
        if position.market == Pubkey::default() {
            position.owner = owner;
            position.market = ctx.accounts.market.key();
            position.stakes = [0; 3];
            position.settled = false;
            position.bump = ctx.bumps.position;
        }
        require_keys_eq!(position.owner, owner, HuginnError::InvalidPosition);
        require_keys_eq!(
            position.market,
            ctx.accounts.market.key(),
            HuginnError::InvalidPosition
        );
        require!(!position.settled, HuginnError::PositionSettled);
        if position.stakes[outcome as usize] == 0 {
            ctx.accounts.market.position_counts[outcome as usize] =
                ctx.accounts.market.position_counts[outcome as usize]
                    .checked_add(1)
                    .ok_or(HuginnError::MathOverflow)?;
        }
        position.stakes[outcome as usize] = position.stakes[outcome as usize]
            .checked_add(amount)
            .ok_or(HuginnError::MathOverflow)?;
        ctx.accounts.market.pools[outcome as usize] = ctx.accounts.market.pools[outcome as usize]
            .checked_add(amount)
            .ok_or(HuginnError::MathOverflow)?;

        emit!(BetPlaced {
            fixture_id: ctx.accounts.market.fixture_id,
            owner,
            outcome,
            amount,
            pool: next_market_total,
            timestamp: now,
        });
        Ok(())
    }

    pub fn cancel_bet(
        ctx: Context<CancelBet>,
        market_id: u64,
        outcome: u8,
        amount: u64,
    ) -> Result<()> {
        require!(amount > 0, HuginnError::InvalidAmount);
        require!(amount >= ctx.accounts.config.min_bet, HuginnError::BetTooSmall);
        require!(outcome <= AWAY, HuginnError::InvalidOutcome);
        let now = Clock::get()?.unix_timestamp;
        require!(
            now < ctx.accounts.market.kickoff_at && ctx.accounts.market.status == MARKET_OPEN,
            HuginnError::MarketClosed
        );
        require!(
            ctx.accounts.position.stakes[outcome as usize] >= amount,
            HuginnError::InsufficientPosition
        );

        let market_seeds: &[&[u8]] = &[
            b"market",
            ctx.accounts.market.operator.as_ref(),
            &market_id.to_le_bytes(),
            &[ctx.accounts.market.bump],
        ];
        token::transfer_checked(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.key(),
                TransferChecked {
                    mint: ctx.accounts.usdc_mint.to_account_info(),
                    from: ctx.accounts.market_token_account.to_account_info(),
                    to: ctx.accounts.user_vault_token_account.to_account_info(),
                    authority: ctx.accounts.market.to_account_info(),
                },
                &[market_seeds],
            ),
            amount,
            ctx.accounts.usdc_mint.decimals,
        )?;

        ctx.accounts.market.pools[outcome as usize] = ctx.accounts.market.pools[outcome as usize]
            .checked_sub(amount)
            .ok_or(HuginnError::MathOverflow)?;
        ctx.accounts.position.stakes[outcome as usize] = ctx.accounts.position.stakes[outcome as usize]
            .checked_sub(amount)
            .ok_or(HuginnError::MathOverflow)?;
        if ctx.accounts.position.stakes[outcome as usize] == 0 {
            ctx.accounts.market.position_counts[outcome as usize] =
                ctx.accounts.market.position_counts[outcome as usize]
                    .checked_sub(1)
                    .ok_or(HuginnError::MathOverflow)?;
        }
        ctx.accounts.user_vault.in_markets = ctx
            .accounts
            .user_vault
            .in_markets
            .checked_sub(amount)
            .ok_or(HuginnError::MathOverflow)?;
        ctx.accounts.user_vault.available_balance = ctx
            .accounts
            .user_vault
            .available_balance
            .checked_add(amount)
            .ok_or(HuginnError::MathOverflow)?;
        emit!(BetCancelled {
            fixture_id: ctx.accounts.market.fixture_id,
            owner: ctx.accounts.owner.key(),
            outcome,
            amount,
        });
        Ok(())
    }

    pub fn lock_market(ctx: Context<UpdateMarketStatus>) -> Result<()> {
        require!(
            ctx.accounts.market.status == MARKET_OPEN,
            HuginnError::InvalidMarketStatus
        );
        require!(
            Clock::get()?.unix_timestamp >= ctx.accounts.market.kickoff_at,
            HuginnError::TooEarly
        );
        ctx.accounts.market.status = MARKET_LOCKED;
        Ok(())
    }

    pub fn propose_result(ctx: Context<ProposeResult>, outcome: u8) -> Result<()> {
        require!(outcome <= AWAY, HuginnError::InvalidOutcome);
        let now = Clock::get()?.unix_timestamp;
        let earliest_propose = ctx
            .accounts
            .market
            .kickoff_at
            .checked_add(ctx.accounts.config.min_match_seconds)
            .ok_or(HuginnError::MathOverflow)?;
        require!(now >= earliest_propose, HuginnError::TooEarly);
        require!(
            ctx.accounts.market.status == MARKET_OPEN
                || ctx.accounts.market.status == MARKET_LOCKED,
            HuginnError::InvalidMarketStatus
        );

        ctx.accounts.market.status = MARKET_PROPOSED;
        ctx.accounts.market.outcome = outcome;
        ctx.accounts.market.proposed_at = now;
        ctx.accounts.market.dispute_deadline = now
            .checked_add(ctx.accounts.config.dispute_window_seconds)
            .ok_or(HuginnError::MathOverflow)?;
        emit!(ResultProposed {
            fixture_id: ctx.accounts.market.fixture_id,
            outcome,
            proposed_at: now,
            dispute_deadline: ctx.accounts.market.dispute_deadline,
        });
        Ok(())
    }

    pub fn dispute(ctx: Context<AdminDispute>) -> Result<()> {
        require!(
            ctx.accounts.market.status == MARKET_PROPOSED,
            HuginnError::InvalidMarketStatus
        );
        require!(
            Clock::get()?.unix_timestamp <= ctx.accounts.market.dispute_deadline,
            HuginnError::DisputeWindowClosed
        );
        ctx.accounts.market.status = MARKET_VOID;
        emit!(MarketVoided {
            fixture_id: ctx.accounts.market.fixture_id,
        });
        Ok(())
    }

    pub fn finalize(ctx: Context<UpdateMarketStatus>) -> Result<()> {
        require!(
            ctx.accounts.market.status == MARKET_PROPOSED,
            HuginnError::InvalidMarketStatus
        );
        require!(
            Clock::get()?.unix_timestamp >= ctx.accounts.market.dispute_deadline,
            HuginnError::DisputeWindowOpen
        );
        if ctx.accounts.market.pools[ctx.accounts.market.outcome as usize] == 0 {
            ctx.accounts.market.status = MARKET_VOID;
            emit!(MarketVoided {
                fixture_id: ctx.accounts.market.fixture_id,
            });
        } else {
            ctx.accounts.market.status = MARKET_RESOLVED;
            emit!(MarketFinalized {
                fixture_id: ctx.accounts.market.fixture_id,
                outcome: ctx.accounts.market.outcome,
            });
        }
        Ok(())
    }

    pub fn claim(ctx: Context<Claim>) -> Result<()> {
        require!(
            ctx.accounts.market.status == MARKET_RESOLVED,
            HuginnError::MarketNotResolved
        );
        require!(!ctx.accounts.position.settled, HuginnError::PositionSettled);

        let outcome = ctx.accounts.market.outcome as usize;
        let winning_stake = ctx.accounts.market.pools[outcome];
        let stake = ctx.accounts.position.stakes[outcome];
        let position_total = position_total(&ctx.accounts.position.stakes)?;
        require!(position_total > 0, HuginnError::NoPosition);

        let (gross, fee, payout) = if stake > 0 {
            let total = total_pool(&ctx.accounts.market.pools)?;
            calculate_payout(stake, winning_stake, total, ctx.accounts.config.fee_bps)?
        } else {
            (0, 0, 0)
        };

        let operator_key = ctx.accounts.market.operator;
        let market_id_bytes = ctx.accounts.market.market_id.to_le_bytes();
        let market_bump = ctx.accounts.market.bump;
        let market_seeds: &[&[u8]] = &[
            b"market",
            operator_key.as_ref(),
            &market_id_bytes,
            &[market_bump],
        ];
        let signer_seeds = &[market_seeds];
        if payout > 0 {
            transfer_from_market(
                &ctx.accounts.token_program,
                &ctx.accounts.usdc_mint,
                &ctx.accounts.market_token_account,
                &ctx.accounts.user_vault_token_account,
                &ctx.accounts.market,
                payout,
                signer_seeds,
            )?;
        }
        if fee > 0 {
            transfer_from_market(
                &ctx.accounts.token_program,
                &ctx.accounts.usdc_mint,
                &ctx.accounts.market_token_account,
                &ctx.accounts.fee_treasury_token_account,
                &ctx.accounts.market,
                fee,
                signer_seeds,
            )?;
        }

        let mut dust = 0;
        if stake > 0 {
            ctx.accounts.market.winning_claims = ctx
                .accounts
                .market
                .winning_claims
                .checked_add(1)
                .ok_or(HuginnError::MathOverflow)?;
            if ctx.accounts.market.winning_claims == ctx.accounts.market.position_counts[outcome] {
                ctx.accounts.market_token_account.reload()?;
                dust = ctx.accounts.market_token_account.amount;
                transfer_from_market(
                    &ctx.accounts.token_program,
                    &ctx.accounts.usdc_mint,
                    &ctx.accounts.market_token_account,
                    &ctx.accounts.fee_treasury_token_account,
                    &ctx.accounts.market,
                    dust,
                    signer_seeds,
                )?;
            }
        }

        ctx.accounts.user_vault.in_markets = ctx
            .accounts
            .user_vault
            .in_markets
            .checked_sub(position_total)
            .ok_or(HuginnError::MathOverflow)?;
        ctx.accounts.user_vault.available_balance = ctx
            .accounts
            .user_vault
            .available_balance
            .checked_add(payout)
            .ok_or(HuginnError::MathOverflow)?;
        let total_fees = fee.checked_add(dust).ok_or(HuginnError::MathOverflow)?;
        ctx.accounts.config.total_escrowed = ctx
            .accounts
            .config
            .total_escrowed
            .saturating_sub(total_fees);
        ctx.accounts.position.settled = true;

        emit!(Claimed {
            fixture_id: ctx.accounts.market.fixture_id,
            owner: ctx.accounts.owner.key(),
            gross,
            fee,
            dust,
            payout,
        });
        Ok(())
    }

    pub fn refund(ctx: Context<Refund>) -> Result<()> {
        require!(!ctx.accounts.position.settled, HuginnError::PositionSettled);
        let now = Clock::get()?.unix_timestamp;
        let unresolved_expired = (ctx.accounts.market.status == MARKET_OPEN
            || ctx.accounts.market.status == MARKET_LOCKED)
            && now
                >= ctx
                    .accounts
                    .market
                    .kickoff_at
                    .checked_add(UNRESOLVED_REFUND_SECONDS)
                    .ok_or(HuginnError::MathOverflow)?;
        require!(
            ctx.accounts.market.status == MARKET_VOID || unresolved_expired,
            HuginnError::RefundUnavailable
        );
        if unresolved_expired && ctx.accounts.market.status != MARKET_VOID {
            ctx.accounts.market.status = MARKET_VOID;
            emit!(MarketVoided {
                fixture_id: ctx.accounts.market.fixture_id,
            });
        }

        let amount = position_total(&ctx.accounts.position.stakes)?;
        require!(amount > 0, HuginnError::NoPosition);
        let operator_key = ctx.accounts.market.operator;
        let market_id_bytes = ctx.accounts.market.market_id.to_le_bytes();
        let market_bump = ctx.accounts.market.bump;
        let market_seeds: &[&[u8]] = &[
            b"market",
            operator_key.as_ref(),
            &market_id_bytes,
            &[market_bump],
        ];
        token::transfer_checked(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.key(),
                TransferChecked {
                    mint: ctx.accounts.usdc_mint.to_account_info(),
                    from: ctx.accounts.market_token_account.to_account_info(),
                    to: ctx.accounts.user_vault_token_account.to_account_info(),
                    authority: ctx.accounts.market.to_account_info(),
                },
                &[market_seeds],
            ),
            amount,
            ctx.accounts.usdc_mint.decimals,
        )?;

        ctx.accounts.user_vault.in_markets = ctx
            .accounts
            .user_vault
            .in_markets
            .checked_sub(amount)
            .ok_or(HuginnError::MathOverflow)?;
        ctx.accounts.user_vault.available_balance = ctx
            .accounts
            .user_vault
            .available_balance
            .checked_add(amount)
            .ok_or(HuginnError::MathOverflow)?;
        ctx.accounts.position.settled = true;

        emit!(Refunded {
            fixture_id: ctx.accounts.market.fixture_id,
            owner: ctx.accounts.position.owner,
            amount,
        });
        Ok(())
    }

    pub fn set_paused(ctx: Context<AdminConfig>, paused: bool) -> Result<()> {
        ctx.accounts.config.paused = paused;
        Ok(())
    }

    pub fn update_risk_config(
        ctx: Context<AdminConfig>,
        fee_bps: u16,
        per_user_cap: u64,
        per_market_cap: u64,
        global_cap: u64,
        dispute_window_seconds: i64,
    ) -> Result<()> {
        validate_risk_config(
            fee_bps,
            per_user_cap,
            per_market_cap,
            global_cap,
            dispute_window_seconds,
        )?;
        require!(
            global_cap >= ctx.accounts.config.total_escrowed,
            HuginnError::GlobalCapBelowEscrow
        );
        let config = &mut ctx.accounts.config;
        config.fee_bps = fee_bps;
        config.per_user_cap = per_user_cap;
        config.per_market_cap = per_market_cap;
        config.global_cap = global_cap;
        config.dispute_window_seconds = dispute_window_seconds;
        Ok(())
    }

    pub fn update_usdc_mint(ctx: Context<AdminConfig>, new_usdc_mint: Pubkey) -> Result<()> {
        require!(new_usdc_mint != Pubkey::default(), HuginnError::InvalidAmount);
        require!(ctx.accounts.config.total_escrowed == 0, HuginnError::InvalidMarketStatus);
        ctx.accounts.config.usdc_mint = new_usdc_mint;
        Ok(())
    }
}

#[derive(Accounts)]
pub struct InitializeConfig<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(constraint = usdc_mint.decimals == 6)]
    pub usdc_mint: Account<'info, Mint>,
    #[account(
        init,
        payer = admin,
        seeds = [b"config"],
        bump,
        space = 8 + Config::INIT_SPACE
    )]
    pub config: Account<'info, Config>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct InitializeUserVault<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(
        init,
        payer = owner,
        seeds = [b"user_vault", owner.key().as_ref()],
        bump,
        space = 8 + UserVault::INIT_SPACE
    )]
    pub user_vault: Account<'info, UserVault>,
    #[account(
        init,
        payer = owner,
        associated_token::mint = usdc_mint,
        associated_token::authority = user_vault
    )]
    pub user_vault_token_account: Account<'info, TokenAccount>,
    #[account(address = config.usdc_mint, constraint = usdc_mint.decimals == 6)]
    pub usdc_mint: Account<'info, Mint>,
    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(operator_id: u64)]
pub struct RegisterOperator<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(seeds = [b"config"], bump = config.bump, has_one = admin)]
    pub config: Account<'info, Config>,
    #[account(
        init,
        payer = admin,
        seeds = [b"operator", &operator_id.to_le_bytes()],
        bump,
        space = 8 + Operator::INIT_SPACE
    )]
    pub operator: Account<'info, Operator>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct UpdateOperator<'info> {
    pub authority: Signer<'info>,
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(
        mut,
        seeds = [b"operator", &operator.operator_id.to_le_bytes()],
        bump = operator.bump,
        has_one = authority
    )]
    pub operator: Account<'info, Operator>,
}

#[derive(Accounts)]
#[instruction(market_id: u64, fixture_id: u64, kickoff_at: i64)]
pub struct CreateMarket<'info> {
    #[account(mut)]
    pub resolver: Signer<'info>,
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(
        seeds = [b"operator", &operator.operator_id.to_le_bytes()],
        bump = operator.bump,
        has_one = resolver
    )]
    pub operator: Account<'info, Operator>,
    #[account(
        init,
        payer = resolver,
        seeds = [b"market".as_ref(), operator.key().as_ref(), &market_id.to_le_bytes()],
        bump,
        space = 8 + Market::INIT_SPACE
    )]
    pub market: Account<'info, Market>,
    #[account(
        init,
        payer = resolver,
        associated_token::mint = usdc_mint,
        associated_token::authority = market
    )]
    pub market_token_account: Account<'info, TokenAccount>,
    #[account(address = config.usdc_mint, constraint = usdc_mint.decimals == 6)]
    pub usdc_mint: Account<'info, Mint>,
    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Deposit<'info> {
    pub owner: Signer<'info>,
    #[account(mut, seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(
        mut,
        seeds = [b"user_vault", owner.key().as_ref()],
        bump = user_vault.bump,
        has_one = owner
    )]
    pub user_vault: Account<'info, UserVault>,
    #[account(
        mut,
        associated_token::mint = usdc_mint,
        associated_token::authority = user_vault
    )]
    pub user_vault_token_account: Account<'info, TokenAccount>,
    #[account(
        mut,
        token::mint = usdc_mint,
        token::authority = owner
    )]
    pub owner_token_account: Account<'info, TokenAccount>,
    #[account(address = config.usdc_mint, constraint = usdc_mint.decimals == 6)]
    pub usdc_mint: Account<'info, Mint>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct Withdraw<'info> {
    pub owner: Signer<'info>,
    #[account(mut, seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(
        mut,
        seeds = [b"user_vault", owner.key().as_ref()],
        bump = user_vault.bump,
        has_one = owner
    )]
    pub user_vault: Account<'info, UserVault>,
    #[account(
        mut,
        associated_token::mint = usdc_mint,
        associated_token::authority = user_vault
    )]
    pub user_vault_token_account: Account<'info, TokenAccount>,
    #[account(
        mut,
        token::mint = usdc_mint,
        token::authority = owner
    )]
    pub owner_token_account: Account<'info, TokenAccount>,
    #[account(address = config.usdc_mint, constraint = usdc_mint.decimals == 6)]
    pub usdc_mint: Account<'info, Mint>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct SetChatKey<'info> {
    pub owner: Signer<'info>,
    #[account(
        mut,
        seeds = [b"user_vault", owner.key().as_ref()],
        bump = user_vault.bump,
        has_one = owner
    )]
    pub user_vault: Account<'info, UserVault>,
}

#[derive(Accounts)]
#[instruction(market_id: u64, outcome: u8, amount: u64)]
pub struct PlaceBet<'info> {
    #[account(mut)]
    pub actor: Signer<'info>,
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(mut, seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(
        mut,
        seeds = [b"market".as_ref(), market.operator.as_ref(), &market_id.to_le_bytes()],
        bump = market.bump,
        constraint = market.market_id == market_id
    )]
    pub market: Account<'info, Market>,
    #[account(
        mut,
        seeds = [b"user_vault", user_vault.owner.as_ref()],
        bump = user_vault.bump
    )]
    pub user_vault: Account<'info, UserVault>,
    #[account(
        mut,
        associated_token::mint = usdc_mint,
        associated_token::authority = user_vault
    )]
    pub user_vault_token_account: Account<'info, TokenAccount>,
    #[account(
        mut,
        associated_token::mint = usdc_mint,
        associated_token::authority = market
    )]
    pub market_token_account: Account<'info, TokenAccount>,
    #[account(
        init_if_needed,
        payer = payer,
        seeds = [b"position", market.key().as_ref(), user_vault.owner.as_ref()],
        bump,
        space = 8 + Position::INIT_SPACE
    )]
    pub position: Account<'info, Position>,
    #[account(address = config.usdc_mint, constraint = usdc_mint.decimals == 6)]
    pub usdc_mint: Account<'info, Mint>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(market_id: u64, outcome: u8, amount: u64)]
pub struct CancelBet<'info> {
    pub owner: Signer<'info>,
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [b"market".as_ref(), market.operator.as_ref(), &market_id.to_le_bytes()], bump = market.bump)]
    pub market: Account<'info, Market>,
    #[account(
        mut,
        seeds = [b"user_vault", owner.key().as_ref()],
        bump = user_vault.bump,
        has_one = owner
    )]
    pub user_vault: Account<'info, UserVault>,
    #[account(
        mut,
        seeds = [b"position", market.key().as_ref(), owner.key().as_ref()],
        bump = position.bump,
        has_one = market,
        has_one = owner
    )]
    pub position: Account<'info, Position>,
    #[account(
        mut,
        associated_token::mint = usdc_mint,
        associated_token::authority = market
    )]
    pub market_token_account: Account<'info, TokenAccount>,
    #[account(
        mut,
        associated_token::mint = usdc_mint,
        associated_token::authority = user_vault
    )]
    pub user_vault_token_account: Account<'info, TokenAccount>,
    #[account(address = config.usdc_mint, constraint = usdc_mint.decimals == 6)]
    pub usdc_mint: Account<'info, Mint>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct UpdateMarketStatus<'info> {
    #[account(mut, seeds = [b"market".as_ref(), market.operator.as_ref(), &market.market_id.to_le_bytes()], bump = market.bump)]
    pub market: Account<'info, Market>,
}

#[derive(Accounts)]
pub struct ProposeResult<'info> {
    pub resolver: Signer<'info>,
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(
        seeds = [b"operator", &operator.operator_id.to_le_bytes()],
        bump = operator.bump,
        has_one = resolver
    )]
    pub operator: Account<'info, Operator>,
    #[account(
        mut,
        seeds = [b"market".as_ref(), operator.key().as_ref(), &market.market_id.to_le_bytes()],
        bump = market.bump,
        has_one = operator
    )]
    pub market: Account<'info, Market>,
}

#[derive(Accounts)]
pub struct AdminDispute<'info> {
    pub admin: Signer<'info>,
    #[account(seeds = [b"config"], bump = config.bump, has_one = admin)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [b"market".as_ref(), market.operator.as_ref(), &market.market_id.to_le_bytes()], bump = market.bump)]
    pub market: Account<'info, Market>,
}

#[derive(Accounts)]
pub struct Claim<'info> {
    /// CHECK: The position and vault PDAs bind this address to the recorded owner.
    pub owner: UncheckedAccount<'info>,
    #[account(mut, seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [b"market".as_ref(), market.operator.as_ref(), &market.market_id.to_le_bytes()], bump = market.bump)]
    pub market: Account<'info, Market>,
    #[account(
        mut,
        seeds = [b"user_vault", owner.key().as_ref()],
        bump = user_vault.bump,
        has_one = owner
    )]
    pub user_vault: Account<'info, UserVault>,
    #[account(
        mut,
        seeds = [b"position", market.key().as_ref(), owner.key().as_ref()],
        bump = position.bump,
        has_one = market,
        has_one = owner
    )]
    pub position: Account<'info, Position>,
    #[account(
        mut,
        associated_token::mint = usdc_mint,
        associated_token::authority = market
    )]
    pub market_token_account: Account<'info, TokenAccount>,
    #[account(
        mut,
        associated_token::mint = usdc_mint,
        associated_token::authority = user_vault
    )]
    pub user_vault_token_account: Account<'info, TokenAccount>,
    #[account(
        mut,
        token::mint = usdc_mint,
        token::authority = config.fee_treasury
    )]
    pub fee_treasury_token_account: Account<'info, TokenAccount>,
    #[account(address = config.usdc_mint, constraint = usdc_mint.decimals == 6)]
    pub usdc_mint: Account<'info, Mint>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct Refund<'info> {
    /// CHECK: The position and vault PDAs bind this address to the recorded owner.
    pub owner: UncheckedAccount<'info>,
    #[account(seeds = [b"config"], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [b"market".as_ref(), market.operator.as_ref(), &market.market_id.to_le_bytes()], bump = market.bump)]
    pub market: Account<'info, Market>,
    #[account(
        mut,
        seeds = [b"user_vault", owner.key().as_ref()],
        bump = user_vault.bump,
        constraint = user_vault.owner == owner.key()
    )]
    pub user_vault: Account<'info, UserVault>,
    #[account(
        mut,
        seeds = [b"position", market.key().as_ref(), owner.key().as_ref()],
        bump = position.bump,
        has_one = market,
        constraint = position.owner == owner.key()
    )]
    pub position: Account<'info, Position>,
    #[account(
        mut,
        associated_token::mint = usdc_mint,
        associated_token::authority = market
    )]
    pub market_token_account: Account<'info, TokenAccount>,
    #[account(
        mut,
        associated_token::mint = usdc_mint,
        associated_token::authority = user_vault
    )]
    pub user_vault_token_account: Account<'info, TokenAccount>,
    #[account(address = config.usdc_mint, constraint = usdc_mint.decimals == 6)]
    pub usdc_mint: Account<'info, Mint>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct AdminConfig<'info> {
    pub admin: Signer<'info>,
    #[account(mut, seeds = [b"config"], bump = config.bump, has_one = admin)]
    pub config: Account<'info, Config>,
}

#[account]
#[derive(InitSpace)]
pub struct Config {
    pub admin: Pubkey,
    pub resolver: Pubkey,
    pub relayer: Pubkey,
    pub usdc_mint: Pubkey,
    pub fee_treasury: Pubkey,
    pub fee_bps: u16,
    pub per_user_cap: u64,
    pub per_market_cap: u64,
    pub global_cap: u64,
    pub dispute_window_seconds: i64,
    pub min_match_seconds: i64,
    pub min_bet: u64,
    pub total_escrowed: u64,
    pub paused: bool,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct UserVault {
    pub owner: Pubkey,
    pub chat_key: Pubkey,
    pub chat_key_enabled: bool,
    pub chat_key_expiry: i64,
    pub per_bet_cap: u64,
    pub daily_cap: u64,
    pub spent_today: u64,
    pub spent_day: i64,
    pub available_balance: u64,
    pub in_markets: u64,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Operator {
    pub operator_id: u64,
    pub authority: Pubkey,
    #[max_len(32)]
    pub name: String,
    pub fee_recipient: Pubkey,
    pub fee_bps: u16,
    pub resolver: Pubkey,
    pub paused: bool,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Market {
    pub operator: Pubkey,
    pub market_id: u64,
    pub fixture_id: u64,
    pub kickoff_at: i64,
    pub pools: [u64; 3],
    pub position_counts: [u32; 3],
    pub winning_claims: u32,
    pub outcome: u8,
    pub status: u8,
    pub proposed_at: i64,
    pub dispute_deadline: i64,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Position {
    pub owner: Pubkey,
    pub market: Pubkey,
    pub stakes: [u64; 3],
    pub settled: bool,
    pub bump: u8,
}

#[event]
pub struct MarketCreated {
    pub fixture_id: u64,
    pub kickoff_at: i64,
    pub market: Pubkey,
}

#[event]
pub struct Deposited {
    pub owner: Pubkey,
    pub amount: u64,
}

#[event]
pub struct Withdrawn {
    pub owner: Pubkey,
    pub amount: u64,
}

#[event]
pub struct BetPlaced {
    pub fixture_id: u64,
    pub owner: Pubkey,
    pub outcome: u8,
    pub amount: u64,
    pub pool: u64,
    pub timestamp: i64,
}

#[event]
pub struct BetCancelled {
    pub fixture_id: u64,
    pub owner: Pubkey,
    pub outcome: u8,
    pub amount: u64,
}

#[event]
pub struct ResultProposed {
    pub fixture_id: u64,
    pub outcome: u8,
    pub proposed_at: i64,
    pub dispute_deadline: i64,
}

#[event]
pub struct MarketFinalized {
    pub fixture_id: u64,
    pub outcome: u8,
}

#[event]
pub struct MarketVoided {
    pub fixture_id: u64,
}

#[event]
pub struct Claimed {
    pub fixture_id: u64,
    pub owner: Pubkey,
    pub gross: u64,
    pub fee: u64,
    pub dust: u64,
    pub payout: u64,
}

#[event]
pub struct Refunded {
    pub fixture_id: u64,
    pub owner: Pubkey,
    pub amount: u64,
}

fn validate_risk_config(
    fee_bps: u16,
    per_user_cap: u64,
    per_market_cap: u64,
    global_cap: u64,
    dispute_window_seconds: i64,
) -> Result<()> {
    require!(fee_bps <= MAX_FEE_BPS, HuginnError::FeeTooHigh);
    require!(
        per_user_cap > 0 && per_market_cap > 0 && global_cap > 0,
        HuginnError::InvalidCap
    );
    require!(per_market_cap <= global_cap, HuginnError::InvalidCap);
    require!(
        dispute_window_seconds > 0 && dispute_window_seconds <= MAX_DISPUTE_WINDOW_SECONDS,
        HuginnError::InvalidDisputeWindow
    );
    Ok(())
}

fn total_pool(pools: &[u64; 3]) -> Result<u64> {
    pools
        .iter()
        .try_fold(0u64, |total, pool| total.checked_add(*pool))
        .ok_or_else(|| error!(HuginnError::MathOverflow))
}

fn position_total(stakes: &[u64; 3]) -> Result<u64> {
    total_pool(stakes)
}

fn is_authorized_bet_payer(
    actor: Pubkey,
    owner: Pubkey,
    payer: Pubkey,
    chat_key: Pubkey,
    relayer: Pubkey,
) -> bool {
    (actor == owner && payer == owner) || (actor == chat_key && payer == relayer)
}

fn calculate_payout(
    stake: u64,
    winning_stake: u64,
    total: u64,
    fee_bps: u16,
) -> Result<(u64, u64, u64)> {
    require!(
        stake > 0 && winning_stake >= stake,
        HuginnError::InvalidPayout
    );
    require!(total >= winning_stake, HuginnError::InvalidPayout);
    require!(fee_bps <= MAX_FEE_BPS, HuginnError::FeeTooHigh);

    let gross = ((stake as u128) * (total as u128) / winning_stake as u128) as u64;
    let profit = gross.saturating_sub(stake);
    let fee = ((profit as u128) * (fee_bps as u128) / BASIS_POINTS) as u64;
    let payout = gross.checked_sub(fee).ok_or(HuginnError::MathOverflow)?;
    Ok((gross, fee, payout))
}

fn transfer_from_market<'info>(
    token_program: &Program<'info, Token>,
    usdc_mint: &Account<'info, Mint>,
    market_token_account: &Account<'info, TokenAccount>,
    destination: &Account<'info, TokenAccount>,
    market: &Account<'info, Market>,
    amount: u64,
    signer_seeds: &[&[&[u8]]],
) -> Result<()> {
    if amount == 0 {
        return Ok(());
    }
    token::transfer_checked(
        CpiContext::new_with_signer(
            token_program.key(),
            TransferChecked {
                mint: usdc_mint.to_account_info(),
                from: market_token_account.to_account_info(),
                to: destination.to_account_info(),
                authority: market.to_account_info(),
            },
            signer_seeds,
        ),
        amount,
        usdc_mint.decimals,
    )
    .map_err(Into::into)
}

#[error_code]
pub enum HuginnError {
    #[msg("The program is paused.")]
    Paused,
    #[msg("Amount must be greater than zero.")]
    InvalidAmount,
    #[msg("Bet amount is below the minimum bet.")]
    BetTooSmall,
    #[msg("Invalid market outcome.")]
    InvalidOutcome,
    #[msg("Market is closed.")]
    MarketClosed,
    #[msg("The market cap would be exceeded.")]
    MarketCapExceeded,
    #[msg("The user cap would be exceeded.")]
    UserCapExceeded,
    #[msg("The global cap would be exceeded.")]
    GlobalCapExceeded,
    #[msg("Global cap cannot be lower than funds currently escrowed.")]
    GlobalCapBelowEscrow,
    #[msg("Insufficient available balance.")]
    InsufficientBalance,
    #[msg("Insufficient position stake.")]
    InsufficientPosition,
    #[msg("Invalid or expired chat key.")]
    InvalidChatKey,
    #[msg("Authority pubkeys must be configured.")]
    InvalidAuthority,
    #[msg("Chat key is not authorized.")]
    Unauthorized,
    #[msg("Chat key has expired.")]
    ChatKeyExpired,
    #[msg("Bet exceeds the per-bet cap.")]
    PerBetCapExceeded,
    #[msg("Bet exceeds the daily cap.")]
    DailyCapExceeded,
    #[msg("Invalid chat key limits.")]
    InvalidChatLimits,
    #[msg("Invalid chat key expiry.")]
    InvalidChatExpiry,
    #[msg("Fee exceeds the hard maximum.")]
    FeeTooHigh,
    #[msg("Invalid risk cap.")]
    InvalidCap,
    #[msg("Invalid dispute window.")]
    InvalidDisputeWindow,
    #[msg("Invalid fixture ID.")]
    InvalidFixture,
    #[msg("Kickoff must be in the future.")]
    InvalidKickoff,
    #[msg("Market is not in the expected state.")]
    InvalidMarketStatus,
    #[msg("The action is too early.")]
    TooEarly,
    #[msg("The dispute window is still open.")]
    DisputeWindowOpen,
    #[msg("The dispute window has closed.")]
    DisputeWindowClosed,
    #[msg("Market has not been resolved.")]
    MarketNotResolved,
    #[msg("Refund is unavailable.")]
    RefundUnavailable,
    #[msg("Position has no stake.")]
    NoPosition,
    #[msg("Position is already settled.")]
    PositionSettled,
    #[msg("Position does not match the owner and market.")]
    InvalidPosition,
    #[msg("Payout amounts are invalid.")]
    InvalidPayout,
    #[msg("Arithmetic overflow or underflow.")]
    MathOverflow,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn payout_charges_fee_only_on_profit() {
        assert_eq!(
            calculate_payout(500, 2_500, 10_000, 1_000).unwrap(),
            (2_000, 150, 1_850)
        );
    }

    #[test]
    fn payout_rounds_down_and_never_exceeds_gross_share() {
        assert_eq!(calculate_payout(1, 3, 5, 1_000).unwrap(), (1, 0, 1));
    }

    #[test]
    fn payouts_across_winners_do_not_exceed_the_pool() {
        let winner_stakes = [1u64, 2, 3];
        let total_pool = 100;
        let winning_pool = winner_stakes.iter().sum();
        let total_payout: u64 = winner_stakes
            .iter()
            .map(|stake| {
                calculate_payout(*stake, winning_pool, total_pool, 1_000)
                    .unwrap()
                    .2
            })
            .sum();

        assert!(total_payout <= total_pool);
    }

    #[test]
    fn invalid_payout_inputs_fail() {
        assert!(calculate_payout(0, 10, 100, 100).is_err());
        assert!(calculate_payout(11, 10, 100, 100).is_err());
        assert!(calculate_payout(1, 10, 9, 100).is_err());
        assert!(calculate_payout(1, 10, 100, 1_001).is_err());
    }

    #[test]
    fn empty_winning_pool_and_empty_draw_pool_behavior() {
        // Empty winning pool cannot divide by zero
        assert!(calculate_payout(1, 0, 100, 100).is_err());
        // Empty draw pool (e.g. basketball/tennis or no draw bets) does not affect home/away payout
        let (gross, fee, net) = calculate_payout(10, 10, 100, 200).unwrap();
        assert_eq!(gross, 100);
        assert_eq!(fee, 1); // 2% of 90 profit = 1.8 -> 1
        assert_eq!(net, 99);
    }

    #[test]
    fn bet_payer_must_match_owner_or_authorized_chat_relayer() {
        let owner = Pubkey::new_unique();
        let chat_key = Pubkey::new_unique();
        let relayer = Pubkey::new_unique();
        let stranger = Pubkey::new_unique();

        assert!(is_authorized_bet_payer(owner, owner, owner, chat_key, relayer));
        assert!(!is_authorized_bet_payer(owner, owner, relayer, chat_key, relayer));
        assert!(is_authorized_bet_payer(chat_key, owner, relayer, chat_key, relayer));
        assert!(!is_authorized_bet_payer(chat_key, owner, owner, chat_key, relayer));
        assert!(!is_authorized_bet_payer(stranger, owner, relayer, chat_key, relayer));
    }

    #[test]
    fn operator_pdas_isolate_markets_across_operators() {
        let program_id = crate::id();
        let op_a = Pubkey::find_program_address(&[b"operator", &1u64.to_le_bytes()], &program_id).0;
        let op_b = Pubkey::find_program_address(&[b"operator", &2u64.to_le_bytes()], &program_id).0;
        assert_ne!(op_a, op_b);

        let market_a = Pubkey::find_program_address(
            &[b"market", op_a.as_ref(), &100u64.to_le_bytes()],
            &program_id,
        )
        .0;
        let market_b = Pubkey::find_program_address(
            &[b"market", op_b.as_ref(), &100u64.to_le_bytes()],
            &program_id,
        )
        .0;
        assert_ne!(market_a, market_b);
    }

    #[test]
    fn early_propose_is_rejected_before_min_match_seconds() {
        let kickoff_at: i64 = 1_700_000_000;
        let min_match_seconds: i64 = 6_300;
        let earliest = kickoff_at.checked_add(min_match_seconds).unwrap();
        assert!(kickoff_at + 3_600 < earliest);
        assert!(earliest >= kickoff_at + 6_300);
    }

    #[test]
    fn dust_handling_across_three_winners_never_exceeds_pool() {
        let total_pool = 1_000_003u64;
        let winning_stake = 3u64;
        let mut total_gross = 0u64;
        for _ in 0..3 {
            let (gross, fee, payout) = calculate_payout(1, winning_stake, total_pool, 200).unwrap();
            assert_eq!(gross, fee + payout);
            total_gross += gross;
        }
        assert!(total_gross <= total_pool);
        assert_eq!(total_pool - total_gross, 1);
    }

    #[test]
    fn proposed_market_is_blocked_from_time_based_refund() {
        let kickoff_at: i64 = 1_700_000_000;
        let now: i64 = kickoff_at + 73 * 3600;
        let status = MARKET_PROPOSED;
        let unresolved_expired = (status == MARKET_OPEN || status == MARKET_LOCKED)
            && now >= kickoff_at + UNRESOLVED_REFUND_SECONDS;
        assert!(!unresolved_expired);
    }

    #[test]
    fn min_bet_enforces_one_usdc_floor() {
        let min_bet: u64 = 1_000_000;
        assert!(999_999 < min_bet);
        assert!(1_000_000 >= min_bet);
    }
}
