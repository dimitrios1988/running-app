# iOS Setup — Running App

This guide covers the setup an iOS build needs outside this repository: the
Apple Developer portal, App Store Connect, OneSignal and Codemagic. None of it
needs a Mac. Codemagic builds, signs and uploads the app, and the Xcode project
in this repository already contains everything else.

## Order of work

Once for the team:

- the paid Apple Developer Program membership (below)
- the APNs key (section 2)
- the signing credentials for Codemagic (section 5)

For each client:

- the App IDs and the App Group (section 1)
- the OneSignal app (section 3)
- the Codemagic variable group and the App Store Connect app record (section 6)

Then run the client's iOS workflow in Codemagic and test the build through
TestFlight (section 7).

## Identifiers used throughout

The app is white-label: every client is a separate app with its own
identifiers, all derived from `appId` in `clients/<client>/config.json` (see
the [README](../README.md)).

| Thing | Value for a client | In the committed Xcode project |
| --- | --- | --- |
| App bundle ID | `<appId>` | `gr.weallrun.runningapp` |
| Notification Service Extension bundle ID | `<appId>.OneSignalNotificationServiceExtension` | `gr.weallrun.runningapp.OneSignalNotificationServiceExtension` |
| App Group | `group.<appId>.onesignal` | `group.gr.weallrun.runningapp.onesignal` |
| Minimum iOS version | 15.0 | 15.0 |

`scripts/build-client.js` writes the client's values into the Xcode project
and both entitlements files, so those always agree with each other. What it
cannot do is register them: they must match exactly in the Apple Developer
portal too. A mismatch in the App Group is the single most common reason
rich-media notifications fail silently.

## Prerequisite: paid Apple Developer Program membership

Push notifications **cannot** work without one. A free Apple account can sideload
the app for 7 days, but the Push Notifications capability is unavailable on free
provisioning profiles — `aps-environment` is gated behind paid membership
($99/yr, <https://developer.apple.com/programs/enroll/>).

This also gates Codemagic: its iOS builds create a signing certificate and
provisioning profiles through the App Store Connect API, which needs the paid
account.

## 1. Register the App ID (per client)

Apple Developer portal → Certificates, Identifiers & Profiles → Identifiers.

1. New identifier → App IDs → App.
2. Bundle ID: the client's `<appId>` (explicit, not wildcard).
3. Enable the **Push Notifications** capability.
4. Enable **App Groups**.
5. Register a second App ID for the extension:
   `<appId>.OneSignalNotificationServiceExtension`, with App
   Groups enabled. It does *not* need Push Notifications.
6. Identifiers → App Groups → register `group.<appId>.onesignal`,
   then assign it to both App IDs above (in each App ID, next to App Groups).

If you change an App ID's capabilities or App Group after its provisioning
profiles exist, Apple invalidates those profiles. Delete them under Profiles;
the next Codemagic build creates new ones.

## 2. Create the APNs Auth Key

Keys → new key → enable **Apple Push Notifications service (APNs)**.

Download the `.p8` — **Apple allows this exactly once**. Record alongside it:

- the **Key ID** (shown on the key page)
- your **Team ID** (Membership page)

One APNs key works for every app on the team and for both sandbox and
production, so this is a one-time step. It is not the App Store Connect API
key from section 5, although both are `.p8` files.

## 3. Configure OneSignal (per client)

Each client has its own OneSignal app; its App ID goes into
`oneSignal.appId` in the client's `config.json`.

OneSignal dashboard → the client's app → Settings → Platforms → Apple iOS (APNs).

Upload the `.p8`, enter the Key ID, Team ID, and the client's bundle ID
`<appId>`.

> **Android note:** OneSignal 5.x does not need `google-services.json` in the
> repo — it fetches FCM credentials from OneSignal's backend at runtime. If
> Android push is not working, the fix is in Settings → Google Android (FCM),
> where a Firebase Service Account JSON must be uploaded. The
> `google-services.json not found ... Push Notifications won't work` warning in
> the Gradle build log is generic Capacitor scaffolding and does not apply to
> this app.

## 4. Notification Service Extension target (already in the project)

There is nothing to do in Xcode: `ios/App/App.xcodeproj` already contains the
`OneSignalNotificationServiceExtension` target. It was written into
`project.pbxproj` by hand, the way Xcode would have added it, so a Mac is not
needed:

- Its files are the committed ones in
  `ios/App/OneSignalNotificationServiceExtension/`: `NotificationService.swift`,
  `Info.plist` and the entitlements file with the App Group.
- The `App` target builds it and embeds it (Embed Foundation Extensions).
- Its minimum deployment target is iOS 15.0, like the app's.
- It links **OneSignalExtension** from a package reference to
  `https://github.com/OneSignal/OneSignal-XCFramework` in the Xcode project.

That package reference has the same URL and version range (up to next major
from 5.2.0) as the `Package.swift` of `@onesignal/capacitor-plugin`. SwiftPM
therefore resolves one copy for both the app and the extension. If an upgrade
of the plugin moves to a new major version of OneSignal-XCFramework, change
`minimumVersion` in `project.pbxproj` to match, or package resolution fails.

The project is committed with the base identifiers from the table above.
`scripts/build-client.js` renames the extension together with the app for
every client. It rewrites each bundle ID that starts with the app's and keeps
the `.OneSignalNotificationServiceExtension` suffix. It also keeps the
extension's version and build number equal to the app's.

Each client needs the extension's App ID and the App Group from section 1
(steps 5 and 6) before its first iOS build.

Verify: send a OneSignal test push with an image attached. If the image renders,
the extension works. If only text appears, check that the extension's App ID
has App Groups enabled and that `group.<appId>.onesignal` is assigned to both
App IDs.

## 5. Signing credentials for Codemagic (once)

You don't create a certificate or provisioning profiles in the portal.
Codemagic creates them through the App Store Connect API: the distribution
certificate on the first iOS build, and a profile for each bundle ID when it
first needs one. It needs two things from you. The same values work for every
client on the team.

### App Store Connect API key

1. App Store Connect → Users and Access → Integrations → App Store Connect API.
   The first time, the Account Holder has to request access on that page.
2. Team Keys → **+** → a name such as `Codemagic`, access **App Manager** →
   Generate.
3. Download the key (`AuthKey_<Key ID>.p8`). **Apple allows this only once.**
4. Note the **Issuer ID** (above the list of keys) and the key's **Key ID**.

These are three of the Codemagic variables:

| Variable | Value |
| --- | --- |
| `APP_STORE_CONNECT_ISSUER_ID` | the Issuer ID |
| `APP_STORE_CONNECT_KEY_IDENTIFIER` | the Key ID |
| `APP_STORE_CONNECT_PRIVATE_KEY` | the whole contents of the `.p8` file |

### Certificate private key

Generate an RSA key in PowerShell, and press Enter twice when it asks for a
passphrase (the key must have none):

```powershell
ssh-keygen -t rsa -b 2048 -m PEM -f "$HOME\ios_distribution_private_key"
```

In Git Bash the same can be done without the prompts:
`ssh-keygen -t rsa -b 2048 -m PEM -f ~/ios_distribution_private_key -q -N ""`.
Don't use that line in Windows PowerShell: it drops the empty `""`, and
ssh-keygen stops with `option requires an argument -- N`.

Either way, the key is written to `ios_distribution_private_key` in your user
folder, outside the repository. Its whole contents, from
`-----BEGIN RSA PRIVATE KEY-----` to `-----END RSA PRIVATE KEY-----`, are the
value of `CERTIFICATE_PRIVATE_KEY`. The `.pub` file next to it is not needed.

The first iOS build creates a distribution certificate for this key, and later
builds find and reuse it.

- Use the same key for every client. With a different key per client, each
  client's first build creates another certificate, and Apple allows only a few
  distribution certificates per team.
- Back up the key file, for example in a password manager. Without it,
  Codemagic cannot use the certificate and tries to create a new one.

### In Xcode (only with a Mac)

`project.pbxproj` uses `CODE_SIGN_STYLE = Automatic` with no `DEVELOPMENT_TEAM`
set. On the first Xcode open, select the team under Signing & Capabilities for
both targets; Xcode writes `DEVELOPMENT_TEAM` into the project. Codemagic needs
none of this: the workflow applies its own profiles with
`xcode-project use-profiles`.

## 6. Codemagic (per client)

`codemagic.yaml` has an iOS workflow per client. It runs
`node scripts/build-client.js --platform ios`, which brands the project for
`CLIENT_NAME`, builds the web app and runs `npx cap sync ios`, then signs,
archives and uploads the IPA to App Store Connect. The build number is one
above the highest one already in App Store Connect. The workflow never submits
a build for App Store review; that stays a manual step in App Store Connect.

### Variable group

Create the client's environment variable group in Codemagic, named as in the
client's workflow (for example `segas_athina_half_marathon`), with every value
marked Secret. The [README](../README.md#variables) lists all of them; iOS
uses:

- the four signing values from section 5, the same in every client's group
- `AUTH_USERNAME`, `AUTH_PASSWORD` for the app's API login; **the build fails
  without them**, because they are compiled into the gitignored
  `src/app/secrets.ts`

The API URL and the OneSignal App ID are not secrets and live in the client's
`config.json`.

### App record in App Store Connect

The upload needs the client's app to exist in App Store Connect: Apps → **+** →
New App, platform iOS, the client's `<appId>` as the bundle ID (not the
extension's), and any unique SKU (the bundle ID works).

### Running the build

Start the client's iOS workflow in Codemagic and choose the branch. Builds
only start by hand.

The signing step fetches profiles for the client's bundle ID and for IDs that
extend it. The project contains the extension target (section 4), so the
extension's App ID from section 1 must be registered too, with App Groups, or
signing fails for that target.

`build-client.js` must keep running before the signing step: through
`npx cap sync ios` it writes files the Xcode project needs but git ignores,
such as the web build in `ios/App/App/public`, `capacitor.config.json` and
`config.xml`.

### If the first build fails

| The log says | Fix |
| --- | --- |
| `No profiles for '<appId>.OneSignalNotificationServiceExtension' were found` | Register the extension's App ID (section 1, step 5). |
| A profile `doesn't support the App Groups capability` or `doesn't include the com.apple.security.application-groups entitlement` | Assign the App Group to that App ID (section 1, step 6) and delete the App ID's old profiles under Profiles. |
| `You already have a current Distribution certificate or a pending certificate request` | The team has the maximum number of distribution certificates. Revoke one you no longer use under Certificates, then run the build again. |
| `Provided value is not a valid PEM encoded private key` | Paste the whole key file, including the `BEGIN` and `END` lines: the `.p8` file for `APP_STORE_CONNECT_PRIVATE_KEY`, the file from section 5 for `CERTIFICATE_PRIVATE_KEY`. |
| `Could not find an app with bundle id <appId>`, then the upload fails | Create the app record (above). |
| `Missing package product 'OneSignalExtension'`, or package resolution fails | See the version note in section 4. |

## 7. TestFlight

- **Export compliance.** In TestFlight, a new build shows *Missing Compliance*
  until the encryption question is answered in App Store Connect, and testers
  can't install it before then. If the app uses no encryption other than
  exempt kinds such as HTTPS, you can declare that once by adding
  `ITSAppUsesNonExemptEncryption` = `NO` to `ios/App/App/Info.plist`.
  App Store Connect then stops asking.
- **Internal testers.** In TestFlight, create an internal testing group and add
  the testers; they need access to the team in App Store Connect. They install
  the builds with the TestFlight app.
- **Push environment: nothing to change.** `ios/App/App/App.entitlements` keeps
  `aps-environment` set to `development`. Xcode sets this entitlement from the
  provisioning profile when it signs. A development profile gives `development`.
  An App Store profile, which every Codemagic build uses, gives `production`.
  So TestFlight and App Store installs register for production push.

## Verification checklist

Once a build is installed from TestFlight:

- [ ] App launches without crashing (proves the entitlements are valid).
- [ ] Settings → Notifications → Enabled ⇒ system permission prompt appears once.
- [ ] Device appears as a subscriber in the OneSignal dashboard within seconds.
- [ ] Test push arrives in foreground, background, and force-quit states.
- [ ] Push with an image renders rich media (proves the extension works).
- [ ] Push with `additionalData.deeplink` = a valid ID opens that notification.
- [ ] Push with a non-numeric `deeplink` opens the list instead of a blank view.
- [ ] Selfie feature opens the camera instead of crashing, and sharing attaches
      the photo.
- [ ] Toggling notifications off shows the subscriber as opted-out.
- [ ] Force-quit and relaunch leaves the subscriber opted-in (no opt-out flap).
