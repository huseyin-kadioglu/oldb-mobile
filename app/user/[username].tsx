import { useLocalSearchParams } from 'expo-router';

import { ProfileView } from '@/src/components/ProfileView';

export default function UserProfileScreen() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const name = Array.isArray(username) ? username[0] : username;
  return <ProfileView username={name} />;
}
