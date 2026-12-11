import { Card, LinkButton } from "@/components/ui";
import { EmptyState } from "@/components/feedback";

export default function NotFound() {
  return (
    <Card className="mx-auto my-10 max-w-xl">
      <EmptyState title="We couldn't find that" description="It may have been deleted or the link is wrong." action={<LinkButton href="/dashboard" size="sm">Back to dashboard</LinkButton>} />
    </Card>
  );
}
