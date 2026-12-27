import { PinForm } from '../../components/account-forms.tsx';
import { useToast } from '../../components/toast.tsx';
import { PageTitle } from '../../components/ui.tsx';
import { useSession } from '../../lib/session.tsx';
import { PasswordForm } from '../Auth.tsx';

export default function Security() {
  const { user } = useSession(), toast = useToast();
  return <><PageTitle title="Security" /><div className="grid max-w-4xl gap-6 md:grid-cols-2">{user!.role === 'user' && <section className="panel p-5 sm:p-6"><h2 className="display text-2xl">Order PIN</h2><p className="mt-1 mb-5 text-sm text-muted">{user!.hasPin ? 'Your PIN is active. You can replace it here.' : 'You need a PIN before your first order.'}</p><PinForm onDone={() => toast('Your PIN is ready')} /></section>}<section className="panel p-5 sm:p-6"><h2 className="display text-2xl">Password</h2><p className="mt-1 mb-5 text-sm text-muted">Changing it signs you out on other devices.</p><PasswordForm onDone={() => toast('Password changed')} /></section></div></>;
}
