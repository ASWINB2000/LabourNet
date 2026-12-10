import "dotenv/config";
import sharp from "sharp";
import { db } from "@/lib/db";
import { addDays, dayToDate, istDay } from "@/lib/dates";
import { enrolFace, optOutOfFace, requestSupervisorApproval, verifyFace } from "@/lib/data/face";
import { fakeEmbedding } from "@/lib/face/fake";

// Run with `tsx --conditions react-server` after reset-db (see scripts/screenshots.mjs): sets up today's attendance
// for the "Villa floor tiling" job (Bengal Tile Works) and a no-show morning on "Bar bending, podium slab".
const url = process.env.DATABASE_URL ?? "";
if (!/_test\b/.test(url)) throw new Error("Refusing to touch a database that is not a test database");

async function main() {
const today = istDay();
const jpeg = await sharp({ create: { width: 480, height: 640, channels: 3, background: "#7c8b99" } })
  .composite([{ input: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="480" height="640"><ellipse cx="240" cy="270" rx="110" ry="140" fill="#c9a384"/><rect x="120" y="430" width="240" height="210" rx="90" fill="#d97706"/><path d="M130 200a110 100 0 0 1 220 0z" fill="#facc15"/></svg>') }])
  .jpeg({ quality: 70 })
  .toBuffer();

// --- Tiling: a job in progress, six workers, shift from early morning until late night so the time of day never matters.
const tiling = await db.job.findFirstOrThrow({ where: { title: { startsWith: "Villa floor tiling" } }, include: { site: true, engagement: { include: { team: true, crew: { include: { worker: true }, orderBy: { assignedAt: "asc" } } } } } });
await db.job.update({ where: { id: tiling.id }, data: { startDate: dayToDate(addDays(today, -1)), endDate: dayToDate(addDays(today, 5)), shiftStart: "06:00", shiftEnd: "23:59" } });
const eng = tiling.engagement!;
const lead = await db.user.findUniqueOrThrow({ where: { id: eng.team!.leadId } });
const ids = eng.crew.map((c) => c.workerId);
const fix = { lat: tiling.site.lat, lng: tiling.site.lng, accuracyM: 12, fixAgeMs: 2000 };
const photo = new File([new Uint8Array(jpeg)], "check.jpg", { type: "image/jpeg" });

// The seed has legacy GPS check-ins for today; start from a clean morning.
  await db.presenceCheck.deleteMany({ where: { engagementId: eng.id, date: dayToDate(today) } });
  // Two workers have face set up and are checked in, one waits for the supervisor, one opted out, two have no face yet.
for (const w of ids.slice(0, 3)) await enrolFace(lead.id, { workerId: w, consent: true, embedding: fakeEmbedding(w), livenessPassed: true });
await optOutOfFace(lead.id, ids[3]);
for (const w of ids.slice(0, 2)) await verifyFace(lead.id, { engagementId: eng.id, kind: "CHECK_IN", expectedWorkerId: w, embedding: fakeEmbedding(w), livenessPassed: true, ...fix }, { photo });
await requestSupervisorApproval(lead.id, { engagementId: eng.id, kind: "CHECK_IN", workerId: ids[3], ...fix }, { photo });
// Make today's rows read like a morning in the past, whatever the clock says.
await db.presenceCheck.updateMany({ where: { engagementId: eng.id, date: dayToDate(today) }, data: { at: new Date(Date.now() - 95 * 60_000) } });

// --- No-show: the podium slab crew was due hours ago and nobody has scanned in.
const slab = await db.job.findFirstOrThrow({ where: { title: { startsWith: "Bar bending" } } });
await db.job.update({ where: { id: slab.id }, data: { startDate: dayToDate(addDays(today, -1)), endDate: dayToDate(addDays(today, 6)), shiftStart: "00:00", shiftEnd: "23:59" } });

console.log(JSON.stringify({ tilingJob: tiling.id, slabJob: slab.id, engagementId: eng.id }));
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
