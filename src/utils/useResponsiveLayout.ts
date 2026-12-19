import { useWindowDimensions } from 'react-native';

export const CARD_GRID_MIN_WIDTH = 600;
export const SIDEBAR_MIN_WIDTH = 900;

export function getResponsiveLayout(width: number) {
  const showSidebar = width >= SIDEBAR_MIN_WIDTH;
  const showCardGrid = width >= CARD_GRID_MIN_WIDTH;
  const size: 'phone' | 'tablet' | 'desktop' = showSidebar ? 'desktop' : showCardGrid ? 'tablet' : 'phone';
  return { size, showSidebar, showCardGrid };
}

export function useResponsiveLayout() {
  const { width } = useWindowDimensions();
  return getResponsiveLayout(width);
}
