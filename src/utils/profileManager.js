import { db } from './firebase';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  onSnapshot,
} from 'firebase/firestore';
import { collection, getDocs, query, where, documentId } from 'firebase/firestore';

/**
 * Calculates user level based on unique/episodes watched count.
 * Level 1: 0 episodes
 * Level 2: 2 episodes
 * Level 3: 6 episodes
 * Level 4: 12 episodes
 * Level 5: 20 episodes
 * Level 6: 30 episodes
 * Level 7: 42 episodes
 * Level 8: 56 episodes
 * Level 9: 72 episodes
 * Level 10: 90 episodes
 * Formula: Cumulative watched count for Level L is L * (L - 1)
 */
export function calculateLevel(watchedCount) {
  let level = 1;
  while (level * (level - 1) <= watchedCount) {
    level++;
  }
  level = level - 1; // Actual current level

  const currentLevelEpisodes = level * (level - 1);
  const nextLevelEpisodes = (level + 1) * level;
  const neededForNext = nextLevelEpisodes - currentLevelEpisodes;
  const progressInLevel = watchedCount - currentLevelEpisodes;

  return {
    level,
    watchedCount,
    progressInLevel,
    neededForNext,
    percentage: Math.min(100, Math.floor((progressInLevel / neededForNext) * 100)),
  };
}

/** Reference ke dokumen profil seorang user. */
function profileDocRef(userId) {
  return doc(db, 'profiles', userId);
}

/**
 * Cache profil internal (id -> data + timestamp) agar live chat tidak
 * membaca ulang profil yang sama berulang kali di setiap pesan masuk.
 */
const PROFILE_CACHE_TTL_MS = 60_000;
const profileCache = new Map(); // userId -> { data, expiresAt }

function cacheProfile(userId, data) {
  if (!userId || !data) return;
  profileCache.set(userId, { data, expiresAt: Date.now() + PROFILE_CACHE_TTL_MS });
}

function getCachedProfile(userId) {
  const entry = profileCache.get(userId);
  if (entry && entry.expiresAt > Date.now()) return entry.data;
  return null;
}

/**
 * Ambil banyak profil sekaligus (batch `in`, maksimal 30 id per query).
 * Hasil di-cache sementara agar realtime chat hemat baca.
 * @returns {Promise<Map<string, object>>} Map userId -> profile
 */
export async function fetchProfilesByUserIds(userIds) {
  const ids = [...new Set(userIds)].filter(Boolean);
  const result = new Map();
  if (ids.length === 0) return result;

  const missing = [];
  ids.forEach((id) => {
    const cached = getCachedProfile(id);
    if (cached) result.set(id, cached);
    else missing.push(id);
  });

  // Firestore membatasi 30 nilai untuk operator `in`.
  for (let i = 0; i < missing.length; i += 30) {
    const chunk = missing.slice(i, i + 30);
    try {
      const snap = await getDocs(
        query(collection(db, 'profiles'), where(documentId(), 'in', chunk))
      );
      const found = new Set();
      snap.docs.forEach((d) => {
        const data = { id: d.id, ...d.data() };
        cacheProfile(d.id, data);
        result.set(d.id, data);
        found.add(d.id);
      });
      // Profil yang tidak ada jangan diambil ulang terus-menerus.
      chunk.forEach((id) => {
        if (!found.has(id)) {
          profileCache.set(id, { data: null, expiresAt: Date.now() + PROFILE_CACHE_TTL_MS });
        }
      });
    } catch (err) {
      console.warn('Failed to fetch profiles batch:', err);
    }
  }

  return result;
}

/**
 * Fetches the user profile from database. If it does not exist,
 * creates and registers a default one using user auth details.
 */
export async function getProfile(userId, userMetadata = {}) {
  if (!userId) return null;

  try {
    const snap = await getDoc(profileDocRef(userId));

    if (snap.exists()) {
      const data = { id: snap.id, ...snap.data() };
      cacheProfile(userId, data);
      return data;
    }

    // Profile doesn't exist, let's create a default profile doc
    const defaultUsername = userMetadata.full_name || userMetadata.name || 'User Nefu';
    const defaultAvatarUrl = userMetadata.avatar_url || userMetadata.picture || '';

    const newProfile = {
      id: userId,
      username: defaultUsername,
      avatar_url: defaultAvatarUrl,
      level: 1,
      watched_count: 0,
      updated_at: new Date().toISOString(),
    };

    await setDoc(profileDocRef(userId), newProfile);
    cacheProfile(userId, newProfile);
    return newProfile;
  } catch (err) {
    console.error('Failed to get/create profile:', err);
    // Return a dummy profile if database rules or network are not ready yet
    return {
      id: userId,
      username: userMetadata.full_name || 'User Nefu',
      avatar_url: userMetadata.avatar_url || '',
      level: 1,
      watched_count: 0,
    };
  }
}

/**
 * Updates profile fields (username and/or avatar_url) in Firebase.
 */
export async function updateProfile(userId, { username, avatar_url }) {
  if (!userId) return null;

  try {
    const ref = profileDocRef(userId);
    const patch = {
      username,
      avatar_url,
      updated_at: new Date().toISOString(),
    };
    await updateDoc(ref, patch);

    const snap = await getDoc(ref);
    const data = snap.exists() ? { id: snap.id, ...snap.data() } : { id: userId, ...patch };
    cacheProfile(userId, data);

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('nefusoft-profile-updated', { detail: data }));
    }
    return data;
  } catch (err) {
    console.error('Failed to update profile:', err);
    throw err;
  }
}

/**
 * Synchronizes user level in Firebase with watch history episode count.
 */
export async function syncProfileLevel(userId, localHistoryCount) {
  if (!userId) return null;

  try {
    const { level } = calculateLevel(localHistoryCount);

    const ref = profileDocRef(userId);
    const patch = {
      level,
      watched_count: localHistoryCount,
      updated_at: new Date().toISOString(),
    };
    await updateDoc(ref, patch);

    const snap = await getDoc(ref);
    const data = snap.exists() ? { id: snap.id, ...snap.data() } : { id: userId, ...patch };
    cacheProfile(userId, data);

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('nefusoft-profile-updated', { detail: data }));
    }
    return data;
  } catch (err) {
    console.warn('Could not sync level to profiles database. This is normal if database is not fully configured yet.', err);
    return null;
  }
}

/**
 * Real-time subscription for profile document in Firestore.
 */
let profileUnsubscribe = null;

export function setupProfileRealtime(userId, onUpdateCallback) {
  if (profileUnsubscribe) {
    profileUnsubscribe();
    profileUnsubscribe = null;
  }

  if (!userId) return;

  profileUnsubscribe = onSnapshot(
    profileDocRef(userId),
    (snap) => {
      if (!snap.exists()) return;
      const data = { id: snap.id, ...snap.data() };
      cacheProfile(userId, data);
      if (onUpdateCallback) onUpdateCallback(data);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('nefusoft-profile-updated', { detail: data }));
      }
    },
    (err) => {
      console.warn('Profile realtime warning:', err);
    }
  );
}
