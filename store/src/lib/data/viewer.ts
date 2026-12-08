import "server-only";
import { cache } from "react";
import { getUser } from "@/lib/auth";
import { getEntitlements, getSubscription, isSubscriptionActive } from "@/lib/data/library";

/** What the current visitor owns — used to show "In your library" instead of "Add to cart". */
export const getViewerLibrary = cache(async () => {
  const user = await getUser();
  if (!user) return { userId: null as string | null, owned: new Set<string>(), isMember: false };
  const [ents, sub] = await Promise.all([getEntitlements(user.id), getSubscription(user.id)]);
  return { userId: user.id, owned: new Set(ents.map((e) => e.book_id)), isMember: sub ? isSubscriptionActive(sub) : false };
});
