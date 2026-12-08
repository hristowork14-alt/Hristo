import { ArrowUpRight } from "lucide-react";
import { TLink } from "@/components/motion/PageTurn";
import { cn } from "@/lib/utils";

export function SectionHeading({
  eyebrow,
  title,
  intro,
  link,
  className,
  align = "left",
}: {
  eyebrow?: string;
  title: React.ReactNode;
  intro?: React.ReactNode;
  link?: { href: string; label: string };
  className?: string;
  align?: "left" | "center";
}) {
  return (
    <div className={cn("flex flex-col gap-6 md:flex-row md:items-end md:justify-between", align === "center" && "items-center text-center md:flex-col md:items-center", className)} data-reveal>
      <div className={cn("max-w-3xl", align === "center" && "mx-auto")}>
        {eyebrow ? <span className="eyebrow">{eyebrow}</span> : null}
        <h2 className="h-section mt-5 text-ink">{title}</h2>
        {intro ? <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted md:text-lg">{intro}</p> : null}
      </div>
      {link ? (
        <TLink href={link.href} className="btn btn-ghost shrink-0 self-start md:self-auto" data-cursor="Open">
          {link.label} <ArrowUpRight className="h-4 w-4" aria-hidden />
        </TLink>
      ) : null}
    </div>
  );
}
