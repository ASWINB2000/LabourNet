import { HomeView } from "@/components/builder/home-view";
import { requireBuilder } from "@/lib/auth/guards";
import { listRecentBids } from "@/lib/data/bids";
import { listBuilderJobs } from "@/lib/data/jobs";
import { istDay } from "@/lib/dates";
import { segmentOf } from "@/lib/job-utils";

export const metadata = { title: "Home" };

function greeting(now = new Date()) {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }).format(now));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default async function BuilderHome() {
  const { user, company } = await requireBuilder();
  const [jobs, recentBids] = await Promise.all([listBuilderJobs(user.id), listRecentBids(user.id, 3)]);
  const today = istDay();
  const active = jobs.filter((j) => segmentOf(j, today) !== "completed");
  return (
    <HomeView
      greeting={greeting()}
      userName={user.name?.split(" ")[0] ?? null}
      companyName={company.name}
      city={company.city}
      jobs={active}
      recentBids={recentBids}
    />
  );
}
