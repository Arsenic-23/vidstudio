import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "outline" | "ghost" | "destructive" | "secondary";
  size?: "default" | "sm" | "lg" | "icon";
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", ...props }, ref) => {
    const variants = {
      default: "bg-primary text-primary-foreground border border-primary/20 hover:bg-primary/95 shadow-[0_1px_2px_rgba(99,102,241,0.2),inset_0_1px_0_rgba(255,255,255,0.1)] hover:shadow-[0_4px_16px_rgba(99,102,241,0.3)] transition-all duration-200 active:scale-[0.98]",
      outline: "border border-border/50 bg-secondary/10 text-muted-foreground hover:text-foreground hover:bg-secondary/30 hover:border-border/80 transition-all duration-200 active:scale-[0.98]",
      ghost: "text-muted-foreground hover:bg-secondary/20 hover:text-foreground transition-colors duration-150",
      destructive: "bg-destructive/10 border border-destructive/15 text-destructive hover:bg-destructive/20 hover:border-destructive/30 transition-all duration-200 active:scale-[0.98]",
      secondary: "bg-secondary/40 border border-border/55 text-foreground hover:bg-secondary/70 hover:border-border/80 transition-all duration-200 active:scale-[0.98]",
    };

    const sizes = {
      default: "h-10 px-4 py-2 text-sm",
      sm: "h-8 px-3 text-xs",
      lg: "h-12 px-6 text-sm",
      icon: "h-10 w-10",
    };

    return (
      <button
        className={cn(
          "inline-flex items-center justify-center rounded-lg font-medium transition-colors",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500",
          "disabled:pointer-events-none disabled:opacity-50",
          variants[variant],
          sizes[size],
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button };
