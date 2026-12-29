// Stoop Sheet backdrop: flat Duolingo-style skyline silhouette along the
// bottom edge, one sun disc, two rounded clouds — all at low alpha so
// evidence surfaces stay readable. No blobs, no dot grid, no saturated
// decoration spending severity/identity color meanings. Static (no GSAP
// drift): the theme's motion budget is state change only.
export default function Backdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {/* sun disc, top inline-end */}
      <div className="absolute -top-16 end-[8%] h-44 w-44 rounded-full bg-sunny/30" />
      {/* rounded clouds: overlapping pill shapes */}
      <svg className="absolute top-24 start-[4%] w-36 text-paper opacity-70" viewBox="0 0 144 48" fill="currentColor">
        <rect x="8" y="24" width="128" height="20" rx="10" />
        <circle cx="44" cy="26" r="18" />
        <circle cx="78" cy="18" r="22" />
        <circle cx="108" cy="28" r="14" />
      </svg>
      <svg className="absolute top-64 end-[3%] hidden w-28 text-paper opacity-50 sm:block" viewBox="0 0 144 48" fill="currentColor">
        <rect x="8" y="24" width="128" height="20" rx="10" />
        <circle cx="50" cy="24" r="18" />
        <circle cx="86" cy="20" r="20" />
      </svg>
      {/* skyline silhouette: chunky rounded-top buildings, ink at 6% */}
      <svg
        className="absolute bottom-0 start-0 h-40 w-full text-ink opacity-[0.06] sm:h-52"
        viewBox="0 0 1440 220"
        preserveAspectRatio="none"
        fill="currentColor"
      >
        {[[150,110],[190,140],[420,90],[470,130],[760,100],[810,145],[1080,95],[1130,140],[1320,110]].map(([x,y]) => (
          <rect key={`${x}-${y}`} x={x} y={y} width="16" height="16" rx="5" fill="#ffc800" opacity="0.5" />
        ))}
        <path d="M0 220 V150 a14 14 0 0 1 14-14 h70 a14 14 0 0 1 14 14 V96 a14 14 0 0 1 14-14 h56 a14 14 0 0 1 14 14 v54 h34 V64 a14 14 0 0 1 14-14 h64 a14 14 0 0 1 14 14 v86 h40 V118 a14 14 0 0 1 14-14 h72 a14 14 0 0 1 14 14 v32 h30 V84 a14 14 0 0 1 14-14 h58 a14 14 0 0 1 14 14 v66 h44 V132 a14 14 0 0 1 14-14 h66 a14 14 0 0 1 14 14 v18 h36 V72 a14 14 0 0 1 14-14 h60 a14 14 0 0 1 14 14 v78 h42 V108 a14 14 0 0 1 14-14 h70 a14 14 0 0 1 14 14 v42 h34 V90 a14 14 0 0 1 14-14 h62 a14 14 0 0 1 14 14 v60 h40 V126 a14 14 0 0 1 14-14 h68 a14 14 0 0 1 14 14 v24 h38 V78 a14 14 0 0 1 14-14 h58 a14 14 0 0 1 14 14 v72 h44 V140 a14 14 0 0 1 14-14 h64 a14 14 0 0 1 14 14 v80 Z" />
      </svg>
    </div>
  )
}
