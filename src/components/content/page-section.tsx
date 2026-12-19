import type { ReactNode } from "react";
import { Card } from "@heroui/react";

type PageSectionProps = {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
};

export function PageSection({
  title,
  description,
  action,
  children,
  className,
}: PageSectionProps) {
  return (
    <Card className={["dc-card", className].filter(Boolean).join(" ")}>
      <Card.Header className="dc-section-header">
        <div className="dc-section-heading">
          <Card.Title className="panel-title">{title}</Card.Title>
          {description ? (
            <Card.Description className="panel-subtitle">{description}</Card.Description>
          ) : null}
        </div>
        {action ? <div className="dc-section-action">{action}</div> : null}
      </Card.Header>
      <Card.Content className="dc-section-content">{children}</Card.Content>
    </Card>
  );
}
