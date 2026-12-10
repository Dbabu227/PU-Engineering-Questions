// Firebase authentication for PU Engineering Questions.
// Students: Google provider. Administrators: email/password + Firestore allow-list.
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js";
import {
  getAuth, GoogleAuthProvider, signInWithPopup, onAuthStateChanged,
  signOut, signInWithEmailAndPassword, linkWithCredential,
  EmailAuthProvider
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
// Admin mode is entered only after the explicit email/password admin flow.
// A linked Google+Password account remains a normal student account on Google sign-in.
let authIntent = "student";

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
  authIntent = "student";
  sessionStorage.removeItem("pqcAdminSession");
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

$("adminLoginForm")?.addEventListener("submit", async event => {
  event.preventDefault();
  authIntent = "admin";
  sessionStorage.setItem("pqcAdminSession", "1");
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
    sessionStorage.removeItem("pqcAdminSession");
    const messages = {
      "auth/invalid-credential": "Email or password is incorrect. If this account was created with Google only, first use the password setup button below.",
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

// One-time setup: link an Email/Password credential to the existing Google account.
// Linking preserves the Google account UID, so the existing admins/{UID} document remains valid.
$("linkAdminPassword")?.addEventListener("click", async event => {
  const button = event.currentTarget;
  const email = $("adminEmail")?.value.trim();
  const password = $("adminPassword")?.value;
  const errorBox = $("adminLoginError");
  if (!email || !password) {
    errorBox.textContent = "Enter your existing Google email and choose a password in the Password box first.";
    return;
  }
  if (password.length < 6) {
    errorBox.textContent = "Choose a password with at least 6 characters.";
    return;
  }
  const original = button.textContent;
  button.disabled = true;
  button.textContent = "Connecting Google account…";
  errorBox.textContent = "";
  authIntent = "link";
  try {
    let user = auth.currentUser;
    if (!user || !user.providerData.some(item => item.providerId === "google.com")) {
      const result = await signInWithPopup(auth, googleProvider);
      user = result.user;
    }
    if ((user.email || "").toLowerCase() !== email.toLowerCase()) {
      throw new Error("The Google account you selected does not match the email entered above. Try again and select the correct Google account.");
    }
    if (user.providerData.some(item => item.providerId === "password")) {
      errorBox.textContent = "This account already has Email/Password enabled. You can now sign in as admin using that password.";
      return;
    }
    const credential = EmailAuthProvider.credential(email, password);
    const linked = await linkWithCredential(user, credential);
    let adminSnapshot;
    try {
      adminSnapshot = await getDoc(doc(db, "admins", linked.user.uid));
    } catch (firestoreError) {
      console.error("Admin document check after linking failed:", firestoreError);
      errorBox.textContent = "Password linked successfully, but Firestore could not verify the admins document. Check Firestore Rules and confirm admins/{this same UID} has role (string) admin.";
      return;
    }
    if (!adminSnapshot.exists() || adminSnapshot.data()?.role !== "admin") {
      errorBox.textContent = "Password linked successfully, but this account is not yet authorized as admin. Use the same existing Google UID as the admins document ID and set role (string) to admin.";
      return;
    }
    errorBox.textContent = "Password linked successfully! Your existing UID is unchanged. Now click ‘Sign in as admin’ using this email and password.";
  } catch (error) {
    console.error("Linking admin password failed:", error);
    const messages = {
      "auth/weak-password": "Choose a stronger password with at least 6 characters.",
      "auth/provider-already-linked": "Email/Password is already linked to this account. Sign in as admin.",
      "auth/credential-already-in-use": "That password credential is already linked to another Firebase account.",
      "auth/email-already-in-use": "This email is already linked to another account. Check that you selected the correct Google account."
    };
    errorBox.textContent = messages[error.code] || error.message || error.code || "Could not link the password.";
  } finally {
    authIntent = "student";
    button.disabled = false;
    button.textContent = original;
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
  if (authIntent === "link") return;
  if (authStateBusy) return;
  if (!user) {
    lastHandledUid = null;
    sessionStorage.removeItem("pqcAdminSession");
    showLogin();
    return;
  }
  const restoreAdmin = sessionStorage.getItem("pqcAdminSession") === "1";
  const wantsAdmin = authIntent === "admin" || restoreAdmin;
  const handleKey = `${user.uid}:${wantsAdmin ? "admin" : "student"}`;
  if (lastHandledUid === handleKey) return;
  authStateBusy = true;
  try {
    if (wantsAdmin) {
      let allowed = false;
      try {
        allowed = await verifyAdmin(user);
      } catch (firestoreError) {
        console.error("Admin role lookup failed:", firestoreError);
        if ($("adminLoginError")) {
          $("adminLoginError").textContent = "Could not verify admin permissions. Check Firestore Rules: this signed-in account must be allowed to read its own admins/{UID} document.";
        }
        showLogin();
        adminModal?.classList.remove("hidden");
        return;
      }
      if (!allowed) {
        sessionStorage.removeItem("pqcAdminSession");
        authIntent = "student";
        await signOut(auth);
        showLogin("This account is not registered as an admin. Check that admins/{UID} exists and role is the string admin.");
        adminModal?.classList.remove("hidden");
        return;
      }
      lastHandledUid = handleKey;
      authIntent = "admin";
      showAuthenticatedUser(user, "admin");
      return;
    }

    const providers = user.providerData.map(item => item.providerId);
    if (providers.includes("google.com")) {
      lastHandledUid = handleKey;
      showAuthenticatedUser(user, "student");
      return;
    }
    if (providers.includes("password")) {
      // Backward compatibility for password-only admin accounts.
      const allowed = await verifyAdmin(user);
      if (allowed) {
        lastHandledUid = handleKey;
        sessionStorage.setItem("pqcAdminSession", "1");
        showAuthenticatedUser(user, "admin");
        return;
      }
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
