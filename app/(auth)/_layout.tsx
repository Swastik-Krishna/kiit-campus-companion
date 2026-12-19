import { Slot } from 'expo-router';
import { RouteGate } from '../../src/components/RouteGate';

export default function GuestLayout() {
  return <RouteGate requireUser={false}><Slot /></RouteGate>;
}
