import { getResponsiveLayout } from '../src/utils/useResponsiveLayout';

describe('getResponsiveLayout', () => {
  it.each([
    [320, 'phone', false, false],
    [599, 'phone', false, false],
    [600, 'tablet', false, true],
    [899, 'tablet', false, true],
    [900, 'desktop', true, true],
    [1440, 'desktop', true, true],
  ])('chooses the navigation and card layout at %ipx', (width, size, showSidebar, showCardGrid) => {
    expect(getResponsiveLayout(width)).toEqual({ size, showSidebar, showCardGrid });
  });
});
