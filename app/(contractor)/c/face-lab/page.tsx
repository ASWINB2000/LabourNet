import { requireContractor } from "@/lib/auth/guards";
import { FaceLab } from "@/components/contractor/face-lab";

export const metadata = { title: "Face check test" };
export const dynamic = "force-dynamic";

export default async function FaceLabPage() {
  await requireContractor();
  return <FaceLab threshold={Number(process.env.FACE_MATCH_THRESHOLD) > 0 ? Number(process.env.FACE_MATCH_THRESHOLD) : undefined} />;
}
