import { getIdTokenResult, type User } from 'firebase/auth';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { isEligibleKiitUser } from './auth';

type ClaimStatus = 'checking' | 'allowed' | 'denied' | 'unavailable';

export function useAdminClaim(user: User | null, refresh = false): ClaimStatus {
  const [result, setResult] = useState<{ user: User; status: ClaimStatus }>();
  useEffect(() => {
    if (Platform.OS !== 'web' || !user || !isEligibleKiitUser(user)) return;
    let active = true;
    void getIdTokenResult(user, refresh).then((token) => {
      if (active) setResult({ user, status: token.claims.role === 'admin' && token.signInProvider === 'google.com' ? 'allowed' : 'denied' });
    }).catch(() => { if (active) setResult({ user, status: 'unavailable' }); });
    return () => { active = false; };
  }, [user, refresh]);
  if (Platform.OS !== 'web' || !user || !isEligibleKiitUser(user)) return 'denied';
  return result?.user === user ? result.status : 'checking';
}
