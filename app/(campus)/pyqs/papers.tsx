import { useLocalSearchParams } from 'expo-router';
import { PyqPapers } from '../../../src/components/PyqPapers';
export default function PapersScreen() {
  const { code, exam } = useLocalSearchParams<{ code?: string; exam?: string }>();
  return <PyqPapers code={code} exam={exam} />;
}
