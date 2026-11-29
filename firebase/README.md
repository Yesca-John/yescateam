# Firebase Directory Structure

This directory contains all Firebase-related configuration for YESCA Team project.

## 📁 Directory Structure

```
firebase/
├── .firebaserc              # Firebase project configuration
├── firebase.json            # Firebase services configuration
├── firestore.rules          # Firestore security rules
├── firestore.indexes.json   # Firestore composite indexes
├── storage.rules            # Cloud Storage security rules
└── functions/               # Cloud Functions
    ├── src/
    │   └── index.ts         # Cloud Functions code
    ├── package.json
    └── tsconfig.json
```

## 🔧 Configuration Files

### .firebaserc
Defines the Firebase project(s) to use:
- **Project**: `yesca-team`
- **Default**: Points to production project

### firebase.json
Configures Firebase services:
- **Firestore**: Database in `asia-south1` region
- **Storage**: Cloud Storage for files/images
- **Functions**: Node.js 22, TypeScript-based

## 🔐 Security Rules

### Firestore Rules (`firestore.rules`)
Role-based access control:
- **Super Admin**: Full access to everything
- **Admin**: Manage registrations, members, payments
- **Front Desk**: Register attendees, view data
- **Public**: Read announcements, devotionals; create registrations

### Storage Rules (`storage.rules`)
Path-based security:
- **Members photos**: Admin write, public read
- **Registration photos**: Public upload during registration
- **ID cards**: Admin manage, public read
- **Devotional/Game images**: Admin manage, public read

## ☁️ Cloud Functions

Cloud Functions handle server-side logic:

### Triggers
- `onRegistrationCreated` - Logs new registrations
- `onRegistrationLinked` - Updates member data when linked

### Callable Functions
- `getNextMemberId` - Generate unique member IDs (Admin only)
- `getNextRegistrationId` - Generate registration IDs
- `searchMemberByPhone` - Find members by phone number

## 🚀 Commands

### Deploy Security Rules
```bash
cd firebase
firebase deploy --only firestore:rules
firebase deploy --only storage:rules
```

### Deploy Cloud Functions
```bash
cd firebase/functions
pnpm install
pnpm run build
firebase deploy --only functions
```

### Deploy Everything
```bash
cd firebase
firebase deploy
```

### Test Locally (Emulator)
```bash
cd firebase
firebase emulators:start
```

### View Logs
```bash
firebase functions:log
```

## 📦 Cloud Functions Dependencies

The Functions directory has its own `package.json`:
- `firebase-admin` - Server-side Firebase SDK
- `firebase-functions` - Cloud Functions SDK
- TypeScript configuration

**Note**: Run `pnpm install` inside `/firebase/functions` to install function dependencies.

## 🌍 Region Configuration

All services are configured for `asia-south1` (Mumbai, India) region for optimal performance for users in Andhra Pradesh and Telangana.

## 🔄 CI/CD Integration

You can integrate Firebase deployment with GitHub Actions:

```yaml
# .github/workflows/firebase-deploy.yml
name: Deploy to Firebase
on:
  push:
    branches: [ main ]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - uses: actions/setup-node@v2
      - run: cd firebase/functions && npm install && npm run build
      - uses: w9jds/firebase-action@master
        with:
          args: deploy
        env:
          FIREBASE_TOKEN: ${{ secrets.FIREBASE_TOKEN }}
```

## 📊 Firestore Indexes

Composite indexes are defined in `firestore.indexes.json`. Add indexes as needed when queries require them.

Example:
```json
{
  "indexes": [
    {
      "collectionGroup": "registrations",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "camp_id", "order": "ASCENDING" },
        { "fieldPath": "registered_at", "order": "DESCENDING" }
      ]
    }
  ]
}
```

## 🛠️ Development Tips

1. **Test Rules Locally**: Use Firebase Emulator Suite before deploying
2. **Monitor Functions**: Check Firebase Console → Functions → Logs
3. **Cost Control**: `maxInstances: 10` prevents runaway costs
4. **Security**: Never commit `.firebaserc` with sensitive data
5. **Incremental Deploys**: Deploy only what changed (rules/functions/etc.)

## 📖 Resources

- [Firebase Documentation](https://firebase.google.com/docs)
- [Cloud Functions Guide](https://firebase.google.com/docs/functions)
- [Security Rules Reference](https://firebase.google.com/docs/rules)
- [Firestore Queries](https://firebase.google.com/docs/firestore/query-data/queries)

---

**Project**: YESCA Team - Youth Camp Management
**Firebase Project**: yesca-team
**Region**: asia-south1 (Mumbai)
