import type { Metadata } from "next";
import { HarborApp } from "@/components/dock/HarborApp";

export const metadata: Metadata = { title: "פריקה לנמל" };

/**
 * Share intake: /add?url=…&text=… (iOS Shortcut, Android share target).
 * HarborApp reads the query, waits for sign-in, unloads the link onto the dock and
 * offers to stow it in a crate.
 */
export default function AddPage() {
  return <HarborApp />;
}
