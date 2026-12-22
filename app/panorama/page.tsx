import Panorama from "@/components/Panorama";
import { catalog } from "@/lib/db";
export const dynamic = "force-dynamic";
export default async function PanoramaPage() {
  const { products, config } = await catalog();
  return <Panorama products={products} config={config} />;
}
