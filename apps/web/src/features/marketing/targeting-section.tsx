"use client";
import { Skeleton } from "@ctv/ui";
import dynamic from "next/dynamic";
/** The map data is 98 KB, so it loads apart from the rest of the page. */
const TargetingDemo = dynamic(() => import("./targeting-demo"), {
  ssr: false,
  loading: () => <Skeleton className="h-[27rem]" />,
});
export const TargetingSection = () => <TargetingDemo />;
