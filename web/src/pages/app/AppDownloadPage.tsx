import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';

import type { AppDownloadResponse, AppDownloadView } from '@alcovia/shared/api-types.ts';

import { api } from '../../api/client.ts';
import { BrandLogo } from '../../components/BrandLogo.tsx';
import { GoldButton } from '../../components/onboard/GoldButton.tsx';
import { Spinner } from '../../components/ui/index.ts';

const STEPS = [
  'Tap the button to download the Alcovia app (Android).',
  'Open the file. If asked, allow installing apps from your browser.',
  'Open Alcovia and log in with the mobile number from the form.',
];

/**
 * /app/:studentId/:token — where the app link in messages lands. Opening the
 * page records nothing (link previews open it too); only the tap on
 * "Download" records the download (A76).
 */
export default function AppDownloadPage() {
  const { studentId = '', token = '' } = useParams();
  const [view, setView] = useState<AppDownloadView | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<AppDownloadView>(`/app-download/${studentId}/${token}`)
      .then(setView)
      .catch((err: Error) => setError(err.message));
  }, [studentId, token]);

  async function download() {
    setIsStarting(true);
    setError(null);
    try {
      const { apkUrl } = await api.post<AppDownloadResponse>(`/app-download/${studentId}/${token}`);
      window.location.href = apkUrl;
    } catch (err) {
      setError((err as Error).message);
      setIsStarting(false);
    }
  }

  return (
    <div className="min-h-screen bg-forest-950 px-4 py-8 sm:py-14">
      <div className="mx-auto max-w-md">
        <BrandLogo variant="on-dark" className="mx-auto h-24 w-24" />
        <div className="mt-6 rounded-2xl border border-white/10 bg-forest-800 p-6 sm:p-7">
          {!view && !error && (
            <div className="flex justify-center py-12 text-gold-400">
              <Spinner className="size-6" />
            </div>
          )}
          {view && !view.valid && (
            <p className="py-8 text-center text-[13px] text-ink-50/70">
              This link doesn't work. Please use the link from the latest Alcovia message.
            </p>
          )}
          {view?.valid && (
            <div className="space-y-6">
              <div>
                <p className="eyebrow text-[10px] text-gold-400">Step 2 of 2 · The app</p>
                <h1 className="mt-2 text-[22px] leading-snug font-semibold text-ink-50">
                  Get the Alcovia app for <span className="text-gold-400 italic">{view.studentName}</span>
                </h1>
              </div>
              <ol className="space-y-3">
                {STEPS.map((step, index) => (
                  <li key={step} className="flex gap-3 text-[13px] leading-relaxed text-ink-50/75">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-gold-400 text-[11px] font-bold text-forest-900">
                      {index + 1}
                    </span>
                    {step}
                  </li>
                ))}
              </ol>
              {error && <p className="rounded-lg bg-maroon-600/30 px-3 py-2 text-[12px] text-maroon-100">{error}</p>}
              <GoldButton onClick={() => void download()} isLoading={isStarting}>
                Download the app
              </GoldButton>
            </div>
          )}
          {error && !view && <p className="py-8 text-center text-[13px] text-maroon-100">{error}</p>}
        </div>
      </div>
    </div>
  );
}
