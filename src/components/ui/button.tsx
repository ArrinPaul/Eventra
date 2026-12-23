import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/core/utils/utils"

const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-body-sm font-medium",
    "transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.98]",
    // Keyboard focus gets a visible ring; pointer focus does not.
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
    // Disabled reads as disabled, and stops responding to the pointer.
    "disabled:pointer-events-none disabled:opacity-45",
    // Async states: callers pass data-loading to freeze interaction.
    "data-[loading=true]:pointer-events-none data-[loading=true]:opacity-70",
    "[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  ].join(" "),
  {
    variants: {
      variant: {
        default: "bg-notion-primary text-notion-on-primary hover:bg-notion-primary-active",
        primary: "bg-notion-primary text-notion-on-primary hover:bg-notion-primary-active",
        secondary: "bg-notion-sunken text-notion-ink hover:bg-accent",
        utility: "bg-notion-sunken text-notion-ink hover:bg-accent",
        soft: "bg-notion-sunken text-notion-ink hover:bg-accent",
        outline: "border border-input bg-card text-notion-ink hover:bg-accent",
        ghost: "text-notion-ink-secondary hover:bg-accent hover:text-notion-ink",
        link: "text-notion-ink underline underline-offset-4 decoration-input hover:decoration-notion-ink",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
      },
      size: {
        default: "h-9 px-4",
        sm: "h-8 px-3 text-caption",
        lg: "h-11 px-5",
        icon: "h-9 w-9 p-0",
        pill: "h-8 px-3 text-caption",
        xl: "h-12 px-6 text-body-md",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
  VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
