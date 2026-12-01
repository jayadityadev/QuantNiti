import React, { useState } from "react";
import { PlusCircle, Target, Wallet, Shield } from "lucide-react";
import { ModalSheet } from "../ui/ModalSheet";
import { PrimaryButton } from "../ui/PrimaryButton";
import { GhostButton } from "../ui/GhostButton";
import { SegmentedControl } from "../ui/SegmentedControl";
import { RiskPersona } from "../../store/useAppStore";

interface CreatePortfolioModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (data: {
    name: string;
    capital: number;
    riskPersona: RiskPersona;
  }) => Promise<void> | void;
  onOpenGrowWizard?: () => void;
}

const PERSONA_OPTIONS: { label: string; value: RiskPersona }[] = [
  { label: "Conservative", value: "Conservative" },
  { label: "Balanced", value: "Balanced" },
  { label: "Aggressive", value: "Aggressive" },
  { label: "ESG", value: "ESG-Conscious" },
];

export const CreatePortfolioModal: React.FC<CreatePortfolioModalProps> = ({
  isOpen,
  onClose,
  onCreate,
  onOpenGrowWizard,
}) => {
  const [name, setName] = useState("Retirement 2040");
  const [capital, setCapital] = useState(100000);
  const [persona, setPersona] = useState<RiskPersona>("Balanced");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setIsSubmitting(true);
    setError(null);
    try {
      await onCreate({
        name: name.trim(),
        capital: Number(capital),
        riskPersona: persona,
      });
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to create portfolio";
      setError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ModalSheet isOpen={isOpen} onClose={onClose} title="Create New Goal Portfolio">
      <form onSubmit={handleSubmit} className="space-y-4 pt-2">
        {error && (
          <div role="alert" className="p-3 rounded-input bg-loss-dim text-loss text-xs font-medium">
            {error}
          </div>
        )}

        {/* Portfolio Name */}
        <div className="space-y-1.5">
          <label
            htmlFor="portfolio-name-input"
            className="text-xs font-semibold text-ink flex items-center gap-1.5"
          >
            <Target className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
            Portfolio / Goal Name
          </label>
          <input
            id="portfolio-name-input"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Dream House, Retirement 2040"
            required
            disabled={isSubmitting}
            className="w-full px-3.5 py-2.5 rounded-input bg-paper-2 border border-rule text-ink placeholder:text-ink-muted text-sm focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          />
        </div>

        {/* Initial Capital */}
        <div className="space-y-1.5">
          <label
            htmlFor="initial-capital-input"
            className="text-xs font-semibold text-ink flex items-center gap-1.5"
          >
            <Wallet className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
            Initial Virtual Capital (₹)
          </label>
          <input
            id="initial-capital-input"
            type="number"
            value={capital}
            onChange={(e) => setCapital(Math.max(1000, Number(e.target.value)))}
            step={5000}
            min={1000}
            disabled={isSubmitting}
            className="w-full px-3.5 py-2.5 rounded-input bg-paper-2 border border-rule text-ink font-mono num text-sm focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          />
        </div>

        {/* Risk Persona */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-ink flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
            Risk Persona
          </label>
          <SegmentedControl
            options={PERSONA_OPTIONS}
            value={persona}
            onChange={(val) => setPersona(val as RiskPersona)}
          />
        </div>

        {/* Buttons */}
        <div className="space-y-2 pt-3">
          <PrimaryButton
            type="submit"
            onClick={handleSubmit}
            fullWidth
            disabled={isSubmitting || !name.trim()}
            icon={<PlusCircle className="w-4 h-4" aria-hidden="true" />}
          >
            {isSubmitting ? "Creating…" : "Create Virtual Portfolio"}
          </PrimaryButton>

          {onOpenGrowWizard && (
            <GhostButton
              type="button"
              fullWidth
              disabled={isSubmitting}
              onClick={() => {
                onClose();
                onOpenGrowWizard();
              }}
            >
              Build guided basket via Grow Wizard
            </GhostButton>
          )}
        </div>
      </form>
    </ModalSheet>
  );
};
