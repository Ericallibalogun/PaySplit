"use client";

import { RotateCcw } from "lucide-react";
import { Button, Card } from "@/components/ui";
import { ErrorState } from "./states";

/** Shared body for error.tsx boundaries. */
export function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <Card className="mx-auto my-10 max-w-xl">
      <ErrorState
        title="We couldn't load this page"
        description={<>Please check your connection and try again.{error.digest ? <span className="mt-1 block text-xs text-gray-500">Error code: {error.digest}</span> : null}</>}
        action={
          <Button size="sm" onClick={reset} icon={<RotateCcw className="size-4" />}>
            Try again
          </Button>
        }
      />
    </Card>
  );
}
