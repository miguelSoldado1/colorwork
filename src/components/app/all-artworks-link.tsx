import { Link } from "@tanstack/react-router";
import ArrowLeft from "@/assets/icons/arrow-left.svg?react";

interface AllArtworksLinkProps {
  className?: string;
}

export function AllArtworksLink({ className }: AllArtworksLinkProps) {
  return (
    <Link
      className={`-mx-1 inline-flex min-h-11 w-fit items-center gap-1.5 rounded px-1 text-[10px] text-muted-foreground uppercase tracking-[0.24em] transition-colors duration-200 ease-out hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 ${className ?? ""}`}
      to="/"
    >
      <ArrowLeft aria-hidden height={13} width={13} />
      All artworks
    </Link>
  );
}
