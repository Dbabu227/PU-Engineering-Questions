// Firebase authentication for PU Engineering Questions.
// Students: Google provider. Administrators: email/password + Firestore allow-list.
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js";
import {
  getAuth, GoogleAuthProvider, signInWithPopup, onAuthStateChanged,
  signOut, signInWithEmailAndPassword, EmailAuthProvider, linkWithCredential
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";
import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js";

// This configuration must match Firebase Console > Project settings > Your apps.
const firebaseConfig = {
  apiKey: "AIzaSyBR1Wl8nb8Wo9-N1Sp4p-Hw0S7Kd1Ox-Q4",
  authDomain: "past-question-collection.firebaseapp.com",
  projectId: "past-question-collection",
  storageBucket: "past-question-collection.firebasestorage.app",
  messagingSenderId: "162309792724",
  appId: "1:162309792724:web:462176f772e8b976b8ac41"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });
const $ = id => document.getElementById(id);
const loginScreen = $("loginScreen");
const portal = $("app");
const adminModal = $("adminLoginModal");
let authStateBusy = false;
let lastHandledUid = null;
let adminLinkInProgress = false;

function showLogin(message = "") {
  localStorage.removeItem("pqcUser");
  portal?.classList.add("hidden");
  loginScreen?.classList.remove("hidden");
  if (message && $("adminLoginError")) $("adminLoginError").textContent = message;
}

function showAuthenticatedUser(user, role) {
  const profile = {
    name: user.displayName || user.email || (role === "admin" ? "Administrator" : "Student"),
    email: user.email || "",
    role,
    uid: user.uid
  };
  localStorage.setItem("pqcUser", JSON.stringify(profile));
  loginScreen?.classList.add("hidden");
  adminModal?.classList.add("hidden");
  if (typeof window.showApp === "function") window.showApp();
}

async function verifyAdmin(user) {
  // Admin access is granted only when a document with this exact UID exists
  // in the admins collection and its role field is exactly "admin".
  const adminSnapshot = await getDoc(doc(db, "admins", user.uid));
  return adminSnapshot.exists() && adminSnapshot.data()?.role === "admin";
}

$("googleBtn")?.addEventListener("click", async event => {
  const button = event.currentTarget;
  const original = button.innerHTML;
  button.disabled = true;
  button.textContent = "Connecting to Google…";
  try {
    await signInWithPopup(auth, googleProvider);
    // onAuthStateChanged performs the student role check and opens the portal.
  } catch (error) {
    console.error("Google sign-in failed:", error);
    alert(error.code === "auth/unauthorized-domain"
      ? "This website domain is not authorized in Firebase."
      : `Google sign-in failed: ${error.code || error.message}`);
  } finally {
    button.disabled = false;
    button.innerHTML = original;
  }
});

$("openAdminLogin")?.addEventListener("click", () => {
  if ($("adminLoginError")) $("adminLoginError").textContent = "";
  adminModal?.classList.remove("hidden");
});
$("closeAdminLogin")?.addEventListener("click", () => adminModal?.classList.add("hidden"));
adminModal?.addEventListener("click", event => {
  if (event.target === adminModal) adminModal.classList.add("hidden");
});

$("setupAdminPassword")?.addEventListener("click", async () => {
  const message = $("adminLinkMessage");
  const targetEmail = $("adminEmail").value.trim().toLowerCase();
  if (!targetEmail) {
    message.textContent = "Enter your existing Google administrator email in the Admin email field first.";
    $("adminEmail").focus();
    return;
  }
  const password = window.prompt("Create a new admin password (at least 6 characters). Do not share it with anyone:");
  if (password === null) return;
  if (password.length < 6) {
    message.textContent = "Password must contain at least 6 characters. Please try again.";
    return;
  }
  const confirmPassword = window.prompt("Re-enter the new admin password to confirm:");
  if (confirmPassword === null) return;
  if (password !== confirmPassword) {
    message.textContent = "Passwords do not match. Please try again.";
    return;
  }
  const button = $("setupAdminPassword");
  button.disabled = true;
  message.textContent = "Verifying your Google account…";
  adminLinkInProgress = true;
  try {
    const result = await signInWithPopup(auth, googleProvider);
    const user = result.user;
    if (!user.email || user.email.toLowerCase() !== targetEmail) {
      await signOut(auth);
      throw new Error("The Google account selected does not match the admin email entered. Try again with the correct account.");
    }
    const credential = EmailAuthProvider.credential(user.email, password);
    await linkWithCredential(user, credential);
    await signOut(auth);
    message.textContent = "Password linked successfully to your existing Google account. You are signed out; now sign in above using this email and password.";
    $("adminPassword").value = "";
  } catch (error) {
    console.error("Admin password linking failed:", error);
    const messages = {
      "auth/provider-already-linked": "This account already has an email/password sign-in method. Try Admin Login above.",
      "auth/email-already-in-use": "That email is already linked to another Firebase account. No account was changed.",
      "auth/credential-already-in-use": "These credentials are already linked to another Firebase account. Contact the project administrator.",
      "auth/weak-password": "Choose a stronger password with at least 6 characters."
    };
    message.textContent = messages[error.code] || error.message || "Could not link the password. Please try again.";
  } finally {
    adminLinkInProgress = false;
    button.disabled = false;
  }
});

$("adminLoginForm")?.addEventListener("submit", async event => {
  event.preventDefault();
  const button = $("adminLoginSubmit");
  const errorBox = $("adminLoginError");
  button.disabled = true;
  button.textContent = "Checking account…";
  errorBox.textContent = "";
  try {
    const email = $("adminEmail").value.trim();
    const password = $("adminPassword").value;
    await signInWithEmailAndPassword(auth, email, password);
    // The auth-state listener verifies the Firestore admins/{uid} record.
    errorBox.textContent = "Credentials accepted. Verifying administrator permissions…";
  } catch (error) {
    console.error("Admin sign-in failed:", error);
    const messages = {
      "auth/invalid-credential": "Email or password is incorrect.",
      "auth/user-not-found": "No admin account exists with this email.",
      "auth/wrong-password": "Password is incorrect.",
      "auth/too-many-requests": "Too many attempts. Wait a while and try again.",
      "auth/operation-not-allowed": "Email/Password sign-in is not enabled in Firebase Authentication."
    };
    errorBox.textContent = messages[error.code] || `${error.code || "Error"}: ${error.message}`;
  } finally {
    button.disabled = false;
    button.textContent = "Sign in as admin";
  }
});

$("signOut")?.addEventListener("click", async () => {
  try { await signOut(auth); }
  catch (error) {
    console.error("Sign-out failed:", error);
    alert(`Could not sign out: ${error.message}`);
  }
});

onAuthStateChanged(auth, async user => {
  if (authStateBusy) return;
  if (!user) {
    lastHandledUid = null;
    showLogin();
    return;
  }
  if (adminLinkInProgress || lastHandledUid === user.uid) return;
  authStateBusy = true;
  try {
    const providers = user.providerData.map(item => item.providerId);
    if (providers.includes("password")) {
      let allowed = false;
      try {
        allowed = await verifyAdmin(user);
      } catch (firestoreError) {
        console.error("Admin role lookup failed:", firestoreError);
        if ($("adminLoginError")) {
          $("adminLoginError").textContent = "Could not verify admin permissions. Check Firestore Rules: the signed-in user must be allowed to read their own admins/{UID} document.";
        }
        // Keep the authenticated session so the user can correct Firestore rules
        // without being silently bounced back to the login screen.
        showLogin();
        adminModal?.classList.remove("hidden");
        return;
      }
      if (!allowed) {
        await signOut(auth);
        showLogin("This email/password account is not registered as an admin. Check that admins/{UID} exists and role is the string admin.");
        adminModal?.classList.remove("hidden");
        return;
      }
      lastHandledUid = user.uid;
      showAuthenticatedUser(user, "admin");
      return;
    }
    if (providers.includes("google.com")) {
      lastHandledUid = user.uid;
      showAuthenticatedUser(user, "student");
      return;
    }
    await signOut(auth);
    showLogin("Please use Google Sign-In as a student or the approved email/password admin account.");
  } catch (error) {
    console.error("Authentication state handling failed:", error);
    showLogin(`Could not verify account: ${error.code || error.message}`);
  } finally {
    authStateBusy = false;
  }
});
