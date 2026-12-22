import { z } from "zod";
import { bodyOf } from "@/lib/administration";
import { scoped, resolveCompany, ensure, failure } from "@/lib/tenant";
import { secret, digest } from "@/lib/access";
import { month } from "@/lib/offers";
import { lock, policy, put, setting } from "@/lib/policy";
import { settings } from "@/lib/db";
import { enquirySchema } from "@/lib/validation";
import { limited } from "@/lib/rate";
import { visible, library } from "@/lib/atelier/manage";
import {
  permitted,
  checkProject,
  projectSchema,
  projectKey,
  eventNames,
  count,
  type Saved,
} from "@/lib/atelier/projects";
export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const c = await resolveCompany((await params).slug);
    ensure(c, "Unknown company", 404);
    const b = await bodyOf(req),
      action = z
        .enum(["share", "revoke", "event", "enquiry", "video"])
        .parse(b.action);
    ensure(
      !limited(
        req.headers,
        "atelier:" + c.id + action,
        action === "event" ? 320 : action === "enquiry" ? 6 : 24,
      ),
      "Please retry later",
      429,
    );
    const result = await scoped(c, async (s) => {
      const { tx, tenantId } = s;
      await lock(s);
      const p = await policy(s);
      if (action === "revoke") {
        const key = projectKey(z.string().length(64).parse(b.token));
        const v = await setting<Saved | null>(s, key, null);
        ensure(
          v && v.remove === digest(z.string().length(64).parse(b.remove)),
          "Invalid removal token",
          403,
        );
        await tx.applicationSetting.delete({
          where: { tenantId_key: { tenantId, key } },
        });
        return { removed: true };
      }
      ensure(permitted(p), "3D unavailable", 403);
      if (action === "video") {
        const width = z.number().int().positive().parse(b.width);
        ensure(
          !p.disabled.includes("animation3d") &&
            !p.disabled.includes("download") &&
            !p.plan?.watermark &&
            !(await settings(s)).watermark &&
            width <= (p.limits.pixels3d ?? 3840),
          "Video unavailable at this resolution",
          403,
        );
        const key = "3d:videos:" + month(),
          used = await setting(s, key, 0);
        ensure(
          used < (p.limits.animations3d ?? 30),
          "Monthly video allowance reached",
          409,
        );
        await put(s, key, used + 1);
        return { ok: true };
      }
      if (action === "event") {
        ensure(!p.disabled.includes("analytics"), "Analytics disabled", 403);
        const event = z.enum(eventNames).parse(b.event);
        ensure(!["Shared", "Enquiry"].includes(event), "Invalid event");
        await count(s, event);
        return { ok: true };
      }
      ensure(!p.disabled.includes(action), "Feature disabled", 403);
      const project = projectSchema.parse(b.project);
      ensure(
        visible(await library(s), p).some(
          (r) => r.slug === project.scene && r.revision === project.revision,
        ),
        "Scene unavailable",
      );
      checkProject(project, p);
      const skus = Array.from(
        new Set(
          [
            ...project.selection,
            ...project.looks.flatMap((l) => Object.values(l).map((v) => v.sku)),
          ].filter(Boolean),
        ),
      );
      const found = await tx.product.count({
        where: { tenantId, published: true, sku: { in: skus } },
      });
      ensure(found === skus.length, "One or more products are unavailable");
      if (action === "enquiry") {
        const contact = enquirySchema.parse(b.contact);
        ensure(
          b.consent === true &&
            (skus.includes(contact.sku) ||
              (!skus.length &&
                (await tx.product.count({
                  where: { tenantId, published: true, sku: contact.sku },
                })))),
          "Confirm consent and select a product",
        );
        const key = secret();
        const lead = await tx.enquiry.create({
          data: {
            ...contact,
            tenantId,
            message:
              contact.message +
              "\n3D · " +
              project.scene +
              " · " +
              project.title +
              " · " +
              skus.join(", ") +
              "\nConsent given · " +
              new Date().toISOString() +
              "\nConfiguration " +
              key,
          },
        });
        await put(s, "3d:lead:" + lead.id, { project, reference: key });
        if (!p.disabled.includes("analytics")) await count(s, "Enquiry");
        return { ok: true };
      }
      const token = secret(),
        remove = secret(),
        expires = Date.now() + (await settings(s)).retention * 86400000;
      const where = { tenantId, key: { startsWith: "3d:share:" } };
      await tx.applicationSetting.deleteMany({
        where: { ...where, value: { path: ["expires"], lte: Date.now() } },
      });
      ensure(
        (await tx.applicationSetting.count({ where })) <
          Math.min(500, p.limits.projects3d ?? 500),
        "Active design limit reached",
        409,
      );
      await put(s, projectKey(token), {
        project,
        expires,
        remove: digest(remove),
      });
      if (!p.disabled.includes("analytics")) await count(s, "Shared");
      return { token, remove, expires };
    });
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return failure(e);
  }
}
