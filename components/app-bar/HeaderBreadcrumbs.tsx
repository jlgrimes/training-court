'use client';

import { trackEvent } from '@/lib/analytics';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { ShareIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { Fragment } from "react";
import { buildBreadcrumbs } from "./breadcrumbs";
import { useToast } from "../ui/use-toast";
import Link from "next/link";
import { T, useGT } from "gt-react";

function BreadcrumbLabel({ label }: { label: string }) {
  switch (label) {
    case 'Home':
      return <T id="breadcrumbs.home">Home</T>;
    case 'Pocket':
      return <T id="breadcrumbs.pocket">Pocket</T>;
    case 'Tournaments':
      return <T id="breadcrumbs.tournaments">Tournaments</T>;
    case 'Login':
      return <T id="breadcrumbs.login">Login</T>;
    case 'PTCG':
      return <T id="breadcrumbs.ptcg">PTCG</T>;
    case 'Logs':
      return <T id="breadcrumbs.logs">Logs</T>;
    case 'Stats':
      return <T id="breadcrumbs.stats">Stats</T>;
    default:
      return <>{label}</>;
  }
}

export default function HeaderBreadcrumbs() {
  const pathname = usePathname();
  const { toast } = useToast();
  const gt = useGT();

  const breadcrumbs = buildBreadcrumbs(pathname);
  const isDeck = pathname.startsWith('/ptcg/deckbuilder/');
  if (!breadcrumbs.length) return null;

  return (
    <Breadcrumb className="hidden sm:block">
    <BreadcrumbList>
      {breadcrumbs.map(({ path, label }, idx) => (
        <Fragment key={path} >
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href={path} className={
                idx === breadcrumbs.length - 1
                  ? "max-w-[120px] overflow-hidden text-ellipsis whitespace-nowrap"
                  : undefined
                  }>
                <BreadcrumbLabel label={label} />
              </Link>
            </BreadcrumbLink>
            {idx === breadcrumbs.length - 1 && /\d/.test(pathname) && (
              <button
                type="button"
                aria-label={gt('Copy share link', { $id: 'deckbuilder.share.link' })}
                onClick={() => {
                  if (isDeck) {
                    window.dispatchEvent(new CustomEvent('ptcg:share-deck', { detail: pathname }));
                    return;
                  }
                  navigator.clipboard.writeText('https://trainingcourt.app' + pathname);
                  trackEvent('page_link_copied');
                  toast({ title: gt("Copied sharable link to clipboard!", { $id: "breadcrumbs.shareCopied" }) });
                }}
                className="mr-2 mb-1 hover:text-slate-900"
              >
                <ShareIcon className="h-4 w-4" />
              </button>
            )}
          </BreadcrumbItem>
          {(idx < breadcrumbs.length - 1) && <BreadcrumbSeparator />}
        </Fragment>
      ))}
    </BreadcrumbList>
  </Breadcrumb>
  );
}
