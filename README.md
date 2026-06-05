# Copilot Studio Agent — Custom Website + Teams with SSO

Deploy a single **Copilot Studio agent** to both a **custom website** and **Microsoft Teams**, with **Entra ID Single Sign-On (SSO)** on both channels. Users authenticate silently — no validation code required.

> **Key insight — order of operations matters.**  
> The Teams channel can only be added while the agent is set to "Authenticate with Microsoft" (the default). Once the channel is provisioned, you switch to "Authenticate manually" — the Teams channel stays active and the tile remains clickable on the Channels page, allowing you to configure SSO for both channels. Getting this order wrong means the Teams tile never appears as an available channel.

---

## Section 1 — Create the Agent and Add the Teams Channel

Do this **before** switching to manual authentication. A new agent defaults to "Authenticate with Microsoft", which is the only auth mode that allows adding the Teams channel through the Copilot Studio UI.

> **Reference:** [Connect and configure an agent for Teams and Microsoft 365](https://learn.microsoft.com/en-us/microsoft-copilot-studio/publication-add-bot-to-microsoft-teams)

### 1.1 Create and Publish the Agent

1. Open [Copilot Studio](https://web.powerva.microsoft.com)
2. Create a new agent (or use an existing one)
3. Leave authentication at the default: **Authenticate with Microsoft**
4. Click **Publish** — the agent must be published at least once before you can add channels

### 1.2 Add the Teams and Microsoft 365 Copilot Channel

1. In Copilot Studio → top menu → **Channels**
2. Click the **Teams and Microsoft 365 Copilot** tile (it should be clickable since auth is still "Authenticate with Microsoft")
3. Optionally select **Make agent available in Microsoft 365 Copilot**
4. Click **Add channel**
5. Wait for the channel to provision

### 1.3 Copy the Teams Bot App ID

You will need this value later to configure the Application ID URI for Teams SSO.

1. In the Teams channel configuration panel, click **Edit details** → expand **More**
2. Copy the **App ID** value — save it somewhere (this is the Teams Bot App ID)
3. Click **Close**

> **Why do this now?** You need the Teams Bot App ID to construct the `api://botid-{teamsAppId}` URI used throughout the rest of the setup. The Teams channel remains active and the tile stays clickable on the Channels page even after switching to manual auth.

---

## Section 2 — Create the Agent App Registration (App #1)

This app registration represents the Copilot Studio agent's identity. It is used for both the custom website SSO and Teams SSO.

> **Reference:** [Configure user authentication with Microsoft Entra ID](https://learn.microsoft.com/en-us/microsoft-copilot-studio/configuration-authentication-azure-ad)

### 2.1 Register the App

1. Go to [Azure Portal](https://portal.azure.com) → **Entra ID** → **App registrations** → **New registration**
2. Name it something like `My Agent Auth`
3. **Supported account types**: Single tenant
4. Click **Register**
5. On the **Overview** page, note the **Application (client) ID**

### 2.2 Set the Application ID URI (Teams SSO Format)

The Application ID URI must use the Teams Bot App ID format so Teams SSO works. This also works for custom website SSO.

1. Go to **Expose an API** → next to **Application ID URI**, click **Set**
2. Enter: `api://botid-{teamsAppId}`  
   *(Replace `{teamsAppId}` with the App ID you copied in Section 1.3)*
3. Click **Save**

> **Example:** If your Teams App ID is `a1b2c3d4-e5f6-7890-abcd-ef1234567890`, the URI would be:  
> `api://botid-a1b2c3d4-e5f6-7890-abcd-ef1234567890`

### 2.3 Add a Custom Scope

1. Under **Expose an API** → **Scopes**, click **Add a scope**

| Field | Value |
|---|---|
| Scope name | `access_as_user` |
| Who can consent | Admins and users |
| Admin consent display name | `Access as user` |
| Admin consent description | `Allows the app to sign the user in` |
| State | Enabled |

2. Click **Add scope**
3. Note the full scope URI: `api://botid-{teamsAppId}/access_as_user`

### 2.4 Add the Bot Framework Redirect URI

1. Go to **Authentication** → **Add a platform** → **Web** *(not SPA)*
2. Add redirect URI: `https://token.botframework.com/.auth/web/redirect`
3. Click **Configure**

### 2.5 Set Token Version to v2

1. Go to **Manifest** → find `"accessTokenAcceptedVersion"` → change from `null` to `2` → **Save**

### 2.6 Generate a Client Secret

1. Go to **Certificates & secrets** → **New client secret**
2. Set an expiry (e.g., 12 months) → **Add**
3. **Copy the secret Value immediately** — it won't be shown again

### 2.7 Add API Permissions

1. Go to **API permissions** → **Add a permission** → **Microsoft Graph** → **Delegated permissions**
2. Add: `openid`, `profile`, `User.Read`
3. Click **Grant admin consent for {your tenant}** → **Yes**

### 2.8 Authorize Client Applications

Under **Expose an API** → **Authorized client applications**, add the following three client application IDs, checking the `access_as_user` scope for each:

| Client ID | Purpose |
|---|---|
| *(App #2's client ID — created in Section 3)* | Your custom website canvas app |
| `1fec8e78-bce4-4aaf-ab1b-5451cc387264` | Microsoft Teams mobile/desktop |
| `5e3ce6c0-2b1f-4285-8d4b-75ee78787346` | Microsoft Teams web |

> **Note:** You will come back to add App #2's client ID after creating it in Section 3. The two Teams GUIDs are the same across all tenants — they are Microsoft's published Teams client IDs.

---

## Section 3 — Create the Canvas App Registration (App #2)

This is the app registration used by MSAL in the browser to authenticate users on your custom website.

> **Why two registrations?**  
> App #2 authenticates the user in the browser and requests a token *for* App #1's API scope. App #1 validates this token for SSO. Reusing the same registration for both is a security anti-pattern.

> **Reference:** [Configure single sign-on with Microsoft Entra ID](https://learn.microsoft.com/en-us/microsoft-copilot-studio/configure-sso)

### 3.1 Register the App

1. Go to **Entra ID** → **App registrations** → **New registration**
2. Name it `CopilotStudioCanvasApp`
3. **Supported account types**: Single tenant
4. Click **Register**
5. On the **Overview** page, note the **Application (client) ID** and **Directory (tenant) ID**

### 3.2 Configure SPA Platform

1. Go to **Authentication** → **Add a platform** → **Single-page application (SPA)**
2. Under **Redirect URIs**, add: `http://localhost:3066`  
   *(Add your production URL when deploying)*
3. Enable both:
   - ✅ Access tokens (used for implicit flows)
   - ✅ ID tokens (used for implicit and hybrid flows)
4. Click **Configure**

### 3.3 Add API Permissions

1. Go to **API permissions** → **Add a permission** → **Microsoft Graph** → **Delegated permissions**
2. Add: `openid`, `profile`, `User.Read`
3. Click **Grant admin consent for {your tenant}** → **Yes**

### 3.4 Authorize This App on App #1

Go back to **App #1** → **Expose an API** → **Authorized client applications** → **Add a client application**:

1. Paste App #2's **Application (client) ID**
2. Check the `access_as_user` scope checkbox
3. Click **Add application**

> If you already added the Teams client IDs in Section 2.8, you should now see three authorized client applications listed.

---

## Section 4 — Switch to Manual Authentication

Now that the Teams channel is provisioned and both app registrations are created, switch the agent to "Authenticate manually" to enable custom website SSO via Direct Line.

> **Reference:** [Configure user authentication in Copilot Studio](https://learn.microsoft.com/en-us/microsoft-copilot-studio/configuration-end-user-authentication)

### 4.1 Configure Authentication in Copilot Studio

1. Open your agent in [Copilot Studio](https://web.powerva.microsoft.com)
2. Go to **Settings** → **Security** → **Authentication**
3. Select **Authenticate manually**
4. Fill in the fields:

| Field | Value |
|---|---|
| Service provider | Microsoft Entra ID V2 |
| Client ID | Application (client) ID from App #1 |
| Client secret | Secret value from Section 2.6 |
| Scopes | `profile openid` |
| Token exchange URL | `api://botid-{teamsAppId}/access_as_user` |

5. Click **Save**

> **Important:** The Token exchange URL must exactly match the scope URI from App #1's Expose an API page, including the `api://botid-{teamsAppId}` prefix.

### 4.2 Configure the Direct Line Channel

1. In Copilot Studio → **Settings** → **Security** → **Web channel security**
2. Copy **Secret 1** — you may need this for troubleshooting (the web app uses the token endpoint instead)

### 4.3 Publish the Agent

1. Click **Publish** — authentication changes only take effect after publishing

> After publishing, the **Teams and Microsoft 365 Copilot** channel remains active and the tile stays clickable on the Channels page.

---

## Section 5 — Configure Teams SSO

With manual authentication on and the Teams channel already provisioned, configure the SSO settings so Teams users authenticate silently.

> **Reference:** [Configure SSO for agents in Microsoft Teams](https://learn.microsoft.com/en-us/microsoft-copilot-studio/configure-sso-teams)

### 5.1 Add SSO Details to the Teams Channel

1. In Copilot Studio → top menu → **Channels** → click the **Teams and Microsoft 365 Copilot** tile
2. Click **Edit details** → expand **More**
3. Fill in:

| Field | Value |
|---|---|
| **AAD application's client ID** | App #1's Application (client) ID |
| **Resource URI** | `api://botid-{teamsAppId}` (the Application ID URI from Section 2.2) |

4. Click **Save**, then **Close**

### 5.2 Publish Again

1. Click **Publish** to apply the Teams SSO configuration

---

## Section 6 — Deploy to Teams via App Manifest

When using "Authenticate manually" alongside a custom website, the Copilot Studio one-click Teams publish does **not** work. You must deploy via the Teams app manifest.

> **Reference:** [Download the Teams app manifest for an agent](https://learn.microsoft.com/en-us/microsoft-copilot-studio/publication-add-bot-to-microsoft-teams#download-the-teams-app-manifest-for-an-agent-advanced)

> **Note from Microsoft docs:**  
> *"If you're using Teams SSO authentication with the manual authentication option, and also using the agent on custom websites at the same time, you must deploy the Teams app by using the app manifest."*

### 6.1 Download the App Manifest

1. In Copilot Studio → top menu → **Channels** → click the **Teams and Microsoft 365 Copilot** tile
2. Click **Availability options** → **Download .zip**
3. The manifest zip is saved to your downloads folder

### 6.2 Upload to Teams

**For tenant-wide deployment** (recommended for production):

1. Go to [Microsoft Teams Admin Center](https://admin.teams.microsoft.com) → **Teams apps** → **Manage apps** → **Upload new app**
2. Upload the manifest zip
3. Users can find and install the agent from the Teams app store

**For personal testing:**

1. Open Teams → **Apps** → **Manage your apps** → **Upload a custom app**
2. Upload the manifest zip
3. Click **Add** to install it for yourself

### 6.3 Verify Teams SSO

1. Open the agent in Teams
2. Send any message
3. Teams should authenticate the user automatically via SSO — no login prompt should appear
4. If users see a sign-in prompt, verify:
   - The **Resource URI** and **AAD application's client ID** in the Teams channel settings are correct (Section 5.1)
   - The **Token exchange URL** in the auth settings matches the scope URI (Section 4.1)
   - The agent has been **republished** after all changes
   - The Teams client IDs are authorized on App #1 (Section 2.8)

> **Known issue from Microsoft docs:** *"If you first published your agent by using manual authentication without Teams SSO, the agent in Teams continuously prompts users to sign in."* — If this happens, remove the agent from Teams, republish, and redeploy via the manifest.

---

## Section 7 — Custom Website: Project Setup and Running

This section sets up the custom web app that connects to the same Copilot Studio agent via Direct Line with SSO.

### 7.1 Prerequisites

- [Node.js 20+](https://nodejs.org/) (v20.6 or later for native `--env-file` support)
- Sections 1–4 completed (agent published with manual auth)

### 7.2 Configure Environment Variables

1. Copy `.env.example` to `.env` (or edit `.env` directly):

```bash
copy .env.example .env
```

2. Fill in all values in `.env`:

```env
PORT=3066

# Azure Portal → Entra ID → App registrations → CopilotStudioCanvasApp (App #2)
CLIENT_ID=<App #2 Application (client) ID>
TENANT_ID=<Directory (tenant) ID>

# Copilot Studio → Channels → Custom Website → Token Endpoint → Copy
TOKEN_ENDPOINT=https://<environment>.environment.api.powerplatform.com/powervirtualagents/botsbyschema/<schema>/directline/token?api-version=2022-03-01-preview
```

#### Where to find each value

| Variable | Where to find it |
|---|---|
| `CLIENT_ID` | Azure Portal → Entra ID → App registrations → **CopilotStudioCanvasApp** → Overview → Application (client) ID |
| `TENANT_ID` | Azure Portal → Entra ID → App registrations → **CopilotStudioCanvasApp** → Overview → Directory (tenant) ID |
| `TOKEN_ENDPOINT` | Copilot Studio → your agent → **Channels** → **Custom Website** → **Token Endpoint** → Copy |
| `PORT` | Any available port on your machine (default: `3066`) |

> **Can't find a "Token Endpoint"?** Newer Copilot Studio shows a **Connection string** instead. Derive the token endpoint from it:
>
> Connection string format:
> ```
> https://{environment}/copilotstudio/dataverse-backed/authenticated/bots/{schema}/conversations?api-version={ver}
> ```
> Token endpoint format:
> ```
> https://{environment}/powervirtualagents/botsbyschema/{schema}/directline/token?api-version={ver}
> ```
> **Rule:** replace `/copilotstudio/dataverse-backed/authenticated/bots/` → `/powervirtualagents/botsbyschema/`  
> and replace `/conversations` → `/directline/token`

> **Note:** `TOKEN_ENDPOINT` is a public URL — it does not contain any secret.  
> Do **not** commit `.env` to source control. It is already listed in `.gitignore`.

### 7.3 Run the Server

```bash
node --env-file=.env server.js
```

Then open your browser to:

```
http://localhost:3066
```

### 7.4 Usage

1. Click **Sign in** — an Entra ID login popup appears
2. Authenticate with your Microsoft account
3. The chat loads automatically — you are signed in silently (no validation code required)
4. Click **Sign out** to end the session

---

## Architecture Overview

```
                     ┌──────────────────────────────────┐
                     │        Copilot Studio Agent       │
                     │    (Authenticate manually +       │
                     │     Entra ID V2)                  │
                     └────────┬──────────────┬───────────┘
                              │              │
                    Direct Line          Teams Channel
                     (token)            (Bot Framework)
                              │              │
               ┌──────────────┘              └──────────────┐
               ▼                                            ▼
   ┌──────────────────────┐                    ┌────────────────────┐
   │   Custom Website     │                    │   Microsoft Teams  │
   │   (index.html)       │                    │                    │
   │                      │                    │   SSO via bot ID   │
   │  MSAL (App #2)       │                    │   + app manifest   │
   │  WebChat + Direct    │                    │                    │
   │  Line SSO            │                    │   api://botid-xxx  │
   └──────────────────────┘                    └────────────────────┘

Both channels share:
  • App #1 (agent identity + Entra ID auth)
  • Application ID URI: api://botid-{teamsAppId}
  • Scope: access_as_user
  • Token exchange URL: api://botid-{teamsAppId}/access_as_user
```

### Custom Website SSO Flow

```
Browser (index.html)
  │
  ├─ MSAL (App #2)         ← signs user in via Entra ID popup
  │
  ├─ GET TOKEN_ENDPOINT     ← gets Direct Line token from Copilot Studio
  ├─ GET regionalchannelsettings ← gets regional Direct Line URL
  │
  ├─ WebChat.createDirectLine(domain, token)
  │                         ← connects to regional Direct Line endpoint
  │
  └─ Store middleware
       ├─ Bot sends OAuthCard
       ├─ MSAL acquireTokenSilent(resourceUri)
       └─ postActivity signin/tokenExchange ← SSO completes silently

server.js (Node.js)
  └─ Serves index.html with .env values injected as template variables
```

## File Structure

```
copilot-chat/
├── index.html      # Web chat UI with MSAL SSO
├── server.js       # Static file server with .env template injection
├── .env            # Environment variables (not committed)
├── .env.example    # Template for .env
├── .gitignore      # Excludes .env
└── README.md       # This file
```

---

## Troubleshooting

### Teams tile is grayed out / not available

If the Teams and Microsoft 365 Copilot tile is not clickable, the channel was never added. The channel can only be added while the agent is set to "Authenticate with Microsoft". To fix:

1. Temporarily switch to **Authenticate with Microsoft** → Save → Publish
2. Go to **Channels** → click the **Teams and Microsoft 365 Copilot** tile → **Add channel**
3. Copy the App ID from Edit details → More
4. Switch back to **Authenticate manually** → Save → Publish

Once added, the Teams channel stays active and the tile remains clickable regardless of auth mode.

### Teams users see a sign-in prompt instead of SSO

- Verify App #1's **Application ID URI** is `api://botid-{teamsAppId}` (not `api://{clientId}`)
- Verify the **Token exchange URL** in Copilot Studio auth settings matches: `api://botid-{teamsAppId}/access_as_user`
- Verify the **AAD application's client ID** and **Resource URI** are set in the Teams channel settings
- Verify both Teams client IDs are authorized on App #1's Expose an API page
- Republish the agent and redeploy the app manifest

### Custom website SSO shows a validation code prompt

- Verify App #2's client ID is authorized on App #1's Expose an API page
- Verify the **Token exchange URL** in Copilot Studio auth settings is set
- Verify MSAL is configured with App #2's client ID and tenant ID
- Check the browser console for `[SSO]` log messages — the `resourceUri` in the OAuthCard should match the scope on App #1

### Known limitations

- Group chats and meeting chats in Teams do **not** support manual authentication with SSO. Only 1:1 chats are supported.
- The Copilot Studio one-click Teams publish does not work when manual auth + custom website are both configured. Always use the app manifest.
- After switching auth modes, it may take a few hours for Teams to pick up the change. Users can type `start over` in the chat to force a new session.
