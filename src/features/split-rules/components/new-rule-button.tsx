import { Plus } from "lucide-react";
import { LinkButton } from "@/components/ui";

/** "+ Add New Rule" opens the Create Split Rule modal via ?new=1 so it also works as a deep link. */
export function NewRuleButton() {
  return (
    <LinkButton href="/split-rules?new=1" scroll={false} icon={<Plus className="size-4" />}>
      Add New Rule
    </LinkButton>
  );
}
