import { tsImport } from "tsx/esm/api";
const { sweep, control } = await tsImport("../lib/tenant.ts", import.meta.url);
try {
  await sweep();
} finally {
  await control.$disconnect();
}
