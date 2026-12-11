import { NotificationList } from "@/components/shells/notification-list";
import { LargeTitleNav } from "@/components/ui/large-title-nav";
import { requireBuilder } from "@/lib/auth/guards";
import { listNotifications } from "@/lib/data/notifications";

export const metadata = { title: "Notifications" };

export default async function BuilderNotifications() {
  const { user } = await requireBuilder();
  const items = await listNotifications(user.id);
  return (
    <>
      <LargeTitleNav title="Notifications" back={{ href: "/b", label: "Home" }} containerClassName="max-w-2xl" />
      <main className="gutter mx-auto w-full max-w-2xl pb-10 pt-1">
        <NotificationList items={items} />
      </main>
    </>
  );
}
