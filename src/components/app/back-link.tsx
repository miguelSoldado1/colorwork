import { Link, useCanGoBack, useRouter } from "@tanstack/react-router";
import ArrowLeft from "@/assets/icons/arrow-left.svg?react";

interface BackLinkProps {
  className?: string;
}

export function BackLink({ className }: BackLinkProps) {
  const router = useRouter();
  const canGoBack = useCanGoBack();

  function handleGoBack(event: React.MouseEvent<HTMLAnchorElement>) {
    if (canGoBack) {
      event.preventDefault();
      router.history.back();
    }
  }

  return (
    <Link
      className={`-mx-1 inline-flex min-h-11 w-fit items-center gap-1.5 rounded px-1 text-muted-foreground text-xs transition-colors duration-200 ease-out hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 ${className ?? ""}`}
      onClick={handleGoBack}
      to="/"
    >
      <ArrowLeft aria-hidden height={12} width={12} />
      Go back
    </Link>
  );
}
