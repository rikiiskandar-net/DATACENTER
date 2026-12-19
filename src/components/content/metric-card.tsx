import type { ReactNode } from "react";
import { Card } from "@heroui/react";

type MetricCardProps = {
  label: string;
  value: string;
  note: string;
  icon: ReactNode;
};

export function MetricCard({ label, value, note, icon }: MetricCardProps) {
  return (
    <Card className="dc-card dc-metric-card">
      <Card.Content className="dc-metric-content">
        <div className="metric-top">
          <span>{label}</span>
          <span className="metric-icon">{icon}</span>
        </div>
        <div className="metric-value">{value}</div>
        <div className="metric-foot">{note}</div>
      </Card.Content>
    </Card>
  );
}
