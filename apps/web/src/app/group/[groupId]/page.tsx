import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { GroupDetail } from "./group-detail";

/** The group id comes from the address, so the page renders on request, inside a loading boundary. */
export default function GroupPage() {
  return (
    <Suspense fallback={<Loading />}>
      <GroupDetail />
    </Suspense>
  );
}
