import { firebaseConfig } from "./firebase-config.js";
import { initializeApp } from "https://cdn.jsdelivr.net/npm/firebase@10.7.1/firebase-app-compat.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  sendPasswordResetEmail,
  verifyPasswordResetCode,
  confirmPasswordReset
} from "https://cdn.jsdelivr.net/npm/firebase@10.7.1/firebase-auth-compat.js";
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  collection,
  onSnapshot,
  updateDoc,
  serverTimestamp,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  enableIndexedDbPersistence,
  enableMultiTabIndexedDbPersistence
} from "https://cdn.jsdelivr.net/npm/firebase@10.7.1/firebase-firestore-compat.js";

let firebaseInitTimeout;
let firebaseRetryCount = 0;
const MAX_RETRIES = 3;

async function initFirebase() {
  try {
    if (!firebaseConfig || firebaseConfig.apiKey === 'SUA_API_KEY' || !firebaseConfig.apiKey) {
      throw new Error('Firebase não configurado. Edite firebase-config.js');
    }

    const app = initializeApp(firebaseConfig);
    const auth = getAuth(app);
    
    // Habilitar persistência offline para funcionar sem internet
    const db = getFirestore(app, {
      cacheSizeBytes: 50 * 1024 * 1024 // 50MB cache para melhor performance
    });

    // Habilitar persistência offline com IndexedDB
    try {
      if (typeof enableMultiTabIndexedDbPersistence === 'function') {
        await enableMultiTabIndexedDbPersistence(db);
        console.log('✅ Persistência multi-tab habilitada');
      } else if (typeof enableIndexedDbPersistence === 'function') {
        await enableIndexedDbPersistence(db);
        console.log('✅ Persistência IndexedDB habilitada');
      }
    } catch (err) {
      if (err.code === 'failed-precondition') {
        console.warn('⚠️ Persistência já habilitada em outra aba');
      } else if (err.code === 'unimplemented') {
        console.warn('⚠️ Persistência não suportada neste navegador');
      } else {
        console.error('Erro ao habilitar persistência:', err);
      }
    }

    window.$auth = auth;
    window.$db = db;
    window.$firebase = {
      createUserWithEmailAndPassword,
      signInWithEmailAndPassword,
      signOut,
      onAuthStateChanged,
      updateProfile,
      sendPasswordResetEmail,
      verifyPasswordResetCode,
      confirmPasswordReset,
      doc,
      setDoc,
      getDoc,
      collection,
      onSnapshot,
      updateDoc,
      serverTimestamp,
      query,
      where,
      orderBy,
      limit,
      getDocs
    };
    window.$firebaseReady = true;
    document.dispatchEvent(new Event("firebase-ready"));

    // Monitorar status de conexão
    window.addEventListener('online', () => {
      console.log('✅ Conexão restaurada');
      if (typeof showToast === 'function') showToast('🟢 Conexão restaurada');
    });

    window.addEventListener('offline', () => {
      console.warn('⚠️ Sem conexão com a internet');
      if (typeof showToast === 'function') showToast('🔴 Sem conexão - Modo offline ativado');
    });

    // Limpar timeout
    if (firebaseInitTimeout) {
      clearTimeout(firebaseInitTimeout);
      firebaseInitTimeout = null;
    }

  } catch (err) {
    console.error("Firebase init:", err);

    // Tentar novamente se for erro de rede
    if (firebaseRetryCount < MAX_RETRIES && (err.code === 'network-error' || err.code === 'unavailable' || err.code === 'unauthenticated' || err.message?.includes('network'))) {
      firebaseRetryCount++;
      console.log(`Tentando novamente (${firebaseRetryCount}/${MAX_RETRIES})...`);
      firebaseInitTimeout = setTimeout(initFirebase, 2000);
      return;
    }

    // Mostrar erro no loading
    const lo = document.getElementById("loading-overlay");
    if (lo) {
      const p = lo.querySelector("p");
      if (p) {
        let errorMsg = 'Falha ao conectar Firebase';
        if (err.code === 'permission-denied') {
          errorMsg = 'Sem permissão de acesso. Verifique as regras do Firestore.';
        } else if (err.code === 'network-error') {
          errorMsg = 'Sem conexão com a internet. Verifique sua rede.';
        } else if (err.message) {
          errorMsg = err.message;
        }
        p.textContent = "Erro: " + errorMsg;
        p.style.color = '#ef4444';
      }
      lo.classList.remove("hide");
      lo.style.display = "flex";

      // Botão para tentar recarregar
      const btn = document.createElement('button');
      btn.textContent = 'Tentar novamente';
      btn.style.cssText = 'margin-top:16px;padding:12px 24px;background:#1e40af;color:#fff;border:none;border-radius:8px;cursor:pointer;font-size:14px;';
      btn.onclick = () => window.location.reload();
      lo.appendChild(btn);
    }
  }
}

// Timeout de segurança: se Firebase demorar muito, esconde loading
// No celular, usa timeout maior devido a conexão mais lenta
const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
const firebaseTimeout = isMobile ? 10000 : 5000;
firebaseInitTimeout = setTimeout(() => {
  if (!window.$firebaseReady) {
    console.warn('Firebase init timeout - continuando sem Firebase');
    window.$firebaseReady = false;
    document.dispatchEvent(new Event("firebase-ready"));

    const lo = document.getElementById("loading-overlay");
    if (lo) {
      lo.classList.add('hide');
      setTimeout(() => { lo.style.display = 'none'; }, 120);
    }
  }
}, firebaseTimeout);

// Timeout extra de segurança - garante que loading seja escondido mesmo se Firebase falhar
setTimeout(() => {
  const lo = document.getElementById("loading-overlay");
  if (lo && lo.style.display !== 'none') {
    console.warn('Forçando hide loading - timeout extra');
    lo.classList.add('hide');
    setTimeout(() => { lo.style.display = 'none'; }, 120);
  }
}, firebaseTimeout + 2000);

// Inicializar Firebase
initFirebase();
