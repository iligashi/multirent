import StatusBadge from '@/components/app/StatusBadge';

/** A status from the API in its MultiRent tone (see components/app/StatusBadge). */
export default function AdminBadge({ status, className }: { status: string; className?: string }) {
  return <StatusBadge status={status} className={className} />;
}
