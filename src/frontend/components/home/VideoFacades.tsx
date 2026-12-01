import React, { useState } from "react";
import { Video, Clock, CheckCircle2, ExternalLink, Sparkles } from "lucide-react";
import { GlassCard, PrimaryButton } from "../ui";

export interface VideoFacadeItem {
  id: string;
  title: string;
  duration: string;
  category: string;
  watchUrl: string;
  summary: string;
  keyTakeaways: string[];
}

export const VIDEO_EXPLAINERS: VideoFacadeItem[] = [
  {
    id: "vid_1",
    title: "Machine Learning & Regime Alpha in Asset Management",
    duration: "14:20",
    category: "Regime ML",
    watchUrl: "https://www.youtube.com/results?search_query=machine+learning+market+regime+detection+gaussian+mixture+models",
    summary:
      "Discover how unsupervised Gaussian Mixture Models (GMM) cluster historical returns and volatility into Bull, Sideways, and Bear regimes to dynamically cushion portfolio downside without guessing market tops and bottoms.",
    keyTakeaways: [
      "Unsupervised GMM clusters historical volatility & returns into 3 discrete macro regimes.",
      "Automatically increases defensive cash reserves from 5% up to 40% in high-volatility turbulence.",
      "Protects compounded capital from deep drawdowns while capturing upside during expansions.",
    ],
  },
  {
    id: "vid_2",
    title: "Monte Carlo Risk Simulators Demystified",
    duration: "11:45",
    category: "Risk Math",
    watchUrl: "https://www.youtube.com/results?search_query=monte+carlo+simulation+portfolio+risk+geometric+brownian+motion",
    summary:
      "Explore how 1,000 Geometric Brownian Motion (GBM) stochastic paths project probable portfolio outcomes so you know your worst-case drawdown and probability of ruin before committing capital.",
    keyTakeaways: [
      "Generates 1,000 stochastic price trajectories using Geometric Brownian Motion (GBM).",
      "Calculates the 10th (pessimistic), 50th (median), and 90th (optimistic) percentile outcomes.",
      "Stress-tests tail-risk scenarios against severe historical market crashes.",
    ],
  },
  {
    id: "vid_3",
    title: "Hierarchical Risk Parity (HRP) by Marcos López de Prado",
    duration: "18:30",
    category: "Quant Portfolio",
    watchUrl: "https://www.youtube.com/results?search_query=hierarchical+risk+parity+marcos+lopez+de+prado+portfolio",
    summary:
      "Learn why traditional Markowitz mean-variance optimization fails in real markets and how tree clustering on correlation distance matrices builds robust risk-balanced portfolios without matrix inversion.",
    keyTakeaways: [
      "Uses quasi-diagonalization and tree clustering on asset correlation matrices.",
      "Eliminates matrix inversion instability and singular covariance errors completely.",
      "Distributes risk equally across uncorrelated sector clusters.",
    ],
  },
  {
    id: "vid_4",
    title: "Systematic Trading & Virtual Paper Simulation",
    duration: "8:50",
    category: "Simulation",
    watchUrl: "https://www.youtube.com/results?search_query=systematic+investing+rules+zerodha+varsity",
    summary:
      "Master systematic investing principles safely through zero-risk algorithmic paper simulation with a virtual ₹1,00,000 wallet before deploying real capital on Indian brokerages.",
    keyTakeaways: [
      "Simulate integer share orders formatted for 1-click execution on Zerodha and Groww.",
      "Track live strategy Sharpe ratios, volatility, and max drawdown in real time.",
      "Eliminates emotional panic and reinforces rules-based investment discipline.",
    ],
  },
];

export interface VideoFacadesProps {
  className?: string;
}

export const VideoFacades: React.FC<VideoFacadesProps> = ({ className = "" }) => {
  const [selectedVideo, setSelectedVideo] = useState<VideoFacadeItem>(VIDEO_EXPLAINERS[0]);

  const handleOpenLink = (url: string) => {
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <GlassCard className={`p-5 flex flex-col gap-4 ${className}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-input bg-accent-dim flex items-center justify-center text-accent shrink-0">
            <Video className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="font-display font-semibold text-sm tracking-tight text-ink">
              Video Explainers & Masterclasses
            </h3>
            <p className="text-xs text-ink-muted">
              Verified educational resources & primary source lectures
            </p>
          </div>
        </div>
        <span className="px-2.5 py-0.5 rounded-full bg-accent-dim text-xs font-medium text-accent shrink-0 whitespace-nowrap">
          <span className="font-mono font-tabular num">{VIDEO_EXPLAINERS.length}</span> Masterclasses
        </span>
      </div>

      {/* Video Selection Pills */}
      <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar -mx-1 px-1">
        {VIDEO_EXPLAINERS.map((v) => {
          const isSelected = v.id === selectedVideo.id;
          return (
            <button
              key={v.id}
              type="button"
              data-testid="video-facade-card"
              onClick={() => setSelectedVideo(v)}
              className={`px-3 py-1.5 min-h-[34px] rounded-full text-xs font-medium shrink-0 whitespace-nowrap cursor-pointer active:scale-[0.985] disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent transition-colors transition-transform duration-150 motion-reduce:transition-none ${
                isSelected
                  ? "bg-ink text-paper dark:bg-accent dark:text-accent-ink shadow-card"
                  : "bg-paper-2 text-ink-2 hover:bg-paper-3 hover:text-ink"
              }`}
            >
              {v.category}
            </button>
          );
        })}
      </div>

      {/* Active Video Resource Well */}
      <div className="p-4 rounded-card bg-paper-2 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium px-2 py-0.5 rounded-input bg-accent-dim text-accent">
                {selectedVideo.category}
              </span>
              <span className="text-xs text-ink-muted inline-flex items-center gap-1">
                <Clock className="w-3 h-3 shrink-0" />
                <span className="font-mono font-tabular num">{selectedVideo.duration}</span>
              </span>
            </div>
            <h4 className="font-display font-semibold text-base text-ink leading-snug">
              {selectedVideo.title}
            </h4>
          </div>
        </div>

        <p className="text-xs text-ink-2 leading-relaxed">
          {selectedVideo.summary}
        </p>

        {/* Key Takeaways */}
        <div className="space-y-2 pt-2.5 border-t border-rule">
          <span className="text-xs font-medium text-ink-muted inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-accent" />
            Key technical takeaways
          </span>
          <div className="space-y-1.5">
            {selectedVideo.keyTakeaways.map((takeaway, i) => (
              <div key={i} className="flex items-start gap-2 text-xs text-ink">
                <CheckCircle2 className="w-3.5 h-3.5 text-profit shrink-0 mt-0.5" />
                <span className="leading-snug">{takeaway}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Direct Link Action */}
        <div className="pt-1">
          <PrimaryButton
            fullWidth
            onClick={() => handleOpenLink(selectedVideo.watchUrl)}
            icon={<ExternalLink className="w-4 h-4" />}
          >
            Watch Video on YouTube
          </PrimaryButton>
        </div>
      </div>
    </GlassCard>
  );
};
