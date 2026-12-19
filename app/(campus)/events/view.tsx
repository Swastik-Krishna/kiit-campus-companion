import { useLocalSearchParams } from 'expo-router';
import { EventDetails } from '../../../src/components/EventDetails';

export default function EventDetailsScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <EventDetails id={id} />;
}
