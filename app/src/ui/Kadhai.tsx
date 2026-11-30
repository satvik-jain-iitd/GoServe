// Board draft (item 17, 1 Dec): the kitchen sign-in picture, same family as ui/Thali: sage body, olive stroke, three steam lines.
// Pure SVG (no png), so it stays sharp and needs no files. The steam reuses the Thali loop; reduced motion stands still.
export function Kadhai({ className = "" }: { className?: string }) {
  return (
    <div className={`ui-thali ui-art ${className}`.trim()}>
      <svg viewBox="0 0 295 348" role="img" aria-label="A kadhai on the stove">
        <g className="art-steam" aria-hidden="true">
          <path d="M102.4 95.6 C93.4 81.1 111.4 66.6 102.4 57.9 C96.4 50.7 101.4 43.4 104.4 37.6" />
          <path d="M147.6 87.6 C138.6 70.6 156.6 53.6 147.6 43.4 C141.6 34.9 146.6 26.4 149.6 19.6" />
          <path d="M192.7 95.6 C183.7 81.1 201.7 66.6 192.7 57.9 C186.7 50.7 191.7 43.4 194.7 37.6" />
        </g>
        <path className="art-handle" d="M44 150 H18 Q10 150 10 158 V162 Q10 170 18 170 H48" />
        <path className="art-handle" d="M251 150 H277 Q285 150 285 158 V162 Q285 170 277 170 H247" />
        <path className="art-body" d="M34 134 H261 Q261 252 226 276 Q186 300 148 300 Q109 300 69 276 Q34 252 34 134 Z" />
        <ellipse className="art-rim" cx="147.5" cy="134" rx="113.5" ry="18" />
        <ellipse className="art-food" cx="147.5" cy="136" rx="96" ry="12" />
        <path className="art-line" d="M70 200 Q148 224 225 200" />
        <path className="art-stove" d="M92 300 L82 326 H213 L203 300" />
        <path className="art-line" d="M64 330 H231" />
      </svg>
    </div>
  );
}
