import { useLocation } from "react-router-dom";

export type NavTab = "home" | "learn" | "explore" | "grow" | "portfolio" | "architecture";

const TABS: readonly NavTab[] = ["home", "learn", "explore", "grow", "portfolio", "architecture"];

/** The tab the current URL belongs to. The URL is the only source of truth, so nothing can disagree with it. */
export function useActiveTab(): NavTab {
  const segment = useLocation().pathname.split("/")[1]?.toLowerCase() ?? "";
  return TABS.find((tab) => tab === segment) ?? "home";
}
