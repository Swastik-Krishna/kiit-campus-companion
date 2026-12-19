import { useLocalSearchParams } from 'expo-router';
import { PyqSubject } from '../../../src/components/PyqSubjects';
export default function SubjectScreen() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  return <PyqSubject code={code} />;
}
