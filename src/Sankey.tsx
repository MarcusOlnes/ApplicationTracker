import { useMemo } from "react";
import { ResponsiveSankey } from "@nivo/sankey";
import type { JobApplication } from "./types";
import { computeSankeyData } from "./stats";

// Validated categorical palette (dataviz six-checks, light surface): every
// node is direct-labeled, so identity never rests on color alone.
const NODE_COLORS: Record<string, string> = {
  Applied: "#3b82f6",
  Screening: "#0891b2",
  Interview: "#8b5cf6",
  Offer: "#d97706",
  Accepted: "#16a34a",
  Declined: "#c026d3",
  Rejected: "#dc2626",
  Ghosted: "#5c86c5",
  Withdrawn: "#c2410c",
};

export default function Sankey({ applications }: { applications: JobApplication[] }) {
  const data = useMemo(() => computeSankeyData(applications), [applications]);

  if (data.links.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
        Flows appear once an application moves between stages, e.g. Applied → Interview.
      </div>
    );
  }

  return (
    <div
      className="h-80 rounded-xl border border-slate-200 bg-white p-4"
      role="img"
      aria-label="Sankey diagram of how applications flow between stages"
    >
      <ResponsiveSankey
        data={data}
        // Justify pins dead-end stages (Ghosted, Rejected, …) to the right
        // edge instead of floating mid-flow where wide bands cross them.
        align="justify"
        sort="input"
        animate={false}
        margin={{ top: 8, right: 8, bottom: 8, left: 8 }}
        colors={(node) => NODE_COLORS[node.id] ?? "#475569"}
        nodeThickness={12}
        nodeSpacing={16}
        nodeBorderRadius={2}
        nodeBorderWidth={0}
        linkOpacity={0.3}
        linkHoverOpacity={0.55}
        labelPadding={10}
        labelTextColor="#334155"
        theme={{ text: { fontSize: 12, fill: "#334155" } }}
      />
    </div>
  );
}
