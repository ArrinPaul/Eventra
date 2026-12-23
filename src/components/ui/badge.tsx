import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/core/utils/utils"

const badgeVariants = cva(
  "inline-flex items-center gap-1 whitespace-nowrap rounded-xs px-2 py-0.5 text-xs font-medium",
  {
    variants: {
      variant: {
        default: "bg-notion-primary text-notion-on-primary",
        secondary: "bg-notion-sunken text-notion-ink-secondary",
        outline: "border border-notion-hairline bg-transparent text-notion-ink-secondary",
        destructive: "bg-data-negative-soft text-data-negative",
        success: "bg-data-positive-soft text-data-positive",
        warning: "bg-data-warning-soft text-data-warning",
        sticker: "bg-brand-soft text-brand",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  )
}

export { Badge, badgeVariants }
