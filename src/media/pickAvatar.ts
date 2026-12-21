import { Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';

export type PickedAvatar = {
  uri: string;
  name: string;
  type: string;
};

export async function pickAvatarImage(): Promise<PickedAvatar | null> {
  if (Platform.OS !== 'web') {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      const error = new Error('PHOTO_PERMISSION');
      throw error;
    }
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: false,
    quality: 0.8,
  });
  if (result.canceled || !result.assets?.[0]) return null;

  const asset = result.assets[0];
  return {
    uri: asset.uri,
    name: asset.fileName || 'avatar.jpg',
    type: asset.mimeType || 'image/jpeg',
  };
}
