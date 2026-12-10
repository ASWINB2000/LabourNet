import "server-only";
import { db } from "@/lib/db";
import { UserError } from "@/lib/errors";
import type { Company, Site } from "@/lib/types";
import type { CompanyInput, SiteInput } from "@/lib/validation";
import { toSite } from "./mappers";

export interface CompanyView extends Company {
  gstin: string | null;
  ownerName: string | null;
  phone: string;
  sites: Site[];
}

/** The builder's own company (one per builder in the MVP). */
export async function getCompanyForUser(userId: string): Promise<CompanyView | null> {
  const row = await db.company.findFirst({
    where: { ownerId: userId },
    orderBy: { createdAt: "asc" },
    include: { sites: { orderBy: { createdAt: "asc" } }, owner: { select: { name: true, phone: true } } },
  });
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    city: row.city,
    rating: row.rating,
    verified: row.verified,
    gstin: row.gstin,
    ownerName: row.owner.name,
    phone: row.owner.phone,
    sites: row.sites.map(toSite),
  };
}

export async function createCompany(userId: string, input: CompanyInput): Promise<{ companyId: string; siteId: string }> {
  const existing = await db.company.findFirst({ where: { ownerId: userId }, select: { id: true } });
  return db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { name: input.ownerName } });
    const company = existing
      ? await tx.company.update({ where: { id: existing.id }, data: { name: input.name, gstin: input.gstin ?? null } })
      : await tx.company.create({ data: { ownerId: userId, name: input.name, gstin: input.gstin } });
    const site = await tx.site.create({
      data: { companyId: company.id, name: input.site.name, area: input.site.area, address: input.site.address, lat: input.site.lat, lng: input.site.lng, radiusM: input.site.radiusM },
    });
    return { companyId: company.id, siteId: site.id };
  });
}

export async function addSite(userId: string, input: SiteInput): Promise<Site> {
  const company = await db.company.findFirst({ where: { ownerId: userId }, select: { id: true } });
  if (!company) throw new UserError("Set up your company first.");
  const site = await db.site.create({
    data: { companyId: company.id, name: input.name, area: input.area, address: input.address, lat: input.lat, lng: input.lng, radiusM: input.radiusM },
  });
  return toSite(site);
}

export async function updateProfileName(userId: string, name: string) {
  await db.user.update({ where: { id: userId }, data: { name } });
}
