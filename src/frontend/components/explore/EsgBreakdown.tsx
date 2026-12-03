import React from "react";
import { Leaf } from "lucide-react";
import type { StockIntelligenceProfile } from "../../api/types";
import { NOT_AVAILABLE } from "../../utils/formatters";

export const EsgBreakdown: React.FC<{ esg: StockIntelligenceProfile["esg"] }> = ({ esg }) => {
  return (
    <div>
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-2">
          <Leaf className="w-4 h-4 text-profit" />
          <h4 className="font-display text-sm font-semibold text-ink">
            ESG sustainability
          </h4>
        </div>
      </div>

      {esg ? (
        <>
        <div className="p-4 rounded-card bg-paper-2 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-ink">
              Composite ESG Score
            </span>
            <span className="text-base font-bold text-profit font-mono num">
              {esg.esg_composite.toFixed(0)}/100
            </span>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-rule">
            <div>
              <div className="flex justify-between text-xs text-ink-muted mb-1">
                <span>Environmental (E)</span>
                <span className="font-semibold text-ink font-mono num">
                  {esg.esg_environment.toFixed(0)}/100
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-paper-3 overflow-hidden">
                <div
                  className="h-full rounded-full bg-profit"
                  style={{
                    width: `${Math.min(100, Math.max(0, esg.esg_environment))}%`,
                  }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs text-ink-muted mb-1">
                <span>Social (S)</span>
                <span className="font-semibold text-ink font-mono num">
                  {esg.esg_social.toFixed(0)}/100
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-paper-3 overflow-hidden">
                <div
                  className="h-full rounded-full bg-accent"
                  style={{
                    width: `${Math.min(100, Math.max(0, esg.esg_social))}%`,
                  }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs text-ink-muted mb-1">
                <span>Governance (G)</span>
                <span className="font-semibold text-ink font-mono num">
                  {esg.esg_governance.toFixed(0)}/100
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-paper-3 overflow-hidden">
                <div
                  className="h-full rounded-full bg-accent-secondary"
                  style={{
                    width: `${Math.min(100, Math.max(0, esg.esg_governance))}%`,
                  }}
                />
              </div>
            </div>
          </div>

        </div>
        </>
      ) : (
        <div className="p-4 rounded-card bg-paper-2 text-xs text-ink-muted">
          ESG scores: {NOT_AVAILABLE}
        </div>
      )}
    </div>
  );
};
