import { useId } from "react";
import type { TechnicalDomain } from "@/lib/fightIQStudioModel";

/**
 * Original vector figure for Fight IQ. The highlighted regions are a
 * navigational metaphor for skill groups, NOT a map of impact locations,
 * injuries, takedown targets or observed anatomical statistics.
 */
export function FighterAnatomy({ focus }: { focus: TechnicalDomain }) {
  const uid = useId().replace(/:/g, "");
  const body = uid + "body";
  const sheen = uid + "sheen";
  const glow = uid + "glow";
  const grid = uid + "grid";
  const on = (zone: TechnicalDomain) => focus === zone;
  return (
    <svg viewBox="0 0 240 392" role="img" aria-label={"Ilustração técnica de um lutador. Área destacada: " +
      ({ striking: "trocação", defense: "defesa", takedowns: "quedas", submissions: "finalizações" }[focus])}
      className="h-[18rem] w-full max-w-[15rem] sm:h-[22rem]" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id={body} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stopColor="#626C7B" />
          <stop offset="38%" stopColor="#333D4D" />
          <stop offset="100%" stopColor="#141C29" />
        </linearGradient>
        <linearGradient id={sheen} x1="0" x2="1">
          <stop offset="0%" stopColor="#9DA8B4" stopOpacity=".32" />
          <stop offset="80%" stopColor="#111827" stopOpacity=".07" />
        </linearGradient>
        <radialGradient id={glow}>
          <stop offset="0%" stopColor="#72BDE7" stopOpacity=".27" />
          <stop offset="100%" stopColor="#72BDE7" stopOpacity="0" />
        </radialGradient>
        <pattern id={grid} width="18" height="18" patternUnits="userSpaceOnUse">
          <path d="M18 0H0V18" fill="none" stroke="#64748b" strokeOpacity=".12" strokeWidth=".7" />
        </pattern>
      </defs>
      <rect x="4" y="4" width="232" height="384" rx="24" fill={"url(#" + grid + ")"} />
      <ellipse cx="120" cy="199" rx="105" ry="160" fill={"url(#" + glow + ")"} />
      <path d="M120 15V375 M20 199H220" stroke="#94A3B8" strokeOpacity=".12" strokeDasharray="3 9" />
      <ellipse cx="120" cy="194" rx="96" ry="163" fill="none" stroke="#8A99AC" strokeOpacity=".18" strokeDasharray="3 7" />
      {/* Legs, knee caps, ankles and bare feet */}
      <g fill={"url(#" + body + ")"} stroke="#8A96A7" strokeWidth="1.3" strokeLinejoin="round">
        <path d="M97 221C83 222 74 233 75 251L70 293Q68 303 76 315L75 357 67 375Q65 381 74 382L94 382Q102 378 99 371L95 350 101 315 111 274 119 232Z" />
        <path d="M143 221C157 223 167 236 165 254L169 295Q171 307 165 316L166 359 176 375Q177 382 167 382L145 382Q138 380 142 372L145 351 139 317 127 273 121 231Z" />
      </g>
      <path d="M79 305 Q86 313 95 307 M145 308 Q157 314 164 306" stroke="#B6C0CE" strokeOpacity=".35" strokeWidth="2" fill="none" />
      <path d="M76 344L92 345 M147 346L163 345" stroke="#7C8899" strokeWidth="1" strokeOpacity=".5" />
      {/* Arms sculpted in separate pieces and wrapped gloves */}
      <g fill={"url(#" + body + ")"} stroke="#909BAC" strokeWidth="1.3" strokeLinejoin="round">
        <path d="M84 109Q68 100 56 111Q48 117 46 135L39 178Q36 188 40 197L49 213 62 203Q60 195 62 183L74 155 86 131Z" />
        <path d="M157 110Q172 101 183 113Q190 121 193 138L202 178Q204 188 200 197L190 214 178 204Q180 194 177 185L167 154 155 131Z" />
        <path d="M43 192Q35 191 29 199Q23 210 30 222L44 231Q57 231 62 219L56 204Z" />
        <path d="M197 192Q207 190 212 200Q218 212 209 225L195 232Q183 228 178 215L184 204Z" />
      </g>
      <path d="M30 217L52 223 M188 225L210 217" stroke="#A7BACB" strokeOpacity=".5" strokeWidth="2"/>
      {/* Rib cage, waist, hips and light anatomy details */}
      <path d="M100 100Q90 103 79 111Q75 120 78 138L82 172 89 205 84 219Q85 233 96 242Q118 253 145 242Q154 235 155 219L150 201 157 170 162 138Q165 121 160 113Q152 105 138 101L120 112Z"
        fill={"url(#" + body + ")"} stroke="#A6AFBB" strokeWidth="1.5" strokeLinejoin="round"/>
      <path d="M84 123Q98 115 118 126Q113 144 102 149Q91 149 84 141M156 123Q142 115 122 126Q127 144 138 149Q149 149 156 141"
        stroke="#B7C2D0" strokeOpacity=".46" strokeWidth="1.6" fill={"url(#" + sheen + ")"}/>
      <path d="M119 131V214 M99 162Q107 168 116 167M123 167Q134 168 144 162M100 181Q108 186 116 185M123 185Q134 186 142 181M100 199Q112 204 119 201M121 201Q135 202 142 198"
        fill="none" stroke="#BDC6D3" strokeOpacity=".28" strokeWidth="1.3"/>
      <path d="M85 215Q120 230 156 215L151 233Q120 246 89 232Z"
        fill="#202938" stroke="#8895A5" strokeOpacity=".9" strokeWidth="1.3"/>
      {/* Neck, head, ear and facial structure */}
      <path d="M104 90L102 106Q120 115 138 105L135 89Z" fill={"url(#" + body + ")"} stroke="#A3ADBA" strokeWidth="1.2"/>
      <path d="M100 43Q109 35 124 38Q140 39 145 57L146 72Q142 92 128 101L115 102Q98 93 95 76L94 58Z"
        fill={"url(#" + body + ")"} stroke="#B5C0CC" strokeWidth="1.4"/>
      <path d="M94 60Q93 36 109 34Q133 24 147 44L145 64Q132 53 120 51L103 56Z" fill="#1A2432" stroke="#78879A" strokeWidth="1"/>
      <path d="M99 72L109 73M131 73L141 72M120 72L118 83 125 85M112 91Q122 95 132 90"
        fill="none" stroke="#CFD7E0" strokeOpacity=".45" strokeWidth="1.4" strokeLinecap="round"/>
      {/* Active technical regions: intentionally conceptual, not measured body hit maps */}
      {on("striking") && <g fill="#73BCE5" fillOpacity=".18" stroke="#79CAEF" strokeOpacity=".85" strokeWidth="1.8">
        <path d="M47 120L39 178 51 213 62 199 66 151Z"/>
        <path d="M173 121L198 181 190 214 178 200 174 156Z"/>
        <ellipse cx="43" cy="212" rx="18" ry="17"/><ellipse cx="198" cy="212" rx="17" ry="17"/>
      </g>}
      {on("defense") && <g fill="#73BCE5" fillOpacity=".15" stroke="#79CAEF" strokeOpacity=".83" strokeWidth="1.8">
        <path d="M86 117Q120 102 155 117L149 162 121 181 91 163Z"/>
        <path d="M47 128L39 176 50 197 60 189 68 150Z"/>
        <path d="M175 126L199 177 188 198 179 188 172 150Z"/>
      </g>}
      {on("takedowns") && <g fill="#73BCE5" fillOpacity=".19" stroke="#79CAEF" strokeOpacity=".82" strokeWidth="1.8">
        <path d="M86 213Q119 230 155 213L162 258 140 291 121 242 101 291 76 261Z"/>
        <path d="M75 266L100 276 96 311 74 311Z"/>
        <path d="M141 276L165 267 168 310 145 311Z"/>
      </g>}
      {on("submissions") && <g fill="#73BCE5" fillOpacity=".17" stroke="#79CAEF" strokeOpacity=".88" strokeWidth="1.8">
        <path d="M79 113L105 105Q120 119 136 105L162 114 154 142 122 157 90 141Z"/>
        <path d="M38 175L53 181 62 204 45 229 28 218Z"/>
        <path d="M202 175L188 181 177 205 195 232 211 217Z"/>
      </g>}
      <path d="M95 103L81 110M144 103L160 113" stroke="#B5C3D0" strokeOpacity=".35"/>
      <path d="M70 367Q83 359 98 368M142 368Q158 358 173 367" stroke="#9AA9B8" strokeOpacity=".28" fill="none"/>
      <text x="120" y="17" textAnchor="middle" fontSize="8.5" letterSpacing="2.3" fill="#A2AEBC">FIGHT IQ / 03</text>
    </svg>
  );
}
