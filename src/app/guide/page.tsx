import type { Metadata } from "next";
import { Guide } from "@/components/guide";
import { APP_NAME } from "@/lib/config";
export const metadata: Metadata = {
  title: "Guide & what's new · " + APP_NAME,
  description:
    "Learn to record spending, plan bills and keep encrypted backups, step by step. Version history included.",
};
export default function GuidePage() {
  return <Guide />;
}
