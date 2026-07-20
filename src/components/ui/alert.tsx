import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const alertVariants = cva(
  "rounded-md border px-4 py-3 text-sm [&_svg]:size-4 [&_svg]:shrink-0 flex gap-2.5 items-start",
  {
    variants: {
      variant: {
        info: "border-[var(--color-info)] bg-[var(--color-info)]/10 text-[#bfdbfe]",
        error:
          "border-destructive bg-destructive/10 text-[#fecaca]",
        warning:
          "border-[var(--color-warning)] bg-[var(--color-warning)]/10 text-[#fde68a]",
      },
    },
    defaultVariants: { variant: "info" },
  },
);

export interface AlertProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof alertVariants> {}

const Alert = React.forwardRef<HTMLDivElement, AlertProps>(
  ({ className, variant, role = "alert", ...props }, ref) => (
    <div
      ref={ref}
      role={role}
      className={cn(alertVariants({ variant }), className)}
      {...props}
    />
  ),
);
Alert.displayName = "Alert";

export { Alert, alertVariants };
