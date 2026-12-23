import { getPreferences } from '@/app/actions/users';
import UserPreferencesPanel from '@/features/preferences/user-preferences-panel';

export default async function PreferencesPage() {
  return <UserPreferencesPanel initial={await getPreferences()} />;
}
