import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { twMerge } from "tailwind-merge";
const buttonVariants = cva(
  "btn inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-35 focus-visible:ring-2",
  {
    variants: {
      variant: { default: "primary", outline: "outline-btn", ghost: "ghost" },
      size: { default: "standard", icon: "icon", sm: "small" },
    },
    defaultVariants: { variant: "ghost", size: "default" },
  },
);
export function Button({
  className,
  variant,
  size,
  ...props
}: React.ComponentProps<"button"> & VariantProps<typeof buttonVariants>) {
  return (
    <button
      type="button"
      className={twMerge(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}
