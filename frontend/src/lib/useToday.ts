import { useEffect, useState } from "react";
import { localDay } from "@/lib/dates";

/** The day on the browser's clock, also on a page that stays open past midnight. */
export const useToday = () => {
  const [today, setToday] = useState(() => localDay(new Date()));

  useEffect(() => {
    const timer = setInterval(() => setToday(localDay(new Date())), 30_000);
    return () => clearInterval(timer);
  }, []);

  return today;
};
