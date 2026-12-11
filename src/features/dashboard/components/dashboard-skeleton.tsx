import { CardGridSkeleton, ListSkeleton } from "@/components/feedback";
import { Card, Skeleton } from "@/components/ui";

export function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
      <div className="hero-gradient -mt-6 ml-[calc(50%-50vw)] h-[220px] w-screen px-[max(1rem,calc(50vw-648px))] pt-10 lg:-mt-8">
        <Skeleton className="h-8 w-64 bg-white/10" />
        <Skeleton className="mt-3 h-4 w-40 bg-white/10" />
      </div>
      <CardGridSkeleton />
      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <Card className="p-5"><Skeleton className="h-64 w-full" /></Card>
        <Card className="p-5"><Skeleton className="mx-auto size-44 rounded-full" /></Card>
      </div>
      <Card><ListSkeleton rows={4} /></Card>
    </div>
  );
}
