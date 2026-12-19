import type { ComponentPropsWithRef } from 'react';
import { Pressable, type PressableProps } from 'react-native';

type LinkPressableProps = Omit<ComponentPropsWithRef<typeof Pressable>, 'style'> & {
  feedbackStyle: PressableProps['style'];
};

// Keep the Pressable callback outside Expo Router's asChild style merge.
export function LinkPressable({ feedbackStyle, ...props }: LinkPressableProps) {
  return <Pressable {...props} accessibilityRole="link" style={feedbackStyle} />;
}
