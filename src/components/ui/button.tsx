import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "outline";
  size?: "sm" | "md" | "lg" | "icon";
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "secondary", size = "md", ...props }, ref) => {
    const variants: Record<NonNullable<ButtonProps["variant"]>, string> = {
      primary:
        "bg-accent text-canvas hover:bg-accent-hover border border-transparent shadow-xs",
      secondary:
        "bg-surface text-text-primary border border-border-subtle hover:bg-surface-hover",
      outline:
        "bg-transparent text-text-primary border border-border-subtle hover:bg-surface-hover",
      ghost:
        "bg-transparent text-text-secondary border border-transparent hover:bg-surface-hover hover:text-text-primary",
      danger:
        "bg-danger/10 text-danger border border-danger/20 hover:bg-danger/15",
    };

    const sizes: Record<NonNullable<ButtonProps["size"]>, string> = {
      sm: "h-8 px-2.5 text-xs rounded-md gap-1.5",
      md: "h-9 px-3.5 text-sm rounded-md gap-2",
      lg: "h-10 px-4 text-sm rounded-md gap-2",
      icon: "h-8 w-8 rounded-md p-0",
    };

    return (
      <button
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center font-medium transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-strong",
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
