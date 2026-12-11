"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui";

export function PrintButton() {
  return (
    <Button variant="outline" size="sm" icon={<Printer className="size-4" />} onClick={() => window.print()}>
      Print / Save PDF
    </Button>
  );
}
