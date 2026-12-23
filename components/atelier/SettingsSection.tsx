import { ChevronDown, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export function SettingsSection({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
}) {
  return (
    <details
      className="studioSection"
      onToggle={({ currentTarget: section }) => {
        if (!section.open) return;
        // Keep the heading visible when a long section opens in the mobile sheet.
        const panel = section.closest(".asettings");
        if (!panel) return;
        const bounds = section.getBoundingClientRect();
        const viewport = panel.getBoundingClientRect();
        const overflow = bounds.bottom - viewport.bottom + 12;
        if (overflow > 0)
          panel.scrollTop += Math.max(
            0,
            Math.min(overflow, bounds.top - viewport.top - 8),
          );
      }}
    >
      <summary>
        <Icon aria-hidden="true" />
        {title}
        <ChevronDown className="studioChevron" aria-hidden="true" />
      </summary>
      <div className="studioSectionBody">{children}</div>
    </details>
  );
}
