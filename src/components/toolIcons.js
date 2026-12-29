import {
  BookOpenText, Building2, Calculator, CalendarClock, ClipboardCheck,
  ClipboardList, CloudSun, Compass, FileSearch, FileWarning, Flag,
  Footprints, Gavel, GitCompareArrows, Hammer, HandCoins, HandHeart,
  Handshake, HardHat, History, Landmark, Languages, Layers, ListChecks,
  MessageCircleQuestion, MessagesSquare, MoonStar, NotebookPen, Phone,
  PiggyBank, ReceiptText, Rotate3d, Share2, ShieldAlert, ShieldCheck,
  Snowflake, Sun, Ticket, TicketCheck, TrendingUp, Users, Wrench, Flame,
} from 'lucide-react'

// Icon registry (casual audit §2): one icon per tool/concept everywhere —
// atlas = accordion row = checker intro = outcome = cross-sell = sticky.
// No per-file icon choices for tools; import from here. The icon, not a
// building illustration, is the tool's face; icons always travel with
// words (icon-only is banned), 24px stroke 2 in a 48px tile for identity.
export const TOOL_ICONS = {
  record: Building2,
  map: Rotate3d,
  listing: ClipboardList,
  compare: GitCompareArrows,
  questions: MessageCircleQuestion,
  scam: ShieldAlert,
  tour: ClipboardCheck,
  sunlight: Sun,
  essentials: Footprints,
  fare: ReceiptText,
  lease: FileSearch,
  soi: TicketCheck,
  lottery: Ticket,
  truecost: Calculator,
  coach: Wrench,
  protected: ShieldCheck,
  history: History,
  freeze: Snowflake,
  ask: MessagesSquare,
  eviction: FileWarning,
  benefits: HandHeart,
  diary: NotebookPen,
  hp: Hammer,
  renewal: CalendarClock,
  deposit: PiggyBank,
  buyout: HandCoins,
  succession: Users,
  negotiate: Handshake,
}

// Building-page accordion rows (§2.4). Collision fixes live here:
// violations ListChecks (not Wrench), check-a-listing FileSearch (not
// ReceiptText = broker fee), negotiate Handshake (matches atlas),
// vibe card Share2 (not Heart), more-checks Compass (not ArrowRight).
export const ROW_ICONS = {
  story: BookOpenText,
  flags: Flag,
  violations: ListChecks,
  complaints: Phone,
  health: Flame,
  dob: Building2,
  construction: HardHat,
  evictions: Gavel,
  deeper: Layers,
  distress: Landmark,
  trend: TrendingUp,
  changed: History,
  future: CalendarClock,
  map: Rotate3d,
  sunlight: Sun,
  sleep: MoonStar,
  climate: CloudSun,
  essentials: Footprints,
  language: Languages,
  questions: ClipboardList,
  'check-listing': FileSearch,
  ask: MessagesSquare,
  negotiate: Handshake,
  vibecard: Share2,
  'next-tools': Compass,
}
