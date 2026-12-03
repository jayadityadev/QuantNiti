import React from "react";
import type { BacktestResponse } from "../../api/types";
import { formatPercent } from "../../utils/formatters";

export const RegimeAttributionTable: React.FC<{ rows: BacktestResponse["regime_breakdown"] }> = ({ rows }) => {
  return (
    <div className="overflow-x-auto rounded-input bg-paper-2">
      <table className="w-full text-left text-xs border-collapse">
        <thead className="bg-paper-3 border-b border-rule text-xs font-medium text-ink-muted">
          <tr>
            <th scope="col" className="p-2.5">Regime</th>
            <th scope="col" className="p-2.5">Days</th>
            <th scope="col" className="p-2.5">Strategy Return</th>
            <th scope="col" className="p-2.5">Sharpe</th>
            <th scope="col" className="p-2.5">Max DD</th>
            <th scope="col" className="p-2.5">Win Rate</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-rule font-medium">
          {rows.map((row, i) => (
            <tr key={i} className="hover:bg-paper-3/60 transition-colors">
              <td className="p-2.5 font-semibold text-ink">{row.regime}</td>
              <td className="p-2.5 font-mono num text-ink-muted">{row.days_count}</td>
              <td className={`p-2.5 font-semibold font-mono num ${row.strategy_return_pct >= 0 ? "text-profit" : "text-loss"}`}>
                {row.strategy_return_pct >= 0 ? "+" : ""}{formatPercent(row.strategy_return_pct, 1)}
              </td>
              <td className="p-2.5 font-mono num text-accent">{row.sharpe_ratio.toFixed(2)}</td>
              <td className="p-2.5 font-mono num text-loss">{formatPercent(row.max_drawdown_pct, 1)}</td>
              <td className="p-2.5 font-mono num text-ink">{formatPercent(row.win_rate_pct, 0)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
