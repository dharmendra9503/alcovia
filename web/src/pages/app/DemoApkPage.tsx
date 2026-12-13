import { Link } from 'react-router-dom';

import { BrandLogo } from '../../components/BrandLogo.tsx';

/** Demo stand-in for the APK file (APK_DOWNLOAD_URL points at S3 / a CDN in production). */
export default function DemoApkPage() {
  return (
    <div className="grid min-h-screen place-items-center bg-forest-950 px-4">
      <div className="max-w-sm text-center">
        <BrandLogo variant="on-dark" className="mx-auto h-24 w-24" />
        <h1 className="mt-6 text-lg font-semibold text-ink-50">Download recorded</h1>
        <p className="mt-2 text-[13px] leading-relaxed text-ink-50/65">
          In production this is the Alcovia APK. In the demo, log in from the{' '}
          <Link to="/admin/simulators/student-app" className="text-gold-400 underline">
            student app simulator
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
