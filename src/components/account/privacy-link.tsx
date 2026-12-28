import { Link } from "@tanstack/react-router";

interface PrivacyLinkProps {
  tabIndex?: number;
}

export function PrivacyLink({ tabIndex }: PrivacyLinkProps) {
  return (
    <Link
      className="rounded-sm underline decoration-border underline-offset-4 transition-colors duration-200 ease-out hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"
      tabIndex={tabIndex}
      to="/privacy"
    >
      Privacy
    </Link>
  );
}
