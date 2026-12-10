PU ENGINEERING QUESTIONS — FIREBASE LOGIN NOTES

Files in this folder:
- index.html, style.css, script.js: website front end
- firebase-auth.js: Google student sign-in + email/password admin sign-in
- FIRESTORE_RULES.txt: recommended Firestore security rules

IMPORTANT SETUP CHECKS
1. Firebase Authentication > Sign-in providers:
   - Google: enabled
   - Email/Password: enabled
2. Authentication > Settings > Authorized domains:
   - dbabu227.github.io
3. Authentication > Users:
   - The administrator account must exist as an Email/Password user.
4. Firestore Database > Data:
   - Collection ID: admins
   - Document ID: the exact Firebase Authentication UID of that admin account
   - Field: role | string | admin
   - Optional field: email | string | the same admin email
5. Firestore Database > Rules:
   - Review FIRESTORE_RULES.txt and publish those rules.
   - The admin must be allowed to GET their own admins/{UID} document.

If admin login is accepted but the portal does not open, check:
- Document ID exactly matches the UID shown in Firebase Authentication > Users.
- role is a STRING with lowercase value admin (not a map, boolean, or capitalized value).
- Firestore rules have been published and permit the signed-in user to read their own admin document.

SECURITY / FUNCTIONAL LIMITATION
The current question bank, notices, and PDFs are still stored in browser localStorage by the existing prototype. This update fixes the login flow and role verification; it does NOT yet migrate content to shared Firestore or PDF files to Firebase Storage. Those are separate next steps. Do not treat local browser storage as shared production storage.
