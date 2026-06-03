"use client";

import React from "react";
import { useTheme } from "@/lib/ThemeContext";
import { Sun, Moon } from "lucide-react";

export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();

  return (
    <button
      onClick={toggleTheme}
      className="p-2.5 rounded-xl border border-card-border bg-card hover:bg-accent text-foreground transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-primary hover-lift cursor-pointer"
      aria-label="Toggle dark/light theme"
      id="theme-toggle"
    >
      {theme === "light" ? (
        <Moon className="w-5 h-5 text-slate-700 animate-pulse" />
      ) : (
        <Sun className="w-5 h-5 text-amber-400 animate-spin-slow" />
      )}
    </button>
  );
}
