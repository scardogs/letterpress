"use client";

import { Check, Link2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function CopyLink() {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  return (
    <Button
      variant="outline"
      className="h-12"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(window.location.href);
          setState("copied");
        } catch {
          setState("failed");
        }
      }}
    >
      {state === "copied" ? <Check /> : <Link2 />}
      <span aria-live="polite">{state === "copied" ? "Link copied" : state === "failed" ? "Copy it from the address bar" : "Copy link"}</span>
    </Button>
  );
}
