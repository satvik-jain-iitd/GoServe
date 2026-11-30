// Board draft (item 17, 1 Dec): the rider sign-in picture, same family as ui/Thali and ui/Kadhai: a scooter with a food box, sage body, olive stroke, speed lines.
export function Scooter({ className = "" }: { className?: string }) {
  return (
    <div className={`ui-thali ui-art ${className}`.trim()}>
      <svg viewBox="0 0 295 348" role="img" aria-label="A rider on a scooter with a food box">
        <g className="art-steam" aria-hidden="true">
          <path d="M20 150 H62" />
          <path d="M8 178 H52" />
          <path d="M24 206 H58" />
        </g>
        <rect className="art-food" x="86" y="112" width="84" height="74" rx="8" />
        <path className="art-line" d="M86 140 H170 M128 112 V140" />
        <path className="art-body" d="M178 200 H122 Q108 200 104 214 L96 236 H236 Q236 216 222 210 L216 168 H196 Q188 168 186 180 Z" />
        <path className="art-handle" d="M196 168 L190 128 H214" />
        <path className="art-handle" d="M150 236 H96 Q82 236 82 250" />
        <circle className="art-rim" cx="84" cy="266" r="30" />
        <circle className="art-food" cx="84" cy="266" r="10" />
        <circle className="art-rim" cx="226" cy="266" r="30" />
        <circle className="art-food" cx="226" cy="266" r="10" />
        <path className="art-line" d="M40 306 H258" />
      </svg>
    </div>
  );
}
