import type { ReactNode } from "react";
import { cn } from "./cn";

export function Container({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("mx-auto w-full max-w-page px-4 sm:px-6 lg:px-8", className)}>{children}</div>;
}

export function Section({ title, action, muted, children }: { title?: string; action?: ReactNode; muted?: boolean; children: ReactNode }) {
  return (
    <section className={cn("py-12 md:py-20", muted && "border-y bg-muted")}>
      <Container>
        {(title || action) && (
          <div className="mb-6 flex flex-wrap items-baseline justify-between gap-3">
            {title && <h2 className="text-h2 font-semibold">{title}</h2>}
            {action}
          </div>
        )}
        {children}
      </Container>
    </section>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 border-b pb-6">
      <div className="max-w-reading">
        <h1 className="text-h1 font-semibold">{title}</h1>
        {description && <p className="mt-2 text-muted-foreground">{description}</p>}
      </div>
      {actions}
    </header>
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("rounded-card border bg-card p-5 text-card-foreground md:p-6", className)}>{children}</div>;
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <Card className="py-10">
      <p className="text-h3 font-semibold">{title}</p>
      {description && <p className="mt-1 max-w-reading text-small text-muted-foreground">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </Card>
  );
}

export function Facts({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="text-small">
      {items.map((i) => (
        <div key={i.label} className="grid gap-1 border-t py-3 sm:grid-cols-[10rem_1fr] sm:gap-4">
          <dt className="text-muted-foreground">{i.label}</dt>
          <dd>{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}
