import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { DeskFileView } from "./desk-file";

/** The file id comes from the address, so the page renders on request, inside a loading boundary. */
export default function DeskFilePage() {
  return (
    <Suspense fallback={<Loading />}>
      <DeskFileView />
    </Suspense>
  );
}
