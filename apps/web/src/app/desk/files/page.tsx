import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { AllFiles } from "./all-files";

/** Every file sent to the officer's branch or office. */
export default function AllFilesPage() {
  return (
    <Suspense fallback={<Loading />}>
      <AllFiles />
    </Suspense>
  );
}
