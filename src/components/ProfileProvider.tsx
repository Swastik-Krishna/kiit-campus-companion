import { createContext, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import type { User } from 'firebase/auth';
import { AppState } from 'react-native';
import { createFirestoreProfileService } from '../services/FirestoreProfileService';
import { firebaseProjectId } from '../config/firebase';
import type { ProfileDraft, StudentProfile } from '../models/StudentProfile';
import { createProfileService } from '../services/ProfileService';
import { createProfileRequestRemote, createProfileRequestService } from '../services/ProfileRequestService';
import { StorageService } from '../services/StorageService';
import { useTheme, type ThemePreference } from '../theme/theme';

type ProfileState =
  | { status: 'loading' | 'error' }
  | { status: 'ready'; profile: StudentProfile | null };

type ProfileContextValue = {
  state: ProfileState;
  user: User;
  save: (draft: ProfileDraft) => Promise<void>;
  setAppearance: (preference: ThemePreference) => Promise<void>;
  requests: ReturnType<typeof createProfileRequestService>;
};

const ProfileContext = createContext<ProfileContextValue | null>(null);

export function ProfileProvider({ user, children }: PropsWithChildren<{ user: User }>) {
  const [state, setState] = useState<ProfileState>({ status: 'loading' });
  const { preference, changePreference } = useTheme();
  const repository = useMemo(() => createProfileService(
    StorageService, firebaseProjectId, user, createFirestoreProfileService(user.uid),
  ), [user]);
  const requests = useMemo(() => createProfileRequestService(StorageService, 'kiit-campus:verification:' + encodeURIComponent(firebaseProjectId) + ':' + encodeURIComponent(user.uid), user, createProfileRequestRemote(user.uid)), [user]);
  const change = useRef(0);
  const active = useRef(false);
  const edit = useRef(false);

  useEffect(() => {
    active.current = true;
    let mounted = true;
    async function refresh(initial = false) {
      if (edit.current || (!initial && AppState.currentState === 'background')) return;
      void requests.sync().catch(() => {});
      const revision = change.current;
      try {
        const profile = await repository.sync();
        if (mounted && !edit.current && change.current === revision && profile) {
          setState({ status: 'ready', profile });
          void changePreference(profile.themePref).catch(() => {});
        }
      } catch { /* Keep the cached profile and retry when the app is active. */ }
    }
    void repository.load().then((profile) => {
      if (!mounted) return;
      if (profile) void changePreference(profile.themePref).catch(() => {});
      setState({ status: 'ready', profile });
      void refresh(true);
    }).catch(() => {
      if (mounted) setState({ status: 'error' });
    });
    const timer = setInterval(() => { void refresh(); }, 60_000);
    const subscription = AppState.addEventListener('change', (next) => { if (next === 'active') void refresh(); });
    return () => {
      active.current = false;
      mounted = false;
      clearInterval(timer);
      subscription.remove();
    };
  }, [repository, requests, changePreference]);

  async function saveProfile(operation: () => Promise<StudentProfile>) {
    const revision = ++change.current;
    edit.current = true;
    try {
      const profile = await operation();
      if (active.current && revision === change.current) setState({ status: 'ready', profile });
    } finally {
      if (revision === change.current) edit.current = false;
    }
    void repository.sync().then((profile) => {
      if (active.current && revision === change.current && profile) setState({ status: 'ready', profile });
    }).catch(() => {});
  }

  async function save(draft: ProfileDraft) {
    await saveProfile(() => repository.save(draft, preference));
  }

  async function setAppearance(value: ThemePreference) {
    await saveProfile(() => repository.saveTheme(value));
    await changePreference(value);
  }

  return <ProfileContext.Provider value={{ state, user, save, setAppearance, requests }}>{children}</ProfileContext.Provider>;
}

export function useProfile() {
  const value = useContext(ProfileContext);
  if (!value) throw new Error('Profile requires a college account.');
  return value;
}
