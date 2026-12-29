import type { ReactNode } from "react";
export const AppShell = ({ title, children }: { title?: string; children: ReactNode }) => <div className="min-h-dvh px-3 text-foreground"><h1 className="py-3 font-bold">{title}</h1>{children}</div>;
