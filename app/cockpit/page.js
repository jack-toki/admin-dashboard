import { cookies } from 'next/headers';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { redirect } from 'next/navigation';
import { previewAdminSession, signInRequired, verifySession } from '../../lib/auth';
import { previewFixtureEnabled } from '../../lib/cockpit/preview';
import App from './ui/App';

const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], weight: ['400', '500', '600', '700'] });

export const dynamic = 'force-dynamic';

export default function CockpitPage() {
  const session = verifySession(cookies().get('toki_cockpit_session')?.value) || (signInRequired() ? null : previewAdminSession());
  if (!session) redirect('/cockpit/login');
  return <div className={jakarta.className}><App role={session.role} areas={session.areas || []} client={session.client || null} fixture={previewFixtureEnabled()} /></div>;
}
