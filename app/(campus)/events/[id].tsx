import { sampleEvents } from '../../../src/data/SampleData';

export { default } from './view';

export function generateStaticParams() {
  return sampleEvents.map(({ id }) => ({ id }));
}
