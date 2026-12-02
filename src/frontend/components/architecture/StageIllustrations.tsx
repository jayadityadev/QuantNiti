import React from "react";

const Illustration: React.FC<{ label: string; hero?: boolean; children: React.ReactNode }> = ({
  label,
  hero = false,
  children,
}) => (
  <svg
    viewBox={hero ? "0 0 600 220" : "0 0 360 160"}
    className={hero
      ? "block w-full h-[112px] sm:h-[150px] lg:h-[220px] select-none font-body"
      : "block w-full max-w-[520px] mx-auto h-[132px] sm:h-[152px] select-none font-body"}
    role="img"
    aria-label={label}
    fill="none"
    stroke="var(--color-muted)"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {children}
  </svg>
);

export const FoundationIllustration: React.FC = () => (
  <Illustration label="Past price ticks pass through a data gate; future data is blocked">
    <path d="M20 116H340" stroke="var(--color-rule)" />
    <g stroke="var(--color-ink-2)">
      <path d="M28 56V88M23 67H33V78H23ZM51 75V105M46 83H56V96H46ZM75 43V79M70 51H80V65H70ZM100 64V99M95 74H105V86H95Z" />
      <path d="M22 103L42 98M60 38L70 33M90 117L101 110" stroke="var(--color-rule-2)" />
    </g>
    <path d="M113 83H137M132 78L137 83L132 88" />
    <path d="M147 24V130" stroke="var(--color-rule-2)" strokeDasharray="3 5" />
    <path d="M143 65L158 56H179V107H158L143 98Z" fill="var(--color-paper-3)" stroke="var(--color-ink-2)" />
    <path d="M157 67V95M165 64V98M173 64V98" stroke="var(--color-paper)" />
    <path d="M218 31H167V45H205M200 40L205 45L200 50" stroke="var(--color-rule-2)" />
    <path d="M157 23V51" stroke="var(--color-ink-2)" />
    <text x="216" y="19" textAnchor="middle" stroke="none" fill="var(--color-muted)" fontSize="12">Future</text>
    <path d="M187 84H205L214 76H235L244 80H264L274 68H297" stroke="var(--color-accent)" />
    <g stroke="var(--color-accent)">
      <path d="M205 78V90M235 70V82M264 74V86M290 62V74" />
    </g>
    <circle cx="323" cy="75" r="14" fill="var(--color-profit-subtle)" stroke="none" />
    <path d="M316 75L321 80L330 70" stroke="var(--color-profit)" />
    <text x="148" y="150" textAnchor="middle" stroke="none" fill="var(--color-muted)" fontSize="12">Past only</text>
    <text x="268" y="112" textAnchor="middle" stroke="none" fill="var(--color-accent)" fontSize="12">Clean data</text>
  </Illustration>
);

export const MarketWeatherIllustration: React.FC = () => (
  <Illustration label="Sun, cloud and storm regimes, with an illustrative sideways regime highlighted">
    <text x="16" y="18" stroke="none" fill="var(--color-muted)" fontSize="12">Illustrative regimes</text>
    <path d="M126 46V126H234V46" fill="var(--color-accent-wash)" stroke="none" />
    <path d="M126 51V39H141M219 39H234V51M126 117V129H141M219 129H234V117" stroke="var(--color-accent)" />
    <circle cx="64" cy="57" r="11" fill="var(--color-paper-3)" stroke="var(--color-ink-2)" />
    <path d="M64 37V32M64 82V77M44 57H39M89 57H84M50 43L46 39M78 71L82 75M50 71L46 75M78 43L82 39" stroke="var(--color-rule-2)" />
    <path d="M158 70H196C208 70 210 52 197 50C193 36 173 36 169 51C155 47 148 65 158 70Z" fill="var(--color-paper)" stroke="var(--color-accent)" />
    <path d="M273 62H311C323 62 325 46 313 44C307 31 290 32 286 45C272 42 263 57 273 62Z" fill="var(--color-paper-3)" stroke="var(--color-ink-2)" />
    <path d="M280 70L277 77M306 70L303 77M295 66L288 78H298L290 89" stroke="var(--color-rule-2)" />
    <path d="M22 117L38 111L49 115L64 102L75 105L91 91L106 89" stroke="var(--color-ink-2)" />
    <path d="M140 104L155 101L169 106L182 102L196 105L218 102" stroke="var(--color-accent)" />
    <path d="M254 94L268 97L279 93L292 107L304 104L318 117L338 121" stroke="var(--color-ink-2)" />
    <text x="64" y="149" textAnchor="middle" stroke="none" fill="var(--color-muted)" fontSize="12">Rising</text>
    <text x="180" y="149" textAnchor="middle" stroke="none" fill="var(--color-accent)" fontSize="12">Flat</text>
    <text x="296" y="149" textAnchor="middle" stroke="none" fill="var(--color-muted)" fontSize="12">Falling</text>
  </Illustration>
);

export const ReturnRangesIllustration: React.FC = () => (
  <Illustration label="Forecast bands widen from today around a median price path">
    <path d="M18 80H338" stroke="var(--color-rule-2)" strokeDasharray="3 5" />
    <path d="M122 80C178 73 236 45 336 22V139C247 128 184 92 122 80Z" fill="var(--color-accent-wash)" stroke="none" />
    <path d="M122 80C188 77 246 61 336 47V115C249 108 186 85 122 80Z" fill="var(--color-accent)" fillOpacity="0.12" stroke="none" />
    <path d="M122 80C178 73 236 45 336 22M122 80C184 92 247 128 336 139" stroke="var(--color-accent)" strokeOpacity="0.45" />
    <path d="M122 80C188 77 246 61 336 47M122 80C186 85 249 108 336 115" stroke="var(--color-accent)" strokeOpacity="0.6" />
    <path d="M18 108L34 103L44 110L59 85L73 92L88 76L102 86L122 80" stroke="var(--color-ink-2)" />
    <path d="M122 80C188 79 250 76 336 72" stroke="var(--color-accent)" />
    <path d="M122 30V137" stroke="var(--color-rule-2)" strokeDasharray="3 5" />
    <circle cx="122" cy="80" r="4" fill="var(--color-accent)" stroke="var(--color-paper)" />
    <text x="122" y="155" textAnchor="middle" stroke="none" fill="var(--color-muted)" fontSize="12">Today</text>
  </Illustration>
);

export const DiversificationIllustration: React.FC = () => (
  <Illustration label="Money branches into stock groups, with holdings below a visible stock cap">
    <path d="M66 81H111M111 81V43Q111 35 120 35H174M111 81H254M111 81V123Q111 131 120 131H174" stroke="var(--color-accent)" />
    <circle cx="43" cy="81" r="22" fill="var(--color-paper-3)" stroke="var(--color-ink-2)" />
    <text x="43" y="90" textAnchor="middle" stroke="none" fill="var(--color-ink-2)" fontSize="26">₹</text>
    <circle cx="111" cy="81" r="4" fill="var(--color-accent)" stroke="var(--color-paper)" />
    <g fill="var(--color-paper-2)" stroke="var(--color-rule)">
      <circle cx="205" cy="35" r="29" />
      <circle cx="286" cy="81" r="29" />
      <circle cx="205" cy="131" r="27" />
    </g>
    <g stroke="var(--color-accent)" fill="var(--color-accent-wash)">
      <circle cx="196" cy="30" r="13" />
      <circle cx="211" cy="48" r="8" />
      <circle cx="277" cy="77" r="15" />
      <circle cx="297" cy="91" r="8" />
      <circle cx="199" cy="133" r="12" />
    </g>
    <g stroke="var(--color-ink-2)" fill="var(--color-paper-3)">
      <circle cx="218" cy="25" r="7" />
      <circle cx="299" cy="66" r="6" />
      <circle cx="215" cy="119" r="7" />
      <circle cx="217" cy="141" r="5" />
    </g>
    <circle cx="332" cy="114" r="17" stroke="var(--color-accent)" strokeDasharray="3 5" />
    <text x="332" y="147" textAnchor="middle" stroke="none" fill="var(--color-muted)" fontSize="11">Stock cap</text>
  </Illustration>
);

export const GuardrailsIllustration: React.FC = () => (
  <Illustration label="A rupee coin passes a fee gate and a three-layer shield">
    <path d="M20 121H211" stroke="var(--color-rule)" />
    <path d="M67 81H108M171 81H234M229 76L234 81L229 86" stroke="var(--color-accent)" />
    <circle cx="43" cy="81" r="22" fill="var(--color-paper-3)" stroke="var(--color-ink-2)" />
    <text x="43" y="90" textAnchor="middle" stroke="none" fill="var(--color-ink-2)" fontSize="26">₹</text>
    <path d="M117 120V54Q117 46 125 46H153Q161 46 161 54V120" stroke="var(--color-ink-2)" />
    <path d="M112 120H125M154 120H167M124 58H154" stroke="var(--color-ink-2)" />
    <path d="M126 66L167 35" stroke="var(--color-accent)" />
    <circle cx="126" cy="66" r="4" fill="var(--color-accent)" stroke="var(--color-paper)" />
    <path d="M178 105V116M185 105V116M192 105V116M175 115L195 106" stroke="var(--color-rule-2)" />
    <text x="185" y="140" textAnchor="middle" stroke="none" fill="var(--color-muted)" fontSize="12">Fees</text>
    <path d="M287 24L332 43V80C332 110 312 130 287 142C262 130 242 110 242 80V43Z" fill="var(--color-accent-wash)" stroke="var(--color-rule-2)" />
    <path d="M287 36L322 51V80C322 103 307 122 287 132C267 122 252 103 252 80V51Z" stroke="var(--color-accent)" />
    <path d="M287 49L311 59V80C311 97 302 111 287 121C272 111 263 97 263 80V59Z" stroke="var(--color-accent)" />
    <path d="M275 82L284 91L300 72" stroke="var(--color-profit)" />
  </Illustration>
);

export const HeroIllustration: React.FC = () => (
  <Illustration hero label="Market noise passes through five checks into a calibrated range">
    <path d="M10 110L18 101L25 119L33 73L41 128L50 91L58 112L67 80L75 105L84 96L94 104H112" stroke="var(--color-ink-2)" />
    <path d="M160 104H184M232 104H256M304 104H328M376 104H400M448 104H466" stroke="var(--color-accent)" />
    <g fill="var(--color-paper-2)" stroke="var(--color-rule-2)">
      <circle cx="136" cy="104" r="24" />
      <circle cx="208" cy="104" r="24" />
      <circle cx="280" cy="104" r="24" />
      <circle cx="352" cy="104" r="24" />
      <circle cx="424" cy="104" r="24" />
    </g>
    <g stroke="var(--color-accent)">
      <path d="M126 116V92H146V116M132 96V112M140 96V112" />
      <path d="M198 112H219C226 112 227 101 219 100C216 91 204 91 201 101C192 99 190 110 198 112Z" fill="var(--color-accent-wash)" />
      <path d="M268 104L292 93V115ZM268 104H292M268 104L292 99M268 104L292 110" />
      <path d="M340 104H348M348 104V95H362M348 104V113H362" />
      <circle cx="364" cy="95" r="3" fill="var(--color-accent-wash)" />
      <circle cx="364" cy="113" r="3" fill="var(--color-accent-wash)" />
      <path d="M424 91L436 96V106C436 114 430 119 424 122C418 119 412 114 412 106V96Z" fill="var(--color-accent-wash)" />
    </g>
    <path d="M418 105L422 109L430 100" stroke="var(--color-profit)" />
    <path d="M466 104C507 94 549 64 590 43V167C548 150 507 118 466 104Z" fill="var(--color-accent-wash)" stroke="none" />
    <path d="M466 104C510 100 552 81 590 71V139C549 130 510 110 466 104Z" fill="var(--color-accent)" fillOpacity="0.12" stroke="none" />
    <path d="M466 104C507 94 549 64 590 43M466 104C507 118 548 150 590 167" stroke="var(--color-accent)" strokeOpacity="0.45" />
    <path d="M466 104C509 102 551 102 590 99" stroke="var(--color-accent)" />
    <path d="M112 149H448M136 145V153M208 145V153M280 145V153M352 145V153M424 145V153" stroke="var(--color-rule-2)" />
  </Illustration>
);
