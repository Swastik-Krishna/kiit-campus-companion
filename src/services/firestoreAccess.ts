import { getFirestore } from 'firebase/firestore';
import { getFirebaseApp } from '../config/firebase';
import { AuthService } from './AuthService';

export function requireCampusUser(uid: string) {
  const user = AuthService.currentUser();
  if (!user || user.uid !== uid) throw new Error('The campus session has changed.');
  return user;
}

export function getCampusFirestore(uid: string) {
  requireCampusUser(uid);
  return getFirestore(getFirebaseApp());
}
