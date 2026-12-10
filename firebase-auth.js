// Firebase Google Authentication for Past Question Collection
// Firebase project configuration from the user's Firebase Web App.
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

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
const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: "select_account" });
const loginButton = document.getElementById("googleBtn");
const signOutButton = document.getElementById("signOut");

loginButton?.addEventListener("click", async () => {
  loginButton.disabled = true;
  const oldText = loginButton.innerHTML;
  loginButton.textContent = "Connecting to Google…";
  try {
    await signInWithPopup(auth, provider);
  } catch (error) {
    console.error("Google sign-in failed:", error);
    const message = error.code === "auth/unauthorized-domain"
      ? "This website domain is not authorized in Firebase Authentication settings."
      : error.code === "auth/popup-closed-by-user"
        ? "Sign-in was cancelled. Please try again."
        : "Google sign-in failed. Please check your Firebase settings and try again.";
    alert(message);
  } finally {
    loginButton.disabled = false;
    loginButton.innerHTML = oldText;
  }
});

signOutButton?.addEventListener("click", async () => {
  try { await signOut(auth); }
  catch (error) { console.error("Sign-out failed:", error); alert("Could not sign out. Please try again."); }
});

onAuthStateChanged(auth, user => {
  const loginScreen = document.getElementById("loginScreen");
  const portal = document.getElementById("app");
  if (user) {
    // Keep the current signed-in identity in the app's existing profile display.
    localStorage.setItem("pqcUser", JSON.stringify({ name: user.displayName || user.email || "Student", email: user.email || "", role: "student", uid: user.uid }));
    window.showApp?.();
  } else {
    localStorage.removeItem("pqcUser");
    portal?.classList.add("hidden");
    loginScreen?.classList.remove("hidden");
  }
});
