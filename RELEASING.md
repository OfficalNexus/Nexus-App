# Releasing Nexus

New versions go out in two steps, so a bug only reaches a few people first.

1. **Beta.** Only people who turned on "Beta updates" in Nexus Settings are offered the new version.
2. **Everyone.** When you are happy with it, you promote it and everyone else gets it.

## Step by step

1. Change the code. In `package.json`, raise `"version"` (for example 2.3.0 to 2.3.1).
2. Commit to `main`, then tag and push:
   `git tag v2.3.1 && git push origin main v2.3.1`
3. Wait for the **Release Nexus** workflow (Actions tab) to finish. It builds the installer and publishes it on GitHub as a **pre-release**. That is the beta stage.
4. On a PC with Beta updates turned on, open Nexus and click the refresh button. It should find and download the new version. Use it for a while.
5. When it is good, go to **Actions, Promote release to everyone, Run workflow**, and type the tag (`v2.3.1`). Everyone is then offered the update.

You can also promote by hand: open the release on GitHub, click Edit, untick "Set as a pre-release", tick "Set as the latest release", then Update release.

## Good to know

- To skip beta for an urgent fix, run the promote step right after the release workflow finishes.
- If the beta is bad, delete the release on GitHub before promoting it. Beta users who already updated keep that version, so ship a fixed version quickly.
- The tag must match the version in `package.json`, or the workflow stops on purpose.
- Each release page shows the SHA-256 of the installer, so people can check their download.
- Nexus checks for updates when it starts and every 4 hours. Beta users see a new pre-release the next time it checks.

## About the "Windows protected your PC" warning

That screen is Microsoft SmartScreen. It does not mean Nexus is a virus. It appears for installers that are unsigned or that not many people have downloaded yet.

No change to the app's code can switch it off. What Microsoft documents is this:

- Unsigned installers must build their reputation again with every new version. Signed installers can build reputation on the certificate, so new versions signed by the same certificate may avoid the warning.
- Reputation grows as more people download and run the file. It cannot be bought or requested. EV certificates no longer give instant reputation.
- A signed installer can still show a warning at first, but it then shows your verified publisher name instead of "Unknown publisher".
- On Windows 11, Smart App Control can block unsigned programs outright unless they already have a good reputation.

Your options:

- **Azure Artifact Signing** (formerly Trusted Signing): $9.99 per month for up to 5,000 signatures. Individual developers must be located in the USA or Canada. Organizations can sign up from the USA, Canada, the EU, the UK, Australia, New Zealand, Japan, South Korea, Singapore, Switzerland, Norway and Israel. Check the Azure documentation for the current list.
- **A normal code-signing (OV) certificate** from a certificate company. Microsoft's guidance lists roughly $150 to $300 per year, and it works worldwide.
- Updates that Nexus downloads by itself usually avoid this screen, because they are not downloaded by a web browser. Only the first install from a browser normally shows it.
- Sign every release with the same certificate, and do not change the installer after it is signed.

### Turning signing on in GitHub

The release workflow already knows how to sign. With nothing set up it builds an unsigned installer, exactly as before. Add these in GitHub under Settings, Secrets and variables, Actions.

For Azure Artifact Signing, add these **secrets**: `AZURE_TENANT_ID`, `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET`.
And these **variables**: `AZURE_SIGN_ENDPOINT`, `AZURE_SIGN_ACCOUNT`, `AZURE_SIGN_PROFILE`, `AZURE_SIGN_PUBLISHER`.

For a certificate file (.pfx), add these **secrets**: `WINDOWS_CERT_PFX_BASE64` (the file converted to base64) and `WINDOWS_CERT_PASSWORD`.

When signing is on, the workflow checks that the installer's signature is valid and stops if it is not.
