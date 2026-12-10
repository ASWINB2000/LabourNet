export type TradeSlug =
  | "mason"
  | "helper"
  | "plasterer"
  | "tiler"
  | "bar-bender"
  | "carpenter"
  | "painter"
  | "electrician"
  | "plumber";

export interface Trade {
  id: TradeSlug;
  slug: TradeSlug;
  nameEn: string;
  nameMl: string;
  nameHi: string;
  nameBn: string;
  /** Typical Kochi daily wage range in rupees */
  typical: [number, number];
  /** CSS colour used to tint the icon tile */
  tint: string;
}

export type PayModel = "PER_DAY" | "PER_HOUR" | "FIXED" | "PER_SQFT";
export type JobStatus = "OPEN" | "BIDDING" | "CONFIRMED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
export type BidStatus = "PENDING" | "ACCEPTED" | "REJECTED" | "WITHDRAWN";

export interface Company {
  id: string;
  name: string;
  city: string;
  rating: number;
  verified: boolean;
}

export interface Site {
  id: string;
  name: string;
  area: string;
  address: string;
  lat: number;
  lng: number;
  /** Geofence radius for check-in, in metres */
  radiusM: number;
}

export interface JobRequirement {
  tradeId: TradeSlug;
  headcount: number;
  /** Rupees per unit of payModel */
  rate: number;
}

export interface Job {
  id: string;
  title: string;
  companyId: string;
  builder: { name: string; rating: number; verified: boolean };
  site: Site;
  distanceKm: number;
  requirements: JobRequirement[];
  startDate: string;
  endDate: string;
  hoursPerDay: number;
  payModel: PayModel;
  status: JobStatus;
  food: boolean;
  stay: boolean;
  tools: boolean;
  notes?: string;
  bidsCount: number;
  postedAgo: string;
  /** Today's attendance, for jobs in progress */
  attendance?: { present: number; total: number };
  progress?: number;
  /** Posted ISO timestamp (database jobs) */
  createdAt?: string;
  /** This team was invited directly ("Rebook this team"); shown first in its feed */
  invited?: boolean;
  /** The current team's own bid on this job, in the contractor feed */
  myBid?: { id: string; status: BidStatus; rate: number };
  attachments?: Attachment[];
}

export interface Attachment {
  id: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  /** Authenticated download URL */
  url: string;
}

export interface CrewMember {
  id?: string;
  name: string;
  tradeId: TradeSlug;
  years: number;
  lang?: string;
  /** Government ID checked by ops */
  idVerified?: boolean;
  /** Registered on the Athidhi Kerala portal */
  athidhiVerified?: boolean;
}

export interface Review {
  author: string;
  company: string;
  stars: number;
  text: string;
  when: string;
}

export interface Bid {
  id: string;
  jobId: string;
  teamId?: string;
  status?: BidStatus;
  kind?: "APPLY" | "OFFER";
  /** Share of assigned worker-days the team actually turned up for, last 90 days (0..1); null with no history */
  showUpRate?: number | null;
  createdAgo?: string;
  teamName: string;
  lead: string;
  verified: boolean;
  rating: number;
  reviewCount: number;
  jobsDone: number;
  yearsExp: number;
  distanceKm: number;
  /** Rupees per day per worker */
  rate: number;
  crewSize: number;
  match: number;
  note: string;
  base: string;
  languages: string[];
  crew: CrewMember[];
  reviews: Review[];
}

// ---- Views used by the converted screens (database-backed) ----

export interface TeamSummary {
  id: string;
  name: string;
  lead: string;
  rating: number;
  ratingCount: number;
  jobsDone: number;
  yearsExp: number;
  baseArea: string;
  baseLat: number;
  baseLng: number;
  crewSize: number;
  languages: string[];
  verified: boolean;
  showUpRate: number | null;
  trades: TradeSlug[];
}

export interface RosterMember {
  id: string;
  name: string;
  phone: string;
  tradeId: TradeSlug;
  yearsExp: number | null;
  available: boolean;
  idVerified: boolean;
  athidhiVerified: boolean;
  isLead: boolean;
  face: "enrolled" | "opted_out" | "none";
}

export interface AttendanceWorker {
  workerId: string;
  name: string;
  tradeId: TradeSlug;
  checkedInAt: string | null;
  checkedOutAt: string | null;
  insideGeofence: boolean | null;
  accuracyM: number | null;
  photoUrl: string | null;
  idVerified: boolean;
  athidhiVerified: boolean;
}

export interface JobEngagementView {
  id: string;
  team: { id: string; name: string; lead: string; rating: number; jobsDone: number; showUpRate: number | null };
  rate: number;
  crewSize: number;
  crew: AttendanceWorker[];
  /** Today's attendance for the crew (IST day) */
  today: { present: number; total: number };
  confirmedAt: string;
  completedAt: string | null;
}

export interface NotificationView {
  id: string;
  type: string;
  title: string;
  body: string;
  href: string | null;
  read: boolean;
  createdAt: string;
  ago: string;
}

export interface MyBid {
  id: string;
  status: BidStatus;
  kind: "APPLY" | "OFFER";
  rate: number;
  crewSize: number;
  note: string | null;
  createdAgo: string;
  job: Job;
  /** Set once the builder accepted this bid */
  engagementId?: string;
}

export interface FeedFilters {
  /** Straight-line distance cap in km, measured from `origin` */
  maxKm?: number;
  /** Minimum daily rate in rupees for the job's best-paid trade */
  minRate?: number;
  trades?: TradeSlug[];
  /** Current position; defaults to the team's base */
  origin?: { lat: number; lng: number };
  page?: number;
}

export interface FeedPage {
  jobs: Job[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
  origin: { lat: number; lng: number; fromTeamBase: boolean };
}
