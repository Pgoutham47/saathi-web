import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { SchemeVersion } from "./scheme-version";

/** The version id comes from the address, so the page renders on request, inside a loading boundary. */
export default function SchemeVersionPage() {
  return (
    <Suspense fallback={<Loading />}>
      <SchemeVersion />
    </Suspense>
  );
}
