"use client"

import { Toggle as TogglePrimitive } from "@base-ui/react/toggle"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const toggleVariants = cva(
  "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[3px] border-2 border-ink/35 text-sm font-semibold whitespace-nowrap transition-colors hover:border-ink disabled:pointer-events-none disabled:opacity-50 data-pressed:border-ink data-pressed:bg-ink data-pressed:text-sheet",
  {
    variants: {
      variant: { default: "", outline: "" },
      size: { default: "h-11 min-w-11 px-3", sm: "h-11 min-w-11 px-2", lg: "h-12 min-w-12 px-4" },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
)

function Toggle({ className, variant, size, ...props }: TogglePrimitive.Props & VariantProps<typeof toggleVariants>) {
  return <TogglePrimitive data-slot="toggle" className={cn(toggleVariants({ variant, size, className }))} {...props} />
}

export { Toggle, toggleVariants }
