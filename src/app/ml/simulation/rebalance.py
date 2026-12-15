"""Regime-Shift Rebalance Diff Engine and Broker Order Sheet Generator."""

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from app.core.friction import OrderFrictionItem, calculate_indian_statutory_friction
from app.schemas.regime import MarketRegimeType
from app.schemas.portfolio import (
    BrokerOrderItem,
    BrokerOrderSheet,
    PortfolioHolding,
    PortfolioState,
    RebalanceAlert,
    RebalanceItemDiff,
)
from app.ml.portfolio.allocation import DiscreteAllocationEngine


def _aggregate_holdings_by_symbol(holdings: List[PortfolioHolding]) -> Dict[str, PortfolioHolding]:
    """Aggregate multiple holding rows for the same symbol so cost basis and shares are never dropped."""
    agg: Dict[str, PortfolioHolding] = {}
    for h in holdings:
        if h.symbol not in agg:
            agg[h.symbol] = h.model_copy()
            continue
        prev = agg[h.symbol]
        total_shares = prev.shares + h.shares
        total_invested = round((round(prev.invested_amount * 100) + round(h.invested_amount * 100)) / 100.0, 2)
        total_val = round(prev.current_value + h.current_value, 2)
        agg[h.symbol] = prev.model_copy(
            update={
                "shares": total_shares,
                "invested_amount": total_invested,
                "current_value": total_val,
                "buy_price": round(total_invested / total_shares, 2) if total_shares > 0 else prev.buy_price,
                "weight": round(prev.weight + h.weight, 4),
            }
        )
    return agg


def compute_rebalance_diff(
    portfolio: PortfolioState,
    target_allocations: List[Dict[str, Any]],
    current_regime: MarketRegimeType,
    latest_prices: Optional[Dict[str, float]] = None,
) -> RebalanceAlert:
    """Compute before/after allocation diff when market regime shifts using discrete integer shares."""
    is_shift = current_regime != portfolio.current_regime

    if not target_allocations and portfolio.holdings:
        hold_items = [
            RebalanceItemDiff(
                symbol=h.symbol,
                name=h.name,
                sector=h.sector,
                current_weight=round(h.weight, 4),
                target_weight=round(h.weight, 4),
                weight_diff=0.0,
                current_shares=h.shares,
                target_shares=h.shares,
                shares_diff=0,
                action="HOLD",
                current_price=round(h.current_price, 2),
                estimated_amount=0.0,
                rationale="No valid target allocations available; holdings preserved.",
            )
            for h in portfolio.holdings
        ]
        return RebalanceAlert(
            portfolio_id=portfolio.portfolio_id,
            is_rebalance_recommended=False,
            previous_regime=portfolio.current_regime,
            new_regime=current_regime,
            trigger_reason="No valid target allocations available; holdings preserved.",
            summary="Existing holdings preserved because target allocations were unavailable.",
            items=hold_items,
            estimated_friction_inr=0.0,
            friction_bps=0.0,
        )

    current_holdings_map = _aggregate_holdings_by_symbol(portfolio.holdings)
    target_map = {a["symbol"]: a for a in target_allocations}

    all_symbols = sorted(set(list(current_holdings_map.keys()) + list(target_map.keys())))
    total_val = portfolio.current_value
    prices = latest_prices or {}

    resolved_prices: Dict[str, float] = {}
    for sym in all_symbols:
        curr_h = current_holdings_map.get(sym)
        target_a = target_map.get(sym)
        raw_p = prices.get(sym)
        if raw_p is None and curr_h is not None:
            raw_p = curr_h.current_price
        if raw_p is None and target_a is not None:
            raw_p = target_a.get("price") or target_a.get("current_price")
        resolved_prices[sym] = round(float(raw_p if raw_p is not None else 100.0), 2)

    # Calculate discrete target shares if not explicitly supplied
    has_all_explicit_shares = bool(target_allocations) and all(
        a.get("shares") is not None or a.get("target_shares") is not None
        for a in target_allocations
    )
    if not has_all_explicit_shares and target_allocations:
        t_weights = {a["symbol"]: float(a.get("weight", 0.0)) for a in target_allocations if float(a.get("weight", 0.0)) > 0}
        t_prices = {sym: resolved_prices[sym] for sym in t_weights}
        alloc_cap = total_val * 0.995 if portfolio.holdings else total_val
        discrete_target = DiscreteAllocationEngine().allocate(weights=t_weights, prices=t_prices, capital=alloc_cap)
        discrete_target_map = discrete_target.shares
    else:
        discrete_target_map = {}

    diff_items: List[RebalanceItemDiff] = []

    for sym in all_symbols:
        curr_h = current_holdings_map.get(sym)
        target_a = target_map.get(sym)

        curr_w = curr_h.weight if curr_h else 0.0
        target_w = float(target_a["weight"]) if target_a else 0.0
        w_diff = round(target_w - curr_w, 4)

        name = (target_a.get("name") if target_a else None) or (curr_h.name if curr_h else sym)
        sector = (target_a.get("sector") if target_a else None) or (curr_h.sector if curr_h else "Unknown")
        curr_price = resolved_prices[sym]

        curr_shares = curr_h.shares if curr_h else 0
        if target_a and (target_a.get("target_shares") is not None or target_a.get("shares") is not None):
            raw_shares = target_a.get("target_shares")
            if raw_shares is None:
                raw_shares = target_a.get("shares", 0)
            target_shares = int(raw_shares or 0)
        elif target_a:
            target_shares = discrete_target_map.get(sym, 0)
        else:
            target_shares = 0

        if target_w == 0.0 and target_shares > 0 and total_val > 0:
            target_w = (target_shares * curr_price) / total_val
            w_diff = round(target_w - curr_w, 4)

        shares_diff = target_shares - curr_shares

        if shares_diff > 0:
            action = "BUY"
            est_amt = round(shares_diff * curr_price, 2)
            if current_regime == MarketRegimeType.LOW_VOLATILITY_BULL:
                rationale = f"Increase high-alpha momentum exposure in {sector} for Bull market expansion."
            elif current_regime == MarketRegimeType.HIGH_VOLATILITY_BEAR:
                rationale = f"Add defensive low-beta holding in {sector} to protect capital in Bear regime."
            else:
                rationale = f"Accumulate quality value stock in {sector} for Sideways consolidation."
        elif shares_diff < 0:
            action = "SELL"
            est_amt = round(abs(shares_diff) * curr_price, 2)
            if current_regime == MarketRegimeType.HIGH_VOLATILITY_BEAR:
                rationale = f"Trim high-beta volatility in {sector} to reduce downside drawdown."
            else:
                rationale = f"Reallocate capital from {sector} to higher conviction regime-aligned assets."
        else:
            action = "HOLD"
            est_amt = 0.0
            rationale = "Maintain existing weight aligned with target risk profile."

        diff_items.append(
            RebalanceItemDiff(
                symbol=sym,
                name=name,
                sector=sector,
                current_weight=round(curr_w, 4),
                target_weight=round(target_w, 4),
                weight_diff=w_diff,
                current_shares=curr_shares,
                target_shares=target_shares,
                shares_diff=shares_diff,
                action=action,
                current_price=round(curr_price, 2),
                estimated_amount=est_amt,
                rationale=rationale,
            )
        )

    # Sort diffs: SELL first, then BUY, then HOLD
    action_priority = {"SELL": 0, "BUY": 1, "HOLD": 2}
    diff_items.sort(key=lambda x: (action_priority[x.action], -abs(x.weight_diff)))

    if is_shift:
        trigger_reason = f"Macro regime shifted from '{portfolio.current_regime.value}' to '{current_regime.value}'."
        summary = (
            f"Market transition detected. Rebalancing shifts portfolio allocations to optimize for "
            f"the new '{current_regime.value}' environment."
        )
    else:
        trigger_reason = "Periodic portfolio risk re-alignment."
        summary = "Portfolio weights aligned with target risk persona."

    friction_orders = [
        OrderFrictionItem(
            symbol=item.symbol,
            action="BUY" if item.action == "BUY" else "SELL",
            shares=abs(item.shares_diff),
            price=item.current_price,
        )
        for item in diff_items
        if item.action in ("BUY", "SELL") and abs(item.shares_diff) > 0
    ]
    friction_breakdown = calculate_indian_statutory_friction(friction_orders)

    # Ensure BUY orders + statutory friction never exceed available cash + SELL proceeds
    while True:
        sell_proceeds = sum(
            abs(item.shares_diff) * item.current_price
            for item in diff_items
            if item.action == "SELL" and item.shares_diff < 0
        )
        buy_cost = sum(
            item.shares_diff * item.current_price
            for item in diff_items
            if item.action == "BUY" and item.shares_diff > 0
        )
        if round(portfolio.cash + sell_proceeds - buy_cost - friction_breakdown.total_friction, 2) >= 0.0:
            break
        buy_candidates = [
            item for item in diff_items
            if item.action == "BUY" and item.shares_diff > 0 and item.target_shares > 0
        ]
        if not buy_candidates:
            break
        largest_buy = max(buy_candidates, key=lambda x: x.shares_diff * x.current_price)
        largest_buy.target_shares -= 1
        largest_buy.shares_diff -= 1
        if largest_buy.shares_diff == 0:
            largest_buy.action = "HOLD"
            largest_buy.estimated_amount = 0.0
        else:
            largest_buy.estimated_amount = round(largest_buy.shares_diff * largest_buy.current_price, 2)
        if total_val > 0:
            largest_buy.target_weight = round((largest_buy.target_shares * largest_buy.current_price) / total_val, 4)
            largest_buy.weight_diff = round(largest_buy.target_weight - largest_buy.current_weight, 4)
        friction_orders = [
            OrderFrictionItem(
                symbol=item.symbol,
                action="BUY" if item.action == "BUY" else "SELL",
                shares=abs(item.shares_diff),
                price=item.current_price,
            )
            for item in diff_items
            if item.action in ("BUY", "SELL") and abs(item.shares_diff) > 0
        ]
        friction_breakdown = calculate_indian_statutory_friction(friction_orders)

    return RebalanceAlert(
        portfolio_id=portfolio.portfolio_id,
        is_rebalance_recommended=is_shift or any(abs(item.shares_diff) > 0 for item in diff_items),
        previous_regime=portfolio.current_regime,
        new_regime=current_regime,
        trigger_reason=trigger_reason,
        summary=summary,
        items=diff_items,
        estimated_friction_inr=friction_breakdown.total_friction,
        friction_bps=round(friction_breakdown.friction_bps, 2),
    )


def execute_rebalance(
    portfolio: PortfolioState,
    rebalance_alert: RebalanceAlert,
    as_of_date: Optional[str] = None,
) -> PortfolioState:
    """Apply rebalance diff, preserve cost basis, and compute cash/P&L from actual trade flows."""
    date_str = as_of_date or datetime.now(timezone.utc).strftime("%Y-%m-%d")

    existing_map = _aggregate_holdings_by_symbol(portfolio.holdings)
    new_holdings: List[PortfolioHolding] = []
    total_invested = 0.0
    total_market_value = 0.0

    for item in rebalance_alert.items:
        if item.target_shares <= 0:
            continue

        prev = existing_map.get(item.symbol)
        if prev is not None and item.shares_diff == 0:
            invested_paise = round(prev.invested_amount * 100)
            invested = invested_paise / 100.0
            buy_price = round(prev.buy_price, 2)
        elif prev is not None and item.shares_diff < 0:
            if prev.shares > 0:
                prev_paise = round(prev.invested_amount * 100)
                invested_paise = (prev_paise * item.target_shares + prev.shares // 2) // prev.shares
            else:
                invested_paise = 0
            invested = invested_paise / 100.0
            buy_price = round(invested / item.target_shares, 2) if item.target_shares > 0 else round(prev.buy_price, 2)
        elif prev is not None and item.shares_diff > 0:
            invested_paise = round(prev.invested_amount * 100) + item.shares_diff * round(item.current_price * 100)
            invested = invested_paise / 100.0
            buy_price = round(invested / item.target_shares, 2)
        else:
            buy_price = round(item.current_price, 2)
            invested = (item.target_shares * round(buy_price * 100)) / 100.0
        curr_val = round(item.target_shares * item.current_price, 2)
        unrealized_pnl = round(curr_val - invested, 2)
        unrealized_pnl_pct = round((curr_val / invested - 1.0) * 100.0, 2) if invested > 0 else 0.0

        total_invested += invested
        total_market_value += curr_val
        new_holdings.append(
            PortfolioHolding(
                symbol=item.symbol,
                name=item.name,
                sector=item.sector,
                shares=item.target_shares,
                buy_price=buy_price,
                current_price=round(item.current_price, 2),
                prev_close_price=prev.prev_close_price if prev is not None else None,
                invested_amount=invested,
                current_value=curr_val,
                unrealized_pnl=unrealized_pnl,
                unrealized_pnl_pct=unrealized_pnl_pct,
                weight=item.target_weight,
            )
        )

    sell_paise = sum(
        abs(i.shares_diff) * round(i.current_price * 100)
        for i in rebalance_alert.items
        if i.action == "SELL" and i.shares_diff < 0
    )
    buy_paise = sum(
        i.shares_diff * round(i.current_price * 100)
        for i in rebalance_alert.items
        if i.action == "BUY" and i.shares_diff > 0
    )
    friction_cost = round(float(getattr(rebalance_alert, "estimated_friction_inr", 0.0) or 0.0), 2)
    cash_paise = round(portfolio.cash * 100) + sell_paise - buy_paise - round(friction_cost * 100)
    if cash_paise < 0:
        raise ValueError(f"Insufficient cash after rebalance trades and friction: ₹{cash_paise / 100.0:,.2f}")
    cash = cash_paise / 100.0

    current_val = round(cash + total_market_value, 2)
    total_pnl = round(current_val - portfolio.initial_capital, 2)
    total_pnl_pct = (
        round((current_val / portfolio.initial_capital - 1.0) * 100.0, 2)
        if portfolio.initial_capital > 0
        else 0.0
    )

    for h in new_holdings:
        h.weight = round(h.current_value / current_val, 4) if current_val > 0 else 0.0

    next_state = PortfolioState(
        portfolio_id=portfolio.portfolio_id,
        name=portfolio.name,
        initial_capital=portfolio.initial_capital,
        cash=cash,
        invested_capital=round(total_invested, 2),
        current_value=current_val,
        total_pnl=total_pnl,
        total_pnl_pct=total_pnl_pct,
        holdings=new_holdings,
        benchmark_comparison=portfolio.benchmark_comparison,
        initial_regime=portfolio.initial_regime,
        current_regime=rebalance_alert.new_regime,
        risk_persona=portfolio.risk_persona,
        horizon=portfolio.horizon,
        created_at=portfolio.created_at,
        as_of_date=date_str,
    )
    next_state._persisted_updated_at = portfolio._persisted_updated_at
    return next_state


def generate_broker_order_sheet(
    portfolio: PortfolioState,
    rebalance_alert: Optional[RebalanceAlert] = None,
) -> BrokerOrderSheet:
    """Generate 1-Click Broker Order Sheet formatted for Zerodha CSV and Groww."""
    now_str = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
    orders: List[BrokerOrderItem] = []
    
    if rebalance_alert:
        for item in rebalance_alert.items:
            if item.action in ("BUY", "SELL") and abs(item.shares_diff) > 0:
                orders.append(
                    BrokerOrderItem(
                        symbol=item.symbol,
                        exchange="NSE",
                        action=item.action,
                        quantity=abs(item.shares_diff),
                        price=item.current_price,
                        order_type="MARKET",
                        product_type="CNC",
                        estimated_total=round(abs(item.shares_diff) * item.current_price, 2),
                    )
                )
    else:
        # Initial portfolio allocation orders
        for h in portfolio.holdings:
            if h.shares > 0:
                orders.append(
                    BrokerOrderItem(
                        symbol=h.symbol,
                        exchange="NSE",
                        action="BUY",
                        quantity=h.shares,
                        price=h.current_price,
                        order_type="MARKET",
                        product_type="CNC",
                        estimated_total=round(h.shares * h.current_price, 2),
                    )
                )

    total_amt = round(sum(o.estimated_total for o in orders), 2)

    # 1. Zerodha Basket CSV text format:
    # Instrument,Exchange,Action,Order Type,Quantity,Price,Product Type
    csv_lines = ["Instrument,Exchange,Action,Order Type,Quantity,Price,Product Type"]
    for o in orders:
        csv_lines.append(f"{o.symbol},{o.exchange},{o.action},{o.order_type},{o.quantity},{o.price:.2f},{o.product_type}")
    zerodha_csv = "\n".join(csv_lines)

    # 2. Groww Clean Clipboard text format:
    cash_buffer = getattr(portfolio, "cash", 0.0)
    groww_lines = [
        f"QuantNiti Order Sheet - {portfolio.name}",
        f"Total Orders: {len(orders)} | Total Invested: ₹{total_amt:,.2f} | Cash Buffer: ₹{cash_buffer:,.2f}",
        "----------------------------------------",
    ]
    for o in orders:
        groww_lines.append(f"• {o.action} {o.quantity} shares of {o.symbol} @ ₹{o.price:,.2f} (₹{o.estimated_total:,.2f})")
    groww_lines.append("----------------------------------------")
    groww_lines.append(f"Generated at: {now_str}")
    groww_text = "\n".join(groww_lines)

    return BrokerOrderSheet(
        portfolio_id=portfolio.portfolio_id,
        total_orders=len(orders),
        total_estimated_amount=total_amt,
        orders=orders,
        zerodha_csv_text=zerodha_csv,
        groww_clipboard_text=groww_text,
        generated_at=now_str,
        total_invested=total_amt,
        unallocated_cash=cash_buffer,
    )
