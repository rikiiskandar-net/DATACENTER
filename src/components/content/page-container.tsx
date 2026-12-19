import type { ReactNode } from "react";

type PageContainerProps = {
  children: ReactNode;
  className?: string;
};

export function PageContainer({ children, className }: PageContainerProps) {
  return (
    <main className={["content", className].filter(Boolean).join(" ")}>
      {children}
    </main>
  );
}
