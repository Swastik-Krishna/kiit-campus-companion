export const dashboard = { href: '/', label: 'Home', icon: 'grid-outline' } as const;

export const featureRoutes = {
  timetable: {
    href: '/timetable',
    label: 'Classes',
    icon: 'calendar-outline',
    description: 'See your classes and plan your week.',
  },
  events: {
    href: '/events',
    label: 'Events',
    icon: 'ticket-outline',
    description: 'Keep track of what’s happening on campus.',
  },
  pyqs: {
    href: '/pyqs',
    label: 'PYQs',
    icon: 'book-outline',
    description: 'Find previous-year question papers.',
  },
  cgpa: {
    href: '/cgpa',
    label: 'CGPA',
    icon: 'calculator-outline',
    description: 'Estimate your credit-weighted CGPA.',
  },
} as const;

export const features = Object.values(featureRoutes);

export const destinations = [dashboard, ...features] as const;
