/* Large editorial illustrations for the architecture story. CSS variables only.
   Each svg re-maps a small set of --il-* variables for the band it sits on, so the
   same drawing reads on a paper band and on an ink band, in light and dark themes.
   Each drawing plays its own idea once when it first enters view (never in reduced motion). */
import React, { useRef } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { DUR, EASE, draw, v } from "./storyMotion";

export type IllustrationTone = "light" | "dark";

const toneVars = (tone: IllustrationTone): React.CSSProperties =>
  (tone === "dark"
    ? {
        "--il-fg": "var(--color-graphite-ink)",
        "--il-mute": "var(--color-graphite-muted)",
        "--il-line": "oklch(var(--ch-graphite-muted) / 0.45)",
        "--il-fill": "var(--color-graphite-2)",
        "--il-accent": "var(--color-accent-2)",
        "--il-wash": "oklch(var(--ch-accent-2) / 0.16)",
        "--il-ok": "var(--color-profit)",
        "--il-bad": "var(--color-loss)",
        "--il-warn": "var(--color-warning)",
      }
    : {
        "--il-fg": "var(--color-ink)",
        "--il-mute": "var(--color-muted)",
        "--il-line": "var(--color-rule-2)",
        "--il-fill": "var(--color-paper-2)",
        "--il-accent": "var(--color-accent)",
        "--il-wash": "var(--color-accent-wash)",
        "--il-ok": "var(--color-profit)",
        "--il-bad": "var(--color-loss)",
        "--il-warn": "var(--color-warning)",
      }) as React.CSSProperties;

/** Plays once when the drawing is first 35% in view; in reduced motion it is simply in its final state. */
const useEntry = (amount = 0.35) => {
  const ref = useRef<SVGSVGElement>(null);
  const reduce = useReducedMotion() ?? false;
  const inView = useInView(ref, { once: true, amount });
  return { ref, reduce, on: reduce || inView };
};

interface FrameProps {
  label: string;
  tone: IllustrationTone;
  viewBox: string;
  className?: string;
  on: boolean;
  reduce: boolean;
  children: React.ReactNode;
}

const Frame = React.forwardRef<SVGSVGElement, FrameProps>(
  ({ label, tone, viewBox, className = "", on, reduce, children }, ref) => (
    <motion.svg
      ref={ref}
      viewBox={viewBox}
      role="img"
      aria-label={label}
      className={`block w-full h-auto select-none font-body ${className}`}
      style={toneVars(tone)}
      initial={reduce ? "on" : "off"}
      animate={on ? "on" : "off"}
      fill="none"
      stroke="var(--il-mute)"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </motion.svg>
  )
);
Frame.displayName = "Frame";

const T = ({
  x,
  y,
  size = 22,
  anchor = "middle",
  fill = "var(--il-mute)",
  mono = false,
  children,
}: {
  x: number;
  y: number;
  size?: number;
  anchor?: "start" | "middle" | "end";
  fill?: string;
  mono?: boolean;
  children: React.ReactNode;
}) => (
  <text
    x={x}
    y={y}
    textAnchor={anchor}
    fontSize={size}
    fill={fill}
    stroke="none"
    fontFamily={mono ? "var(--font-mono)" : undefined}
    fontWeight={mono ? 600 : 500}
  >
    {children}
  </text>
);

const FILL_BOX = {} as const; // framer measures the bounding box itself and sets the origin in user units

/* ---------- Opening: noise goes through five gates and comes out as a range ---------- */
export const StoryHeroIllustration: React.FC<{ tone?: IllustrationTone; className?: string }> = ({
  tone = "dark",
  className,
}) => {
  const { ref, on, reduce } = useEntry(0.2);
  return (
    <Frame
      ref={ref}
      on={on}
      reduce={reduce}
      tone={tone}
      viewBox="0 64 640 200"
      className={className}
      label="A jagged noisy price line passes through five numbered gates and comes out as a smooth line inside a calibrated range"
    >
      <motion.path
        variants={draw(0, 0.6)}
        d="M8 150L17 112L26 182L35 88L44 206L53 126L62 172L71 104L80 160L91 136L104 152"
        stroke="var(--il-mute)"
        strokeWidth="2"
      />
      <motion.path variants={draw(0.25, 0.6)} d="M104 150H520" stroke="var(--il-accent)" strokeWidth="3" />
      {[140, 225, 310, 395, 480].map((cx, i) => (
        <motion.g key={cx} variants={v({ opacity: 0.2 }, { opacity: 1 }, 0.35 + i * 0.1, DUR.short)}>
          <circle cx={cx} cy="150" r="30" fill="var(--il-fill)" stroke="var(--il-accent)" strokeWidth="3" />
          <T x={cx} y={160} size={28} mono fill="var(--il-fg)">
            {i}
          </T>
        </motion.g>
      ))}
      <motion.g variants={v({ scaleX: 0, opacity: 0 }, { scaleX: 1, opacity: 1 }, 0.95, DUR.long)} style={{ ...FILL_BOX, originX: 0, originY: 0.5 }}>
        <path d="M510 150C552 146 596 116 636 88V212C596 184 552 154 510 150Z" fill="var(--il-wash)" stroke="none" />
        <path
          d="M510 150C552 146 596 116 636 88M510 150C552 154 596 184 636 212"
          stroke="var(--il-accent)"
          strokeOpacity="0.55"
          strokeWidth="2"
        />
        <path d="M510 150C560 150 604 149 636 148" stroke="var(--il-accent)" strokeWidth="4" />
      </motion.g>
      <path d="M140 232V250M225 232V250M310 232V250M395 232V250M480 232V250M140 241H480" stroke="var(--il-line)" />
    </Frame>
  );
};

/* ---------- Stage 0: only the past passes the gate; the universe is 61 tradable stocks ---------- */
const PAST: [number, number, number, number][] = [
  [215, 245, 205, 256],
  [200, 236, 190, 248],
  [226, 256, 216, 268],
  [190, 228, 180, 240],
  [170, 210, 160, 222],
  [186, 222, 172, 234],
  [150, 196, 140, 206],
  [134, 176, 122, 188],
];
const GHOST: [number, number, number, number][] = [
  [170, 214, 158, 226],
  [150, 190, 138, 202],
  [166, 206, 154, 218],
  [130, 180, 118, 194],
  [118, 160, 106, 172],
];

export const FoundationStoryIllustration: React.FC<{ tone?: IllustrationTone; className?: string }> = ({
  tone = "light",
  className,
}) => {
  const { ref, on, reduce } = useEntry();
  return (
    <Frame
      ref={ref}
      on={on}
      reduce={reduce}
      tone={tone}
      viewBox="0 0 600 400"
      className={className}
      label="Eight real past price candles pass a gate at today; five dashed future candles beyond it are blocked. Below, sixty-one dots stand for the eligible stocks."
    >
      <path d="M20 300H580" stroke="var(--il-line)" />
      {PAST.map(([t, b, wt, wb], i) => {
        const x = 42 + i * 38;
        return (
          <motion.g key={x} stroke="var(--il-accent)" variants={v({ opacity: 0, y: 10 }, { opacity: 1, y: 0 }, i * 0.06, DUR.short)}>
            <path d={`M${x} ${wt}V${wb}`} />
            <rect x={x - 10} y={t} width="20" height={b - t} rx="2" fill="var(--il-wash)" />
          </motion.g>
        );
      })}
      <motion.g variants={v({ opacity: 0 }, { opacity: 1 }, 0.5, DUR.short)}>
        <path d="M338 56V300" stroke="var(--il-fg)" strokeWidth="2" strokeDasharray="4 7" />
        <rect x="328" y="82" width="20" height="218" rx="3" fill="var(--il-fill)" stroke="var(--il-fg)" />
        <circle cx="338" cy="122" r="22" fill="var(--il-accent)" stroke="none" />
        <path d="M330 124V120a8 8 0 0 1 16 0v4M328 124h20v14h-20z" stroke="var(--il-fill)" strokeWidth="3" />
      </motion.g>
      {GHOST.map(([t, b, wt, wb], i) => {
        const x = 384 + i * 38;
        return (
          <motion.g
            key={x}
            stroke="var(--il-mute)"
            strokeOpacity="0.55"
            strokeDasharray="4 5"
            variants={v({ opacity: 0 }, { opacity: 1 }, 0.7 + i * 0.05, DUR.short)}
          >
            <path d={`M${x} ${wt}V${wb}`} />
            <rect x={x - 10} y={t} width="20" height={b - t} rx="2" />
          </motion.g>
        );
      })}
      <T x={190} y={52} size={24} fill="var(--il-fg)">
        Past only
      </T>
      <T x={478} y={52} size={24}>
        Future, blocked
      </T>
      {Array.from({ length: 61 }, (_, i) => {
        const row = i < 31 ? 0 : 1;
        const col = row === 0 ? i : i - 31;
        return (
          <motion.circle
            key={i}
            variants={v({ opacity: 0 }, { opacity: 1 }, 0.9 + i * 0.012, 0.25)}
            cx={(row === 0 ? 45 : 53.5) + col * 17}
            cy={row === 0 ? 346 : 372}
            r="5.5"
            fill="var(--il-wash)"
            stroke="var(--il-accent)"
            strokeWidth="2"
          />
        );
      })}
    </Frame>
  );
};

/* ---------- Stage 1: three regime panels, the chosen one lit, bar = typical duration ---------- */
export type Regime = "bull" | "sideways" | "bear";
export const REGIME_DAYS: Record<Regime, number> = { bull: 52.9, sideways: 73.2, bear: 32.8 };
const REGIME_ORDER: Regime[] = ["bull", "sideways", "bear"];
const REGIME_LABEL: Record<Regime, string> = { bull: "Bull", sideways: "Sideways", bear: "Bear" };
const REGIME_PATH: Record<Regime, string> = {
  bull: "M0 250L24 236L40 244L66 214L84 224L112 190L140 172",
  sideways: "M0 214L24 205L44 221L70 207L92 219L116 205L140 212",
  bear: "M0 172L28 188L44 180L70 214L90 205L116 240L140 252",
};
const MAX_DAYS = 73.2;

const Cloud: React.FC<{ cx: number; cy: number; stroke: string }> = ({ cx, cy, stroke }) => (
  <path
    transform={`translate(${cx} ${cy})`}
    d="M-34 16H30C50 16 52 -12 32 -14C26 -38 -6 -38 -12 -14C-32 -18 -46 10 -34 16Z"
    fill="var(--il-fill)"
    stroke={stroke}
  />
);

export const WeatherStoryIllustration: React.FC<{
  tone?: IllustrationTone;
  active: Regime;
  className?: string;
}> = ({ tone = "dark", active, className }) => {
  const { ref, on, reduce } = useEntry();
  return (
    <Frame
      ref={ref}
      on={on}
      reduce={reduce}
      tone={tone}
      viewBox="0 0 600 400"
      className={className}
      label={`Three market weather panels: rising Bull, flat Sideways and falling Bear. ${REGIME_LABEL[active]} is highlighted, with a bar showing its typical duration.`}
    >
      {REGIME_ORDER.map((r, i) => {
        const x0 = 12 + i * 196;
        const cx = x0 + 90;
        const sel = r === active;
        const col = sel ? "var(--il-accent)" : "var(--il-mute)";
        return (
          <g key={r} className="transition-opacity duration-[220ms] motion-reduce:transition-none" opacity={sel ? 1 : 0.55}>
            <rect
              x={x0}
              y="16"
              width="180"
              height="368"
              rx="16"
              fill={sel ? "var(--il-wash)" : "none"}
              stroke={sel ? "var(--il-accent)" : "var(--il-line)"}
              strokeWidth={sel ? 3 : 2}
            />
            {r === "bull" && (
              <g stroke={col}>
                <circle cx={cx} cy="92" r="24" fill="var(--il-fill)" />
                <motion.g
                  style={FILL_BOX}
                  animate={sel && on && !reduce ? { rotate: 360 } : { rotate: 0 }}
                  transition={sel && on && !reduce ? { duration: 140, ease: "linear", repeat: Infinity } : { duration: 0 }}
                >
                  {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
                    const rad = (a * Math.PI) / 180;
                    return (
                      <path
                        key={a}
                        d={`M${cx + Math.cos(rad) * 34} ${92 + Math.sin(rad) * 34}L${cx + Math.cos(rad) * 44} ${92 + Math.sin(rad) * 44}`}
                      />
                    );
                  })}
                </motion.g>
              </g>
            )}
            {r === "sideways" && <Cloud cx={cx} cy={96} stroke={col} />}
            {r === "bear" && (
              <g stroke={col}>
                <Cloud cx={cx} cy={84} stroke={col} />
                <path d={`M${cx - 4} 108L${cx - 16} 130H${cx - 2}L${cx - 12} 154`} />
                <path d={`M${cx - 30} 112L${cx - 34} 124M${cx + 24} 112L${cx + 20} 124M${cx + 16} 128L${cx + 12} 140`} />
              </g>
            )}
            {sel ? (
              <motion.path
                key={`line-${r}`}
                variants={draw(0.15, DUR.long)}
                transform={`translate(${x0 + 20} 0)`}
                d={REGIME_PATH[r]}
                stroke={col}
                strokeWidth="3.5"
              />
            ) : (
              <path transform={`translate(${x0 + 20} 0)`} d={REGIME_PATH[r]} stroke={col} strokeWidth="3.5" />
            )}
            <T x={cx} y={306} size={25} fill={sel ? "var(--il-fg)" : "var(--il-mute)"}>
              {REGIME_LABEL[r]}
            </T>
            <rect x={x0 + 20} y="334" width="140" height="12" rx="6" stroke="var(--il-line)" strokeWidth="2" />
            {sel ? (
              <motion.rect
                key={`bar-${r}`}
                variants={v({ scaleX: 0 }, { scaleX: 1 }, 0.2, DUR.long)}
                style={{ ...FILL_BOX, originX: 0, originY: 0.5 }}
                x={x0 + 20}
                y="334"
                width={(140 * REGIME_DAYS[r]) / MAX_DAYS}
                height="12"
                rx="6"
                fill={col}
                stroke="none"
              />
            ) : (
              <rect x={x0 + 20} y="334" width={(140 * REGIME_DAYS[r]) / MAX_DAYS} height="12" rx="6" fill={col} stroke="none" />
            )}
          </g>
        );
      })}
    </Frame>
  );
};

/* ---------- Stage 2: a single confident line versus a widening range ---------- */
export const RangeStoryIllustration: React.FC<{
  tone?: IllustrationTone;
  showRange: boolean;
  className?: string;
}> = ({ tone = "light", showRange, className }) => {
  const { ref, on, reduce } = useEntry();
  const morph = reduce ? { duration: 0 } : { duration: DUR.enter, ease: EASE };
  return (
    <Frame
      ref={ref}
      on={on}
      reduce={reduce}
      tone={tone}
      viewBox="0 0 600 400"
      className={className}
      label={
        showRange
          ? "A price history up to today, then a widening cone with a low, likely and high path"
          : "A price history up to today, then one single confident guess line"
      }
    >
      <path d="M20 292H580" stroke="var(--il-line)" strokeDasharray="4 8" />
      <motion.path
        variants={draw(0, DUR.long)}
        d="M20 280L44 262L62 276L86 236L106 250L130 214L152 232L176 200L196 214L210 210"
        stroke="var(--il-fg)"
        strokeWidth="3"
      />
      <path d="M210 36V372" stroke="var(--il-line)" strokeDasharray="4 7" />

      {/* the cone opens from today once, then the toggle morphs it down to a line and back */}
      <motion.g variants={v({ scaleX: 0 }, { scaleX: 1 }, 0.3, DUR.long)} style={{ ...FILL_BOX, originX: 0, originY: 0.5 }}>
        <motion.g
          initial={false}
          animate={{ scaleY: showRange ? 1 : 0.02, opacity: showRange ? 1 : 0 }}
          transition={morph}
          style={{ ...FILL_BOX, originX: 0, originY: 0.5 }}
        >
          <path d="M210 210C300 196 420 140 580 66L580 352C420 300 300 230 210 210Z" fill="var(--il-wash)" stroke="none" />
          <path d="M210 210C300 204 420 184 580 150L580 262C420 236 300 216 210 210Z" fill="var(--il-accent)" fillOpacity="0.2" stroke="none" />
          <path d="M210 210C300 196 420 140 580 66M210 210C300 230 420 300 580 352" stroke="var(--il-accent)" strokeOpacity="0.6" />
          <path d="M210 210C320 210 440 208 580 206" stroke="var(--il-accent)" strokeWidth="4.5" />
        </motion.g>
      </motion.g>
      <motion.g initial={false} animate={{ opacity: showRange ? 1 : 0 }} transition={morph}>
        <T x={572} y={50} anchor="end" fill="var(--il-fg)">
          High
        </T>
        <T x={572} y={194} anchor="end" fill="var(--il-accent)">
          Likely
        </T>
        <T x={572} y={382} anchor="end" fill="var(--il-fg)">
          Low
        </T>
      </motion.g>

      <motion.g initial={false} animate={{ opacity: showRange ? 0 : 1 }} transition={morph}>
        <path d="M210 210C320 200 440 186 574 170" stroke="var(--il-fg)" strokeWidth="4.5" strokeDasharray="2 9" />
        <circle cx="580" cy="168" r="9" fill="var(--il-fg)" stroke="none" />
        <T x={572} y={138} anchor="end" fill="var(--il-fg)">
          One guess
        </T>
      </motion.g>

      <circle cx="210" cy="210" r="7" fill="var(--il-accent)" stroke="var(--il-fill)" strokeWidth="3" />
      <T x={210} y={392} size={22}>
        Today
      </T>
    </Frame>
  );
};

/* ---------- Stage 3: a skyline of holdings under a hard cap, grouped, fed by one coin ---------- */
const SKYLINE = [132, 180, 96, 150, 108, 72, 164, 60, 120, 84, 44, 140];

export const DiversificationStoryIllustration: React.FC<{ tone?: IllustrationTone; className?: string }> = ({
  tone = "dark",
  className,
}) => {
  const { ref, on, reduce } = useEntry();
  const base = 296;
  const cap = 180;
  const groupStroke = ["var(--il-accent)", "var(--il-fg)", "var(--il-mute)"];
  return (
    <Frame
      ref={ref}
      on={on}
      reduce={reduce}
      tone={tone}
      viewBox="0 0 600 400"
      className={className}
      label="Twelve holdings drawn as columns in three groups, none rising above a dashed cap line. One rupee coin feeds all three groups."
    >
      <path d="M14 296H586" stroke="var(--il-line)" />
      {SKYLINE.map((h, i) => {
        const g = Math.floor(i / 4);
        return (
          <motion.rect
            key={i}
            variants={v({ scaleY: 0 }, { scaleY: 1 }, i * 0.05, DUR.enter)}
            style={{ ...FILL_BOX, originX: 0.5, originY: 1 }}
            x={30 + i * 44}
            y={base - h}
            width="34"
            height={h}
            rx="3"
            fill={g === 0 ? "var(--il-wash)" : "var(--il-fill)"}
            stroke={groupStroke[g]}
            strokeWidth={h === cap ? 3 : 2.5}
          />
        );
      })}
      {/* the cap settles into place just after the tallest bar reaches it */}
      <motion.g variants={v({ opacity: 0, y: -8 }, { opacity: 1, y: 0 }, 0.7, DUR.enter)}>
        <path d={`M14 ${base - cap}H586`} stroke="var(--il-accent)" strokeWidth="2.5" strokeDasharray="8 7" />
        <T x={586} y={base - cap - 12} anchor="end" fill="var(--il-accent)" size={24}>
          22% cap
        </T>
      </motion.g>
      <motion.g variants={v({ opacity: 0 }, { opacity: 1 }, 0.95, DUR.short)}>
        {[0, 1, 2].map((g) => {
          const x1 = 30 + g * 4 * 44;
          const x2 = x1 + 3 * 44 + 34;
          const mid = (x1 + x2) / 2;
          return (
            <g key={g} stroke={groupStroke[g]}>
              <path d={`M${x1} 312V322H${x2}V312`} />
              <path d={`M${mid} 322V340H300V346`} stroke="var(--il-line)" />
            </g>
          );
        })}
        <circle cx="300" cy="372" r="24" fill="var(--il-fill)" stroke="var(--il-fg)" />
        <T x={300} y={382} size={28} fill="var(--il-fg)">
          ₹
        </T>
      </motion.g>
    </Frame>
  );
};

/* ---------- Stage 4: a coin is shaved by fees, then meets a three-layer shield ---------- */
export const GuardrailsStoryIllustration: React.FC<{ tone?: IllustrationTone; className?: string }> = ({
  tone = "light",
  className,
}) => {
  const { ref, on, reduce } = useEntry();
  return (
    <Frame
      ref={ref}
      on={on}
      reduce={reduce}
      tone={tone}
      viewBox="0 0 600 340"
      className={className}
      label="A rupee coin passes a fee gate where small coin slivers fall away, then meets a three-layer shield with a check mark"
    >
      <path d="M20 292H220" stroke="var(--il-line)" />
      <circle cx="74" cy="170" r="48" fill="var(--il-fill)" stroke="var(--il-fg)" strokeWidth="3" />
      <circle cx="74" cy="170" r="36" stroke="var(--il-line)" />
      <T x={74} y={184} size={44} fill="var(--il-fg)">
        ₹
      </T>
      <path d="M128 170H168" stroke="var(--il-accent)" strokeWidth="3" />
      <path d="M176 92V292M236 92V292M170 92H242" stroke="var(--il-fg)" strokeWidth="3" />
      <path d="M176 150L236 128M176 196L236 174" stroke="var(--il-accent)" />
      <g stroke="var(--il-accent)" fill="var(--il-wash)">
        {[
          [198, 238, 9],
          [222, 262, 7],
          [188, 276, 6],
        ].map(([cx, cy, r], i) => (
          <motion.circle key={cx} cx={cx} cy={cy} r={r} variants={v({ opacity: 0, y: -8 }, { opacity: 1, y: 0 }, 0.75 + i * 0.07, DUR.short)} />
        ))}
      </g>
      <T x={206} y={324} fill="var(--il-fg)">
        Fees
      </T>
      <path d="M250 170H372M362 160L374 170L362 180" stroke="var(--il-accent)" strokeWidth="3" />
      <T x={312} y={146} size={24} fill="var(--il-fg)" mono>
        T+1
      </T>
      {/* a small coin travels through the fee gate toward the shield */}
      <motion.circle
        cx="128"
        cy="170"
        r="12"
        fill="var(--il-accent)"
        stroke="none"
        variants={{
          off: { x: 0, opacity: 0 },
          on: { x: [0, 60, 130, 250], opacity: [0, 1, 1, 0], transition: { duration: 1.2, delay: 0.2, ease: "easeInOut", times: [0, 0.3, 0.6, 1] } },
        }}
      />
      <motion.path
        variants={v({ opacity: 0 }, { opacity: 1 }, 0.9, DUR.short)}
        d="M488 40L566 72V150C566 206 532 242 488 262C444 242 410 206 410 150V72Z"
        fill="var(--il-wash)"
        stroke="var(--il-line)"
      />
      <motion.path
        variants={draw(1.0, 0.4)}
        d="M488 62L548 86V150C548 192 522 224 488 242C454 224 428 192 428 150V86Z"
        stroke="var(--il-accent)"
      />
      <motion.path
        variants={draw(1.2, 0.4)}
        d="M488 86L530 102V150C530 180 514 204 488 218C462 204 446 180 446 150V102Z"
        stroke="var(--il-accent)"
      />
      <motion.path
        variants={draw(1.4, 0.4)}
        d="M488 108L512 118V150C512 166 502 180 488 190C474 180 464 166 464 150V118Z"
        stroke="var(--il-accent)"
        fill="var(--il-fill)"
      />
      <motion.path variants={draw(1.65, 0.3)} d="M476 150L485 160L502 138" stroke="var(--il-ok)" strokeWidth="4" />
    </Frame>
  );
};
