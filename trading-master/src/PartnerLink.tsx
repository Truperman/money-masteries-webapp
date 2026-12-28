import type { ReactNode } from "react";
import { AFFILIATE_REL, AFFILIATE_TARGET, pendingPartnerLabel, resolvePartnerLink } from "./affiliateLinks";
import { useLang } from "./lang";
import { useStore } from "./store";

/**
 * Every partner button in the app. A configured link opens only that URL, in a new tab,
 * with rel="noopener noreferrer sponsored". An unconfigured one is a non-navigating badge
 * that says the official Money Masteries partner link is activating. It never falls back
 * to a generic signup page.
 */
export function PartnerLink({ linkKey, children, className = "btn btn-ghost" }: { linkKey: string; children: ReactNode; className?: string }) {
  const { state } = useStore();
  const lang = useLang();
  const link = resolvePartnerLink(linkKey, state.links);
  if (link.configured && link.url) {
    return (
      <a className={`${className} partner-link`} href={link.url} target={AFFILIATE_TARGET} rel={AFFILIATE_REL} data-partner={linkKey} data-partner-state="ready">
        {children} <span aria-hidden="true">↗</span>
      </a>
    );
  }
  return (
    <span className={`${className} partner-pending`} role="note" aria-disabled="true" data-partner={linkKey} data-partner-state="pending">
      <span className="partner-name">{children}</span>
      <small>{pendingPartnerLabel(lang)}</small>
    </span>
  );
}
