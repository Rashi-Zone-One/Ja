import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  signOut,
  onAuthStateChanged,
  setPersistence,
  inMemoryPersistence,
} from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  addDoc,
  collection,
  query,
  where,
  orderBy,
  getDocs,
  updateDoc,
  deleteDoc,
  serverTimestamp,
} from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js';

const firebaseConfig = {
  apiKey: 'AIzaSyBDhXUWSENBmXzpOn1xDZs6PmlQor_8B5w',
  authDomain: 'crimson-tales-5e600.firebaseapp.com',
  databaseURL: 'https://crimson-tales-5e600-default-rtdb.firebaseio.com',
  projectId: 'crimson-tales-5e600',
  storageBucket: 'crimson-tales-5e600.firebasestorage.app',
  messagingSenderId: '647666604669',
  appId: '1:647666604669:web:f48fe6c9784c088ba9af14',
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

const ADMIN_EMAILS = ['aocymsmoitrn@gmail.com'];
const ADMIN_UIDS = ['9AeVW1LHFhhfDOGtoWjLyZcTIw92'];

async function ensureUserProfile(user, fallbackName) {
  const ref = doc(db, 'users', user.uid);
  const snap = await getDoc(ref);
  const displayName = user.displayName || fallbackName || (user.email ? user.email.split('@')[0] : 'Adventurer');
  const isOwnerAdmin =
    ADMIN_UIDS.includes(user.uid) ||
    Boolean(user.email && user.emailVerified && ADMIN_EMAILS.includes(user.email.toLowerCase()));

  if (!snap.exists()) {
    await setDoc(ref, {
      uid: user.uid,
      email: user.email || '',
      displayName,
      photoURL: user.photoURL || '',
      role: 'customer',
      createdAt: serverTimestamp(),
      lastLogin: serverTimestamp(),
    });
    return {
      uid: user.uid,
      email: user.email || '',
      displayName,
      photoURL: user.photoURL || '',
      role: isOwnerAdmin ? 'admin' : 'customer',
    };
  }

  await updateDoc(ref, {
    displayName,
    photoURL: user.photoURL || '',
    lastLogin: serverTimestamp(),
  });
  const data = snap.data();
  return {
    uid: user.uid,
    email: user.email || data.email || '',
    displayName: data.displayName || displayName,
    photoURL: data.photoURL || user.photoURL || '',
    role: isOwnerAdmin ? 'admin' : (data.role || 'customer'),
  };
}

window.FirebaseStore = {
  auth,
  db,
  onAuthChange(callback) {
    return onAuthStateChanged(auth, async (user) => {
      if (!user) {
        callback(null);
        return;
      }
      try {
        const profile = await ensureUserProfile(user);
        callback(profile);
      } catch (err) {
        callback({
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || 'Member',
          photoURL: user.photoURL || '',
          role: 'customer',
        });
      }
    });
  },
  async loginWithGoogle() {
    const result = await signInWithPopup(auth, googleProvider);
    return ensureUserProfile(result.user);
  },
  async loginWithEmail(email, password) {
    const result = await signInWithEmailAndPassword(auth, email, password);
    return ensureUserProfile(result.user);
  },
  async registerWithEmail(email, password, displayName) {
    const result = await createUserWithEmailAndPassword(auth, email, password);
    if (displayName) {
      await updateProfile(result.user, { displayName });
    }
    return ensureUserProfile(result.user, displayName);
  },
  async logout() {
    await signOut(auth);
  },
  async enforcePerVisitAuth() {
    try {
      await setPersistence(auth, inMemoryPersistence);
    } catch (_) {}
    if (auth.currentUser) {
      await signOut(auth).catch(() => {});
    }
  },
  getApiKey() {
    return firebaseConfig.apiKey;
  },
  async getIdToken() {
    return auth.currentUser ? await auth.currentUser.getIdToken() : '';
  },
  async createOrder(user, orderPayload) {
    const { slipDataUrl, ...cleanPayload } = orderPayload || {};
    const docRef = await addDoc(collection(db, 'orders'), {
      ...cleanPayload,
      userId: user.uid,
      status: 'รอดำเนินการ',
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  },
  async getMyOrders(uid) {
    const q = query(collection(db, 'orders'), where('userId', '==', uid));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          docId: d.id,
          ...data,
          createdAtIso: data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : new Date().toISOString(),
        };
      })
      .sort((a, b) => (a.createdAtIso < b.createdAtIso ? 1 : -1));
  },
  async getAllOrdersAdmin() {
    const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        docId: d.id,
        ...data,
        createdAt: data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : new Date().toISOString(),
      };
    });
  },
  async updateOrderStatusAdmin(docId, status) {
    await updateDoc(doc(db, 'orders', docId), { status, updatedAt: serverTimestamp() });
  },
  async updateOrderDetailsAdmin(docId, updates) {
    await updateDoc(doc(db, 'orders', docId), { ...updates, updatedAt: serverTimestamp() });
  },
  async deleteOrderAdmin(docId) {
    await deleteDoc(doc(db, 'orders', docId));
  },
  async getProducts() {
    const snap = await getDocs(collection(db, 'products'));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },
  async saveProductAdmin(product) {
    await setDoc(doc(db, 'products', product.id), { ...product, updatedAt: serverTimestamp() }, { merge: true });
  },
  async deleteProductAdmin(productId) {
    await deleteDoc(doc(db, 'products', productId));
  },
  getCurrentUser() {
    return auth.currentUser;
  },
  async getAuditLogsAdmin() {
    const q = query(collection(db, 'auditLogs'), orderBy('timestamp', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.slice(0, 200).map((d) => ({ id: d.id, ...d.data() }));
  },
  async addAuditLogAdmin(event, detail, status = 'OK', meta = {}) {
    const u = auth.currentUser;
    const now = new Date();
    const hour = now.getHours();
    const defaultSlot = hour >= 5 && hour < 12
      ? 'เช้า (05:00-11:59)'
      : hour >= 12 && hour < 17
        ? 'บ่าย (12:00-16:59)'
        : hour >= 17 && hour < 21
          ? 'เย็น (17:00-20:59)'
          : 'ดึก (21:00-04:59)';
    const payload = {
      event: String(event || 'SYSTEM').slice(0, 100),
      detail: String(detail || '').slice(0, 1000),
      status: String(status || 'OK').slice(0, 50),
      timestamp: now.toISOString(),
      actorUid: String(meta.actorUid || u?.uid || '').slice(0, 128),
      actorEmail: String(meta.actorEmail || u?.email || '').slice(0, 254),
      actorName: String(meta.actorName || u?.displayName || (u?.email ? u.email.split('@')[0] : 'Admin')).slice(0, 120),
      section: String(meta.section || '').slice(0, 80),
      targetName: String(meta.targetName || '').slice(0, 200),
      timeSlot: String(meta.timeSlot || defaultSlot).slice(0, 50),
      beforeSummary: String(meta.beforeSummary || '').slice(0, 600),
      afterSummary: String(meta.afterSummary || '').slice(0, 600),
    };
    await addDoc(collection(db, 'auditLogs'), payload);
  },
  async getSiteConfig() {
    const snap = await getDoc(doc(db, 'settings', 'site'));
    return snap.exists() ? snap.data() : null;
  },
  async saveSiteConfigAdmin(config) {
    await setDoc(doc(db, 'settings', 'site'), { ...config, updatedAt: serverTimestamp() }, { merge: true });
  },
  async getSettingDoc(docId) {
    const snap = await getDoc(doc(db, 'settings', docId));
    return snap.exists() ? snap.data() : null;
  },
  async saveSettingDocAdmin(docId, data) {
    await setDoc(doc(db, 'settings', docId), { ...data, updatedAt: serverTimestamp() }, { merge: true });
  },
  async deleteSettingDocAdmin(docId) {
    await deleteDoc(doc(db, 'settings', docId));
  },
  async getReviews() {
    const q = query(collection(db, 'reviews'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ...data,
        createdAtIso: data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : new Date().toISOString(),
      };
    });
  },
  async addReview(user, review) {
    const docRef = await addDoc(collection(db, 'reviews'), {
      userId: user.uid,
      authorName: user.displayName || (user.email ? user.email.split('@')[0] : 'สมาชิก'),
      rating: Number(review.rating) || 5,
      productTitle: review.productTitle || 'ภาพรวมร้านค้า',
      comment: String(review.comment || '').trim(),
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  },
  async deleteReviewAdmin(reviewId) {
    await deleteDoc(doc(db, 'reviews', reviewId));
  },
};

window.dispatchEvent(new CustomEvent('firebase-store-ready'));
