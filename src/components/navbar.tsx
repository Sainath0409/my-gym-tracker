"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarRange,
  Dumbbell,
  LayoutDashboard,
  Moon,
  PlusCircle,
  Sun,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useThemePreference } from "@/lib/use-preferences";

export function Navbar() {
  const pathname = usePathname();
  const [dark, toggleTheme] = useThemePreference();

  return (
    <>
      <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 sm:h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2.5 font-semibold">
              <span className="flex size-9 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-xs">
                <Dumbbell className="size-5" />
              </span>
              <div className="leading-tight">
                <span className="block text-base font-bold tracking-tight">
                  IronLog
                </span>
                <span className="hidden text-[11px] font-normal text-muted-foreground sm:block">
                  Personal Gym Tracker
                </span>
              </div>
            </Link>

            <nav className="hidden items-center gap-1 sm:flex">
              <Link
                href="/"
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                  pathname === "/"
                    ? "bg-secondary text-foreground"
                    : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                )}
              >
                <LayoutDashboard className="size-4" />
                Dashboard
              </Link>
              <Link
                href="/planner"
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                  pathname.startsWith("/planner")
                    ? "bg-secondary text-foreground"
                    : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                )}
              >
                <CalendarRange className="size-4" />
                Split &amp; Planner
              </Link>
              <Link
                href="/log"
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                  pathname.startsWith("/log")
                    ? "bg-secondary text-foreground"
                    : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                )}
              >
                <PlusCircle className="size-4" />
                Log Workout
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
            >
              {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </Button>
            <Button
              asChild
              size="sm"
              className="hidden bg-emerald-600 text-white hover:bg-emerald-700 sm:inline-flex"
            >
              <Link href="/log">
                <PlusCircle className="size-4" />
                <span>Log Today</span>
              </Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Mobile Fixed Bottom Navigation Bar (thumb-friendly for phone usage) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-50 border-t bg-background/95 backdrop-blur-md sm:hidden"
      >
        <div className="grid h-16 grid-cols-3 items-center px-2 pb-safe">
          <Link
            href="/"
            className={cn(
              "flex flex-col items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-medium transition-colors",
              pathname === "/"
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-muted-foreground"
            )}
          >
            <LayoutDashboard className="size-5" />
            <span>Dashboard</span>
          </Link>

          <Link
            href="/planner"
            className={cn(
              "flex flex-col items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-medium transition-colors",
              pathname.startsWith("/planner")
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-muted-foreground"
            )}
          >
            <CalendarRange className="size-5" />
            <span>Planner</span>
          </Link>

          <Link
            href="/log"
            className={cn(
              "flex flex-col items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition-colors",
              pathname.startsWith("/log")
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-emerald-600/90 dark:text-emerald-400/90"
            )}
          >
            <PlusCircle className="size-5" />
            <span>Log Today</span>
          </Link>
        </div>
      </nav>
    </>
  );
}
