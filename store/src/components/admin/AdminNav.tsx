"use client";

import { BookOpen, Crown, Gauge, Layers, MessageSquare, Receipt, Settings, Tag, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/admin", label: "Dashboard", icon: Gauge },
  { href: "/admin/books", label: "Books", icon: BookOpen },
  { href: "/admin/bundles", label: "Bundles", icon: Layers },
  { href: "/admin/discounts", label: "Discount codes", icon: Tag },
  { href: "/admin/orders", label: "Orders", icon: Receipt },
  { href: "/admin/customers", label: "Customers", icon: Users },
  { href: "/admin/subscriptions", label: "Memberships", icon: Crown },
  { href: "/admin/reviews", label: "Reviews", icon: MessageSquare },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="flex gap-1 overflow-x-auto lg:flex-col">
      {NAV.map((n) => {
        const active = n.href === "/admin" ? pathname === "/admin" : pathname.startsWith(n.href);
        return (
          <Link
            key={n.href}
            href={n.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex shrink-0 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition",
              active ? "bg-gold text-on-gold" : "text-muted hover:bg-surface hover:text-ink",
            )}
          >
            <n.icon className="h-4 w-4" aria-hidden /> {n.label}
          </Link>
        );
      })}
    </nav>
  );
}
