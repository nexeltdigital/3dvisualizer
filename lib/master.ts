import { staff } from "@/auth";
import { control, ensure, type Company } from "./tenant";
import { permissions, type Access } from "./permissions";

export async function masterActor() {
  const actor = await staff();
  ensure(actor?.platformRole === "SUPER_ADMIN", "Super Admin required", 403);
  return actor;
}
export function managementAccess(id: string): Access {
  return { id, role: "Platform Super Admin", permissions, master: true };
}
export async function masterAccess(c: Company, action: string) {
  const actor = await masterActor();
  await control.platformEvent.create({
    data: {
      tenantId: c.id,
      actorId: actor.id,
      action: "Master access",
      detail: action.slice(0, 100),
    },
  });
  return managementAccess(actor.id);
}
