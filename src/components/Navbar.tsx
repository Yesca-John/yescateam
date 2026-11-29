"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { CURRENT_CAMP } from "@/lib/camps/current";
import { InkImage } from "@/components/site/InkLogo";

const NAV_LINKS = [
  { href: "/about", label: "About" },
  { href: "/#registration", label: "Registration" },
  { href: "/photo", label: "Photos" },
  { href: "/contact", label: "Contact" },
];

export function Navbar() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (pathname.startsWith("/admin") || pathname.startsWith("/studio"))
    return null;

  return (
    <>
      <header
        className={`site-font fixed inset-x-0 top-0 z-50 transition-[background-color,box-shadow,border-color] duration-300 ${
          scrolled || open || pathname !== "/"
            ? "border-b border-[var(--line)] bg-[#fbf8f3]/85 shadow-[0_8px_30px_-20px_rgba(90,50,30,0.35)] backdrop-blur-md"
            : "border-b border-transparent bg-transparent"
        }`}
      >
        <nav
          aria-label="Main"
          className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8"
        >
          <Link
            href="/"
            className="flex min-h-11 items-center gap-3 rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--ink)]"
          >
            <InkImage src="/images/logo.png" label="" className="size-9" />
            <span className="text-sm font-bold tracking-[0.14em] text-[var(--text-strong)]">
              YESCA TEAM
            </span>
          </Link>

          <div className="hidden items-center gap-8 md:flex">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-sm font-medium text-[var(--text)] transition-colors hover:text-[var(--ink)]"
              >
                {link.label}
              </Link>
            ))}
            <Link
              href="/register"
              className="inline-flex min-h-10 items-center rounded-full bg-[var(--text-strong)] px-5 text-sm font-medium text-white transition hover:bg-black focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--ink)]"
            >
              Register for {CURRENT_CAMP.id}
            </Link>
          </div>

          <button
            ref={toggle}
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            className="inline-flex size-11 items-center justify-center rounded-full text-[var(--text-strong)] hover:bg-black/5 md:hidden"
          >
            {open ? <X className="size-6" /> : <Menu className="size-6" />}
          </button>
        </nav>

        <div
          id="mobile-menu"
          hidden={!open}
          className="border-t border-[var(--line)] bg-[#fbf8f3] px-5 pb-6 pt-2 md:hidden"
        >
          <ul className="flex flex-col">
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="flex min-h-12 items-center border-b border-[var(--line)] text-base font-medium text-[var(--text-strong)]"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
          <Link
            href="/register"
            onClick={() => setOpen(false)}
            className="mt-5 flex min-h-12 items-center justify-center rounded-full bg-[var(--text-strong)] text-base font-medium text-white"
          >
            Register for {CURRENT_CAMP.id}
          </Link>
        </div>
      </header>
      {/* Keeps page content clear of the fixed header. */}
      <div aria-hidden className="h-16" />
    </>
  );
}
