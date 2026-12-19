import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

type AppIconProps = ComponentProps<typeof Ionicons>;

export function AppIcon(props: AppIconProps) {
  return <Ionicons {...props} accessible={false} aria-hidden />;
}
