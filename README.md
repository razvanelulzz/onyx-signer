# Onyx Signer

A responsive iOS IPA signing workspace. Signing uses zsign WebAssembly in a browser worker; no P12, private key or password is sent to the server. **Optional direct install is different:** when the user explicitly creates a link, the signed IPA is uploaded to the site and made accessible to anyone with the link. The IPA normally contains the provisioning profile, which can contain device identifiers and other metadata.

## Run the preview

```sh
# Signing and download; hosting disabled by default
python3 server.py

# Enable temporary direct-install hosting (use HTTPS for actual installation)
ONYX_ENABLE_INSTALL=1 python3 server.py
```

Open the preview at port 8001. Direct install requires a public, trusted HTTPS origin (and generally Safari on iPhone or iPad). The iframe preview or a private preview proxy may not be reachable by iOS's installer, so a real deployment is needed to confirm device installation. Use the site at the root of the HTTPS domain: `/api/install` and `/install/` are root-relative. Do not just upload the static files if you want the built-in hosting feature: `server.py` or an equivalent API/storage implementation is required. Static hosting alone supports browser signing and downloading, but not direct-install publishing.

## Deploying

`server.py` is a **development/demo service, not production-hardened**. Before public use, put it behind a trusted HTTPS reverse proxy and add authentication, abuse prevention, per-user rate limits and quotas, malware/content controls, monitoring, a retention/privacy policy, and suitable persistent storage. The service intentionally hosts user-provided binary files; don't expose anonymous uploads publicly without appropriate protections. Configure a trusted domain explicitly:

```sh
ONYX_ENABLE_INSTALL=1 ONYX_PUBLISH_TOKEN=YOUR_LONG_PRIVATE_CODE ONYX_PUBLIC_BASE_URL=https://your-domain.example PORT=8001 python3 server.py
```

`ONYX_PUBLIC_BASE_URL` must be the exact HTTPS origin (no trailing path). Configure the reverse proxy to pass the original Host and support the necessary upload size. Default retention is 24 hours; maximum upload size is 200 MiB, temporary total storage limit is 1 GiB, and the basic global limit is 20 uploads/hour. These are safety bounds, not a substitute for production access controls. Configure `ONYX_INSTALL_TTL` (seconds), `ONYX_MAX_UPLOAD_BYTES`, `ONYX_MAX_STORED_BYTES`, `ONYX_UPLOADS_PER_HOUR`, and `ONYX_INSTALL_DIR` as needed. Place the upload directory **outside** the static web root. The default is a directory under the system temp directory. Expired links are deleted periodically and when requested. Temporary files may disappear on server restart, host restart, spin-down, or ephemeral-storage eviction; the displayed expiry is a maximum, not a guarantee. Render Free loses them when it sleeps after 15 minutes idle.

If no public base is configured, the demo validates that the request's HTTPS Origin matches the Host header; the proxy must preserve Host. Set `ONYX_PUBLISH_TOKEN` to a long secret access code; the user must enter it before publishing an IPA. This protects the upload endpoint from casual anonymous use but is not full authentication or abuse prevention. Never commit the code or share it publicly. The site does not independently confirm that the provisioning profile and certificate match, that Apple trusts the certificate, or that the app can be installed. A generated URL is not a guarantee of successful installation.

## Using direct install

1. Turn on **Direct install · iOS only** in More control, then sign.
2. For a successful result, choose **Create iOS install link** to consent to uploading that signed IPA. The site generates a standard OTA manifest and a temporary `itms-services` link.
3. Open the link in Safari on an eligible iPhone/iPad. The profile, certificate, app ID, entitlements, distribution method and device registration must be compatible. Depending on distribution method, the user may need to trust a certificate in iOS Settings.

A signed IPA and manifest must be anonymously retrievable by the iOS installer over publicly trusted HTTPS. They cannot be blocked by passwords, preview-session authentication, or a self-signed TLS certificate. iOS does not tell this website why installation failed; check iOS device logs and credential/provisioning configuration. Anyone who knows a temporary link can access the IPA until it expires.

## Signing limitations and troubleshooting

- The P12 must contain the private key and the correct export password. A mobileprovision file has no password.
- A profile must match the signing certificate, bundle ID, entitlements, distribution type and, when required, the target device. Revoked/expired Apple credentials will not install.
- The bundled zsign build recognizes only certain Apple certificate issuer names. Unsupported issuers result in an error.
- Large apps may exceed browser or WASM memory limits, particularly on mobile. The nominal 2 GiB input limit is not a memory guarantee. Hosting has a separate, smaller limit.
- Android support means the website can run in Android browsers. It signs iOS IPAs, not Android APKs.
- zsign success is not independently verified by the page. The implementation blocks known unsupported-issuer failures but cannot guarantee that every signature, profile or installation will be valid.
- URL imports make a remote request; optional Google Fonts loads externally. Any site host that can change the JavaScript can change its behavior. Trust the deployment before using private signing material.

## Testing and attribution

A synthetic IPA was signed in headless Chromium; its Mach-O page hashes and detached CMS were independently checked using Python and OpenSSL. The temporary upload, manifest generation, and IPA retrieval were tested over a test HTTPS server. A real Apple-issued certificate and installation on a physical iOS device have not been tested.

zsign WASM build from Sylva Signer (MIT), zsign (MIT), OpenSSL, node-forge and JSZip. See `licenses/`. Inspired by Daisuke Signer; not affiliated with it or Apple.
