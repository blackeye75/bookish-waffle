"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { saveTimezone } from "./settings/actions";

/** Saves the browser's timezone when it differs from the stored one, then refreshes dates on screen. */
export function TimezoneSync({ saved }: { saved: string | null }) {
  const router = useRouter();
  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!tz || tz === saved) return;
    saveTimezone(tz).then((r) => {
      if (!r.error) router.refresh();
    });
  }, [saved, router]);
  return null;
}
