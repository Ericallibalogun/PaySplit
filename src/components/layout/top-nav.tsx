"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Bell, ChevronDown, LogOut, Menu, Search, Settings, ShieldCheck, X } from "lucide-react";
import { Avatar, Logo } from "@/components/ui";
import { cn } from "@/lib/utils";
import { signOut } from "@/features/auth/actions";

const links = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/transactions", label: "Transactions" },
  { href: "/destination", label: "Destination" },
  { href: "/split-rules", label: "Split Rules" },
] as const;

export function TopNav({ firstName, fullName, unread }: { firstName: string; fullName: string; unread: number }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="sticky top-0 z-40 border-b border-gray-100 bg-surface/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-4 px-4 lg:px-8">
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="rounded-lg p-2 text-gray-700 hover:bg-gray-100 md:hidden"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label="Open menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
          <Logo href="/dashboard" />
        </div>

        <nav className="hidden h-full items-stretch gap-8 md:flex" aria-label="Main">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={isActive(l.href) ? "page" : undefined}
              className={cn(
                "flex items-center border-b-2 text-sm font-medium transition-colors",
                isActive(l.href) ? "border-brand-500 text-ink" : "border-transparent text-gray-700 hover:text-ink",
              )}
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link href="/transactions" aria-label="Search transactions" className="hidden size-9 items-center justify-center rounded-full border border-gray-150 text-gray-800 hover:bg-gray-50 sm:flex">
            <Search className="size-4" />
          </Link>
          <Link href="/notifications" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`} className="relative flex size-9 items-center justify-center rounded-full border border-gray-150 text-gray-800 hover:bg-gray-50">
            <Bell className="size-4" />
            {unread > 0 ? <span className="absolute top-1.5 right-2 size-2 rounded-full bg-danger ring-2 ring-white" /> : null}
          </Link>
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              className="flex h-9 items-center gap-2 rounded-full border border-gray-150 pr-3 pl-1 text-sm font-medium hover:bg-gray-50"
            >
              <Avatar name={fullName} className="size-7 text-[11px]" color="#1F6493" />
              {firstName}
              <ChevronDown className="size-4 text-gray-600" />
            </button>
            {menuOpen ? (
              <div role="menu" className="absolute right-0 mt-2 w-56 rounded-xl border border-gray-100 bg-surface p-1.5 shadow-lg">
                <MenuLink href="/settings" icon={<Settings className="size-4" />} onSelect={() => setMenuOpen(false)}>
                  Profile &amp; settings
                </MenuLink>
                <MenuLink href="/settings#security" icon={<ShieldCheck className="size-4" />} onSelect={() => setMenuOpen(false)}>
                  Security
                </MenuLink>
                <div className="my-1 h-px bg-gray-100" />
                <form action={signOut}>
                  <button type="submit" role="menuitem" className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-danger hover:bg-gray-50">
                    <LogOut className="size-4" />
                    Log out
                  </button>
                </form>
              </div>
            ) : null}
          </div>
        </div>
      </div>
      {mobileOpen ? (
        <nav className="border-t border-gray-100 px-4 py-2 md:hidden" aria-label="Main mobile">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setMobileOpen(false)}
              className={cn("block rounded-lg px-3 py-2.5 text-sm font-medium", isActive(l.href) ? "bg-brand-50 text-brand-700" : "text-gray-800")}
            >
              {l.label}
            </Link>
          ))}
        </nav>
      ) : null}
    </header>
  );
}

function MenuLink({ href, icon, children, onSelect }: { href: string; icon: React.ReactNode; children: React.ReactNode; onSelect: () => void }) {
  return (
    <Link href={href} role="menuitem" onClick={onSelect} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-gray-850 hover:bg-gray-50">
      {icon}
      {children}
    </Link>
  );
}
