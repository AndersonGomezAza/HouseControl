import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function ItemSkeleton() {
  return (
    <Card className="shadow-sm">
      <div className="flex items-start gap-3 px-4">
        <Skeleton className="size-9 shrink-0 rounded-lg" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-3 w-2/3" />
        </div>
        <Skeleton className="h-4 w-16" />
      </div>
    </Card>
  );
}

export function ItemSkeletonList({ count = 5 }: { count?: number }) {
  return (
    <div className="flex flex-col gap-3" aria-hidden="true">
      {Array.from({ length: count }).map((_, index) => (
        <ItemSkeleton key={index} />
      ))}
    </div>
  );
}
