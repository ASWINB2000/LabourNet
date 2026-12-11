import { Gavel, MapPin, Phone, Languages, ScanFace } from "lucide-react";
import { requireContractor } from "@/lib/auth/guards";
import { formatPhone } from "@/lib/auth/phone";
import { tradeById } from "@/lib/trades";
import { LargeTitleNav } from "@/components/ui/large-title-nav";
import { InsetGroupedList, ListRow } from "@/components/ui/list";
import { Avatar } from "@/components/ui/avatar";
import { RatingStars } from "@/components/ui/rating-stars";
import { NameForm } from "@/components/shells/name-form";
import { SignOutRow } from "@/components/shells/sign-out-row";
import { ShowUpBadge } from "@/components/domain/show-up-badge";

export const metadata = { title: "Profile" };

export default async function ProfilePage() {
  const { user, team } = await requireContractor();
  return (
    <>
      <LargeTitleNav title="Profile" containerClassName="max-w-2xl" />
      <main className="gutter mx-auto w-full max-w-2xl space-y-6 pb-10 pt-1">
        <InsetGroupedList>
          <div className="flex items-center gap-4 p-4">
            <Avatar name={team.name} size="lg" />
            <div className="min-w-0">
              <div className="truncate text-title-3">{team.name}</div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-2">
                <RatingStars value={team.rating} size={14} showValue count={team.ratingCount} />
                <ShowUpBadge rate={team.showUpRate} />
              </div>
              <div className="text-footnote text-label-2">{team.jobsDone} jobs done · {team.crewSize} in crew</div>
            </div>
          </div>
        </InsetGroupedList>
        <NameForm initial={user.name ?? ""} />
        <InsetGroupedList header="Team">
          <ListRow icon={MapPin} iconColor="#2563EB" title="Base" value={team.baseArea} />
          <ListRow icon={Phone} iconColor="#2563EB" title="Mobile" value={formatPhone(user.phone)} />
          <ListRow icon={Languages} iconColor="#7C3AED" title="Trades" value={team.trades.map((t) => tradeById(t).nameEn).join(", ")} />
          <ListRow icon={Gavel} iconColor="#C2410C" title="My bids" chevron href="/c/bids" />
        </InsetGroupedList>
        <InsetGroupedList header="Attendance" footer="Try the face check on your own phone and see the scores. Nothing is saved.">
          <ListRow icon={ScanFace} iconColor="#0F766E" title="Test face check-in" chevron href="/c/face-lab" />
        </InsetGroupedList>
        <SignOutRow />
      </main>
    </>
  );
}
