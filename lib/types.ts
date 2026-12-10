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
