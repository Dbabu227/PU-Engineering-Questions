PU ENGINEERING QUESTIONS — GOOGLE + ADMIN PASSWORD SETUP

Files in this folder:
- index.html, style.css, script.js: website front end
- firebase-auth.js: Google student sign-in, one-time password linking, and admin verification
- FIRESTORE_RULES.txt: recommended Firestore security rules

FIREBASE CHECKS
1. Firebase Authentication > Sign-in providers: enable Google and Email/Password.
2. Authentication > Settings > Authorized domains: include dbabu227.github.io.
3. Keep the existing Google account. Do NOT create a second account with the same email.
4. Open the website's Administrator login modal.
5. Enter the same Google email in Admin email.
6. Enter a new password (at least 6 characters) in Password.
7. Click “Set up password for my existing Google account”.
8. In the Google popup, select the exact same Google account/email. Approve the sign-in.
9. The website links Email/Password to that Google account. Linking preserves the account's existing Firebase UID.
10. After the success message, click “Sign in as admin” with that email and the new password.

FIRESTORE ADMIN DOCUMENT
- Collection ID: admins (plural)
- Document ID: the EXISTING Google account UID shown in Firebase Authentication > Users
- Field: role | string | admin
- Optional field: email | string | the same admin email
Do not create a new UID or a second admins document when linking providers. The UID stays the same.

If the password linking succeeds but admin verification fails:
- Check that admins/{existing Google UID} exists.
- Check that role is a STRING with lowercase value admin.
- Publish FIRESTORE_RULES.txt or equivalent restrictive rules that allow the signed-in user to GET their own admins/{uid} document.
- Never share your password.

SECURITY / FUNCTIONAL LIMITATION
The current question bank, notices, and PDFs are still stored in browser localStorage by the existing prototype. This update fixes the account-linking and login flow; it does NOT migrate content to shared Firestore or PDFs to Firebase Storage. Those are separate development steps. Do not treat local browser storage as shared production storage.
