import React, { useEffect, useState } from "react";
import { BookOpen, CheckCircle, Clock, ChevronRight, Lightbulb, Video, Tag } from "lucide-react";
import { GlassCard, ChipButton, ModalSheet, PrimaryButton } from "../ui";
import { useAppStore } from "../../store/useAppStore";
import { useAbortableRequest } from "../../hooks/useAbortableRequest";
import { apiUrl } from "../../config";

export interface LiteracyVideoMetadata {
  video_id?: string;
  video_title: string;
  video_duration: string;
  thumbnail_url?: string | null;
  embed_url?: string | null;
}

export interface LiteracyCardItem {
  key: string;
  title: string;
  summary?: string;
  explanation?: string;
  detail?: string;
  analogy?: string;
  category: string;
  read_time_min?: number;
  related_keys?: string[];
  video?: LiteracyVideoMetadata | null;
}

interface LiteracyListApiResponse {
  total?: number;
  categories?: string[];
  cards?: LiteracyCardItem[];
}

export interface LearningHubProps {
  className?: string;
}

const DEFAULT_LITERACY_CARDS: LiteracyCardItem[] = [
  {
    key: "regime-investing",
    title: "Market Regimes 101",
    summary: "How market environments dictate whether momentum or mean-reversion wins.",
    detail:
      "Market regimes identify shifts in macro volatility, liquidity, and trend persistence. By sizing exposure according to the regime (Bull, Sideways, Bear), you prevent deep drawdowns and capture alpha during expansions.",
    analogy:
      "Like changing tires on a racecar: soft slicks for dry sunny asphalt, and heavy treads when the monsoon rain drenches the track.",
    category: "strategy",
    read_time_min: 3,
  },
  {
    key: "sharpe-ratio",
    title: "Understanding Sharpe",
    summary: "Learn how excess return per unit of volatility reveals true strategy quality.",
    detail:
      "The Sharpe Ratio measures the performance of an investment compared to a risk-free asset, after adjusting for its risk. A Sharpe ratio greater than 1.0 is considered good, while over 2.0 indicates strong risk-adjusted consistency.",
    analogy:
      "Like checking fuel efficiency (km/liter) instead of just top speed. A car that travels fast but breaks down every 10 km isn’t a winning vehicle.",
    category: "metrics",
    read_time_min: 2,
  },
  {
    key: "esg-scoring",
    title: "ESG Conscience Scoring",
    summary: "Investing aligned with sustainability, corporate governance, and ethics.",
    detail:
      "Environmental, Social, and Governance (ESG) criteria allow investors to screen for sustainable companies that exhibit resilient long-term governance and minimal regulatory risk.",
    analogy:
      "Like buying groceries from organic farmers with clean water supplies rather than chemical plants with environmental fines.",
    category: "risk",
    read_time_min: 4,
  },
  {
    key: "drawdown-control",
    title: "Managing Max Drawdown",
    summary: "Why avoiding a -50% loss is far more important than chasing a +50% gain.",
    detail:
      "If an asset drops 50%, you need a 100% gain just to break even. QuantNiti uses dynamic cash buffers and stop-allocation constraints to protect capital first.",
    analogy:
      "If you lose half your climbing gear halfway up the mountain, reaching the summit requires twice the remaining effort and energy.",
    category: "risk",
    read_time_min: 3,
  },
];

function isLiteracyCardItem(value: unknown): value is LiteracyCardItem {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as { key?: unknown; title?: unknown };
  return typeof candidate.key === "string" && typeof candidate.title === "string";
}

export const LearningHub: React.FC<LearningHubProps> = ({ className = "" }) => {
  const {
    literacyCards,
    setLiteracyCards,
    learnedConcepts,
    toggleLearnedConcept,
    selectedLiteracyCategory,
    setSelectedLiteracyCategory,
  } = useAppStore();

  const [activeConcept, setActiveConcept] = useState<LiteracyCardItem | null>(null);
  const [activeVideoModal, setActiveVideoModal] = useState<LiteracyVideoMetadata | null | undefined>(null);
  const { request } = useAbortableRequest();

  useEffect(() => {
    if (!literacyCards || literacyCards.length === 0) {
      const fetchCards = async () => {
        try {
          const data = await request<LiteracyListApiResponse>("literacy-cards", apiUrl("/api/v1/literacy/all"));
          if (data && Array.isArray(data.cards) && data.cards.length > 0) {
            setLiteracyCards(data.cards.filter(isLiteracyCardItem));
          }
        } catch {
          setLiteracyCards(DEFAULT_LITERACY_CARDS);
        }
      };
      fetchCards();
    }
  }, [literacyCards, setLiteracyCards, request]);

  const cards: LiteracyCardItem[] = Array.isArray(literacyCards)
    ? literacyCards.filter(isLiteracyCardItem)
    : [];

  const dynamicCategories = Array.from(
    new Set(cards.map((c) => String(c.category || "").toLowerCase()).filter(Boolean))
  );
  const categories = [
    "all",
    ...(dynamicCategories.length > 0 ? dynamicCategories : ["basics", "regimes", "risk", "quant"]),
  ];

  const filteredCards = cards.filter((card) => {
    if (!selectedLiteracyCategory || selectedLiteracyCategory === "all") return true;
    return String(card.category || "").toLowerCase() === selectedLiteracyCategory.toLowerCase();
  });

  const totalCards = cards.length || 10;
  const completedCount = learnedConcepts?.size || 0;
  const progressPct = Math.min(100, Math.round((completedCount / (totalCards || 1)) * 100));

  return (
    <GlassCard className={`p-5 flex flex-col gap-4 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-input bg-accent-dim flex items-center justify-center text-accent shrink-0">
            <BookOpen className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="font-display font-semibold text-sm tracking-tight text-ink">
              Financial Learning Hub
            </h3>
            <p className="text-xs text-ink-muted">
              Concept mastery, analogies &amp; videos
            </p>
          </div>
        </div>

        <div className="text-right shrink-0">
          <span className="text-xs font-semibold font-mono font-tabular num text-accent">
            {completedCount}/{totalCards}
          </span>
          <span className="text-xs text-ink-muted ml-1">Learned</span>
        </div>
      </div>

      {/* Mastery Progress Bar */}
      <div className="flex flex-col gap-1.5">
        <div className="h-1.5 w-full rounded-full bg-paper-3 overflow-hidden">
          <div
            style={{ transform: `scaleX(${progressPct / 100})` }}
            className="h-full w-full origin-left rounded-full bg-accent transition-transform duration-300 motion-reduce:transition-none"
          />
        </div>
        <div className="flex justify-between items-center text-xs text-ink-muted">
          <span>
            <span className="font-mono font-tabular num">{filteredCards.length}</span> modules available
          </span>
          <span>
            <span className="font-mono font-tabular num">{progressPct}%</span> Concept Mastery
          </span>
        </div>
      </div>

      {/* Category Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {categories.map((cat) => (
          <ChipButton
            key={cat}
            selected={(selectedLiteracyCategory || "all").toLowerCase() === cat.toLowerCase()}
            onClick={() => setSelectedLiteracyCategory(cat)}
            className="capitalize whitespace-nowrap text-xs"
          >
            {cat}
          </ChipButton>
        ))}
      </div>

      {/* Carousel */}
      <div className="flex gap-3 overflow-x-auto pb-1 -mx-1 px-1 no-scrollbar snap-x">
        {filteredCards.map((card) => {
          const isLearned = learnedConcepts?.has(card.key);
          const hasVideo = Boolean(card.video);
          const excerpt = card.explanation || card.summary || card.detail || "";

          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setActiveConcept(card)}
              className="snap-start shrink-0 w-[236px] sm:w-[250px] p-4 rounded-card bg-paper-2 hover:bg-paper-3 active:scale-[0.985] disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent flex flex-col justify-between gap-3 text-left cursor-pointer transition-colors transition-transform duration-150 motion-reduce:transition-none"
            >
              <div className="flex flex-col gap-2 w-full">
                <div className="flex items-center justify-between gap-2 w-full">
                  <span className="text-xs font-medium px-2 py-0.5 rounded-input bg-accent-dim text-accent capitalize">
                    {card.category || "Concept"}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {hasVideo && (
                      <span className="text-[11px] px-1.5 py-0.5 rounded-input bg-paper text-ink-2 font-medium inline-flex items-center gap-1">
                        <Video className="w-3 h-3 text-accent" /> Video
                      </span>
                    )}
                    {isLearned && (
                      <CheckCircle className="w-3.5 h-3.5 text-profit" />
                    )}
                  </div>
                </div>

                <h4 className="font-display text-sm font-semibold text-ink line-clamp-1">
                  {card.title}
                </h4>

                <p className="text-xs text-ink-muted line-clamp-2 leading-relaxed">
                  {excerpt}
                </p>
              </div>

              <div className="flex items-center justify-between w-full pt-2.5 border-t border-rule text-xs text-ink-muted">
                <div className="flex items-center gap-1">
                  <Clock className="w-3 h-3 shrink-0" />
                  <span>
                    <span className="font-mono font-tabular num">{card.read_time_min ?? 3}</span> min
                  </span>
                </div>
                <div className="flex items-center gap-0.5 text-accent font-medium">
                  <span>Explore</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Concept Detail ModalSheet */}
      <ModalSheet
        isOpen={Boolean(activeConcept)}
        onClose={() => setActiveConcept(null)}
        title={activeConcept?.title || "Concept Details"}
      >
        {activeConcept && (
          <div className="flex flex-col gap-4 py-1">
            {/* Badges */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium px-2.5 py-0.5 rounded-input bg-accent-dim text-accent capitalize">
                  {activeConcept.category || "Education"}
                </span>
                <span className="text-xs text-ink-muted inline-flex items-center gap-1">
                  <Clock className="w-3 h-3 shrink-0" />
                  <span className="font-mono font-tabular num">{activeConcept.read_time_min ?? 3}</span> min read
                </span>
              </div>
              {learnedConcepts.has(activeConcept.key) && (
                <span className="text-xs text-profit font-medium inline-flex items-center gap-1">
                  <CheckCircle className="w-3.5 h-3.5" /> Mastered
                </span>
              )}
            </div>

            {/* Core Explanation */}
            <div className="p-3.5 rounded-input bg-paper-2">
              <span className="text-xs font-medium text-accent mb-1 block">
                Quantitative concept
              </span>
              <p className="text-sm text-ink leading-relaxed">
                {activeConcept.explanation || activeConcept.detail || activeConcept.summary}
              </p>
            </div>

            {/* Everyday Analogy */}
            {activeConcept.analogy && (
              <div className="p-3.5 rounded-input bg-warning-subtle text-ink">
                <div className="flex items-center gap-1.5 font-display font-semibold text-xs text-warning mb-1">
                  <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                  <span>Everyday relatable analogy</span>
                </div>
                <p className="text-xs text-ink-2 leading-relaxed">
                  “{activeConcept.analogy}”
                </p>
              </div>
            )}

            {/* Attached Video Button if present */}
            {activeConcept.video && (
              <div className="p-3.5 rounded-input bg-accent-dim flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-input bg-accent text-accent-ink flex items-center justify-center shrink-0">
                    <Video className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h5 className="font-display text-xs font-semibold text-ink truncate">
                      {activeConcept.video.video_title || "Watch Explainer"}
                    </h5>
                    <span className="text-xs text-ink-muted">
                      <span className="font-mono font-tabular num">
                        {activeConcept.video.video_duration || "2:30"}
                      </span>{" "}
                      duration
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => { setActiveVideoModal(activeConcept.video); }}
                  className="px-3 py-1.5 min-h-[34px] rounded-input bg-accent text-accent-ink text-xs font-medium hover:bg-accent-hover active:scale-[0.985] disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent transition-colors transition-transform duration-150 motion-reduce:transition-none shrink-0"
                >
                  Play Video
                </button>
              </div>
            )}

            {/* Related concepts */}
            {Array.isArray(activeConcept.related_keys) && activeConcept.related_keys.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-ink-muted inline-flex items-center gap-1">
                  <Tag className="w-3 h-3" /> Related concepts
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {activeConcept.related_keys.map((k) => (
                    <span
                      key={k}
                      className="px-2.5 py-0.5 rounded-input bg-paper-2 text-xs text-ink-2"
                    >
                      #{k}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-2 flex gap-2">
              <PrimaryButton
                fullWidth
                onClick={() => {
                  toggleLearnedConcept(activeConcept.key);
                  setActiveConcept(null);
                }}
              >
                {learnedConcepts.has(activeConcept.key)
                  ? "Mark as Incomplete"
                  : "Mark as Learned"}
              </PrimaryButton>
            </div>
          </div>
        )}
      </ModalSheet>

      {/* Video Modal if clicked from concept card */}
      <ModalSheet
        isOpen={Boolean(activeVideoModal)}
        onClose={() => setActiveVideoModal(null)}
        title={activeVideoModal?.video_title || "Concept Video Explainer"}
      >
        {activeVideoModal && (
          <div className="flex flex-col gap-3 py-1">
            <div className="relative w-full aspect-video rounded-card overflow-hidden bg-graphite">
              <iframe
                title={activeVideoModal.video_title}
                src={
                  activeVideoModal.embed_url ||
                  `https://www.youtube-nocookie.com/embed/${activeVideoModal.video_id || "5k3f_eU1j3Q"}?autoplay=1&rel=0`
                }
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
            <p className="text-xs text-ink-muted leading-relaxed">
              Video explainer covering {activeVideoModal.video_title}. Duration:{" "}
              <span className="font-mono font-tabular num">{activeVideoModal.video_duration}</span>.
            </p>
            <PrimaryButton fullWidth onClick={() => setActiveVideoModal(null)}>
              Close Video
            </PrimaryButton>
          </div>
        )}
      </ModalSheet>
    </GlassCard>
  );
};
