import { cn } from "./cn";
export function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("min-w-0 rounded-2xl border border-white/5 bg-graphite/70 p-4 sm:p-5", className)}>{children}</div>;
}
export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between sm:gap-4">
      <div className="min-w-0">
        <h1 className="font-display text-3xl uppercase leading-none tracking-wide sm:text-4xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-smoke">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2 [&>*]:flex-1 sm:[&>*]:flex-none">{actions}</div>}
    </div>
  );
}
export function EmptyState({ title, text, action }: { title: string; text?: string; action?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-steel px-6 py-12 text-center">
      <p className="font-semibold text-bone">{title}</p>
      {text && <p className="mx-auto mt-1 max-w-md text-sm text-smoke">{text}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-xl bg-steel/60", className)} />;
}
