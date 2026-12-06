import { FileSignature, AlertTriangle } from "lucide-react";
import { getPublicOfferByToken } from "@/lib/db/queries";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { OfferResponseClient } from "@/app/offer/[token]/OfferResponseClient";
import { StatusChip } from "@/components/ui/Primitives";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function CandidateOfferResponsePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const validFormat = /^[0-9a-f]{64}$/i.test(token);

  let offer = null;
  let loadError: string | null = null;
  if (validFormat) {
    try {
      offer = await getPublicOfferByToken(token);
    } catch (err) {
      loadError = err instanceof Error ? err.message : "Database unavailable.";
    }
  }

  const isExpired = Boolean(
    offer?.expires_at && new Date(offer.expires_at).getTime() <= Date.now()
  );
  const canRespond = Boolean(offer && offer.offer_status === "sent" && !isExpired);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-navy-950">
      <PublicHeader />
      <main className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="card-surface p-6 sm:p-8">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300">
              <FileSignature className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-navy-900 dark:text-white">
                Employment Offer Response
              </h1>
              <p className="text-xs text-slate-500">
                Secure candidate response portal (WF-09)
              </p>
            </div>
          </div>

          {loadError ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
              {loadError}
            </div>
          ) : !validFormat || !offer ? (
            <div className="flex items-start gap-3 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="font-semibold">Offer link invalid or already used</p>
                <p className="mt-1 text-xs">
                  This token does not match an active pending offer. Please contact
                  the recruiting team if you need assistance.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4 dark:border-navy-800">
                <div>
                  <p className="text-xs uppercase tracking-wider text-slate-500">
                    {offer.company_name}
                  </p>
                  <h2 className="text-lg font-bold text-navy-900 dark:text-white">
                    {offer.job_title}
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    Prepared for {offer.candidate_name}
                  </p>
                </div>
                <StatusChip status={isExpired ? "expired" : offer.offer_status} />
              </div>

              <dl className="grid grid-cols-2 gap-4 rounded-xl bg-slate-50 p-4 text-sm dark:bg-navy-950">
                <div>
                  <dt className="text-xs text-slate-500">Compensation</dt>
                  <dd className="mt-0.5 font-bold text-navy-900 dark:text-white">
                    {Number(offer.salary).toLocaleString()} {offer.currency}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Employment Type</dt>
                  <dd className="mt-0.5 font-medium capitalize">
                    {offer.employment_type.replace("_", " ")}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Start Date</dt>
                  <dd className="mt-0.5 font-medium">
                    {formatDate(offer.start_date)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Offer Expires</dt>
                  <dd className="mt-0.5 font-medium">
                    {formatDate(offer.expires_at)}
                  </dd>
                </div>
              </dl>

              {Array.isArray(offer.benefits) && offer.benefits.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Benefits
                  </h3>
                  <ul className="mt-2 list-disc space-y-1 ps-5 text-sm text-slate-700 dark:text-slate-300">
                    {offer.benefits.map((b, idx) => (
                      <li key={idx}>{b}</li>
                    ))}
                  </ul>
                </div>
              )}

              {offer.terms && (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Terms & Conditions
                  </h3>
                  <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-300">
                    {offer.terms}
                  </p>
                </div>
              )}

              {canRespond ? (
                <div className="border-t border-slate-200 pt-6 dark:border-navy-800">
                  <OfferResponseClient
                    token={token}
                    jobTitle={offer.job_title}
                    companyName={offer.company_name}
                  />
                </div>
              ) : (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
                  This offer is no longer open for response (status:{" "}
                  <strong>{isExpired ? "expired" : offer.offer_status}</strong>).
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
