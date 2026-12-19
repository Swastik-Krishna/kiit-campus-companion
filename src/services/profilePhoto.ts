import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

export async function pickProfilePhoto(): Promise<string | undefined> {
  // The native and browser pickers open only after the user requests a photo change.
  const selection = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: false,
  });
  if (selection.canceled) return;

  const image = selection.assets[0];
  const scale = Math.min(1, 512 / Math.max(image.width, image.height));
  const context = ImageManipulator.manipulate(image.uri);
  const resized = await context.resize({ width: Math.max(1, Math.round(image.width * scale)) }).renderAsync();
  const result = await resized.saveAsync({ format: SaveFormat.JPEG, compress: 0.72, base64: true });
  if (!result.base64) throw new Error('Could not read the selected photo.');

  // A small data URI keeps the chosen photo available offline without a hosted storage service.
  return 'data:image/jpeg;base64,' + result.base64;
}
