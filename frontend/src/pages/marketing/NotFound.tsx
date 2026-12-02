import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-[640px] flex-col items-center justify-center px-5 text-center">
      <p className="label-caps">404</p>
      <h1 className="mt-3 text-[30px] font-semibold tracking-[-0.03em] text-ink sm:text-[38px]">This page does not exist.</h1>
      <p className="mt-3 max-w-sm text-[13.5px] leading-6 text-muted">
        The link may be outdated, or the record may have been archived or deleted from the workspace.
      </p>
      <div className="mt-6 flex gap-2">
        <Link to="/">
          <Button variant="secondary"><ArrowLeft className="h-4 w-4" /> Back to site</Button>
        </Link>
        <Link to="/app/dashboard">
          <Button variant="primary">Go to dashboard</Button>
        </Link>
      </div>
    </div>
  );
}
