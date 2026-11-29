# Publish Onyx Signer on Render Free

This is a hobby/test setup, not a production-ready public upload service. Hosting providers may change their policies. Render Free runs one service without a credit card under current terms. Do not add payment details if you want to avoid overage charges: usage limits can cause suspension. Free services sleep after 15 minutes idle, taking approximately a minute to wake, and uploads are lost on sleep/restart/redeploy. **Install links can disappear much sooner than the maximum lifetime displayed.** See https://render.com/docs/free.

## 1. Put the project on GitHub

1. Download the Onyx deployment ZIP and extract it on your computer.
2. Make a free GitHub account and create a new repository named `onyx-signer`. Initialise it with a README so the browser uploader is available. Choose Private if you prefer.
3. In the repository select **Add file → Upload files**. Drag the extracted project's contents (including the `wasm`, `vendor` and `licenses` folders) into the page, not an extra enclosing `onyx-signer` folder. Confirm that `server.py`, `index.html`, and `requirements.txt` appear at the root. Commit the files.
4. Never upload your real IPA, P12, password, provisioning profile, or access code to the repository.

## 2. Create a Render web service

1. Create a free Render account at https://dashboard.render.com/register. In Render select **New → Web Service**, connect GitHub and select your `onyx-signer` repository. Authorize GitHub in Render's own interface; do not share your GitHub password with anyone.
2. Choose the **Free** instance type. For language/runtime select **Python**.
3. Set build command to `pip install -r requirements.txt` and start command to `python server.py`. Leave root directory blank because your files are at the repository root.
4. Add environment variable `ONYX_ENABLE_INSTALL` with value `1`. Add `ONYX_PUBLISH_TOKEN` with a long, private random access code of your choosing. This is not your P12 password. You will enter it on the site to create install links; don't commit or publicly share it.
5. Deploy. Wait for the deploy to finish, then open Render's free `https://...onrender.com` address. It has HTTPS; a custom domain is optional and may cost money separately.
6. If the site reports a domain mismatch, add `ONYX_PUBLIC_BASE_URL` with exactly your full Render HTTPS origin, for example `https://your-service.onrender.com` (no path or trailing slash), and redeploy.

The included `render.yaml` is also available if you prefer Render's Blueprint flow. It chooses the free plan and generates a private `ONYX_PUBLISH_TOKEN`; find that value in the service's Environment settings. Do not publish the token.

## 3. Test

1. Visit the published site; sign an IPA with a valid P12, its password, and a matching provisioning profile.
2. Turn on Direct Install before signing. After signing, select **Create iOS install link**, enter your private hosting access code, then press the button again. This uploads only the signed IPA; it may include your embedded provisioning profile.
3. Open the generated link in Safari on an eligible iPhone or iPad. The IPA/manifest need to be reachable anonymously over HTTPS. Real installation depends on Apple-valid, unrevoked, matching credentials and eligible devices; it has not been verified on a physical device.

## Costs and limitations

- Free web service hours are currently 750 per workspace per month. Render may suspend services if you hit a free usage limit; its terms can change. Render can bill bandwidth/build overages if a payment method is on file. Without a payment method, it suspends or stops new builds instead; check current policy and dashboard limits.
- Free service storage is temporary, not reliable 24-hour file hosting. Links can stop working when the server sleeps (15 minutes idle), restarts or redeploys. Open links promptly. A reliable persistent download service would need different storage and may require billing or a payment method.
- Publishing access codes protect uploads only; anyone with a generated link can download the IPA. The public endpoint is a demo, not a production-hardened service. Add appropriate authentication, rate limits, abuse controls and security review before opening it to the public. Avoid publishing apps or profiles containing sensitive information.
- The page runs signing in the browser, but hosting the signed app is a separate upload. Never send your P12 or password to anyone.
