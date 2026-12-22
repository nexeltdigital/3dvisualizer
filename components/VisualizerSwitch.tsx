import { Box, Image, ArrowLeftRight } from "lucide-react";
import { studioPath } from "@/lib/permissions";

export function VisualizerSwitch({
  slug,
  to,
  embedded = false,
}: {
  slug: string;
  to: "2D" | "3D";
  embedded?: boolean;
}) {
  const to3d = to === "3D";
  const href = to3d
    ? (embedded ? "/embed/" : "/v/") + slug + "/3d"
    : embedded
      ? "/embed/v/" + slug
      : studioPath(slug);
  return (
    <a
      className="visualizerSwitch"
      href={href}
      aria-label={to + " Visualizer"}
      title={"Switch to " + to + " Visualizer"}
    >
      {to3d ? <Box /> : <Image />}
      <b>
        {to}
        <span> Visualizer</span>
      </b>
      <ArrowLeftRight className="switchArrow" />
    </a>
  );
}
