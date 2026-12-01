# AGENTS.md

A field guide to PalMirror for AI coding agents (and humans who like long docs).
The user-facing tour is in [README.md](README.md). This file covers how the app works inside, where things live, and what will bite you.

---

## 1. What PalMirror is

PalMirror is a **client-side, mobile-first AI roleplay app** built with Next.js. Users chat with characters through **any OpenAI-compatible API**, straight from the browser. There's no PalMirror backend storing data. Everything persistent lives on the user's device: plain settings in `localStorage`, and chats, keys and memories in an **encrypted IndexedDB store** ("PalMirror Secure").

On top of plain chat, the **PalMirror Experience** adds:

| System | One-liner | Main code |
|---|---|---|
| Dynamic statuses | Live readouts (`Mood=…`) appended to each reply | `utils/systemMessageGeneration.ts`, `MessageCard.tsx` |
| Invocations | Character-triggered sounds and images via backtick tags | `MessageCard.tsx`, `app/experience/create` |
| **Domains** | Persistent memories, attributes, timesteps and continuity across many chats | `utils/domainData.ts`, `app/experience/domain` |
| **Worlds** | Domains with a narrator, multi-character cast, objects and actions | `worldConfig` in `types/EEDomain.ts`, `utils/worldDialogue.ts`, `utils/worldActions.ts` |
| **Visual Novel mode** | Sprites, poses, locations and a dialogue box driven by stage directions | `utils/vnSprites.ts`, `utils/domainInstructionShaping/vn*`, `components/chat/vn/` |

Nearly all "intelligence" is **prompt engineering plus tag parsing**: the app tells the model to emit structured tags (`<NEW_MEMORY …>`, `<ATR_CHANGE …>`, `STATUS:` blocks, `[bg: …]`), then parses them out of the stream. See [§7](#7-the-tag-protocol).

---

## 2. Commands

```bash
npm install
npm run dev      # Next dev server with Turbopack, http://localhost:3000
npm run build    # production build
npm run start    # serve the production build
npm run lint     # next lint (ESLint, next config)
npx tsc --noEmit # type check (no npm script for this)
```

- Node **20.9+**.
- There is **no test suite.** Verification is type check, lint, then using the app in a browser (see [§16](#16-how-to-verify-a-change)).
- `out/` is a static-export build artifact and `app/test/` is a local scratch area. Both are gitignored, so don't commit them.

---

## 3. Ground rules for agents

1. **Don't add code comments** unless they explain a non-obvious *why*. The maintainer prefers self-explanatory code. Leave existing comments alone.
2. **Mobile first.** Test at phone width (around 390×844). Prefer **bottom sheets (`Drawer`)** for mobile screens.
3. **Reuse the house components:** `components/ui/*` (shadcn-style Radix wrappers), `Drawer` (vaul), `AnimateChangeInHeight`, `PMNotify` (`usePMNotification`), `devLog`, `PLMGlobalConfigServiceInstance`. Don't bring in a new UI or toast library.
4. **Never weaken PalMirror Secure.** Don't store secrets (API keys, chat content, memories) in `localStorage`, logs or URLs. Secrets go through `setSecureData`.
5. **Prompts are product.** The system-instruction strings in `utils/` are tuned carefully. Change them deliberately and test with a real model, because a small wording change can break tag emission.
6. **Keep diffs small.** `app/chat/page.tsx` (~2.5k lines), `components/messages/MessageCard.tsx` (~1.4k) and `app/experience/domain/page.tsx` (~2k) are huge. Make surgical edits, don't reformat, and don't reorganize without being asked.
7. **No new dependencies** for things a few lines can do.
8. **Client-only.** Pages are `"use client"`. Guard anything that touches `window`, `localStorage` or `crypto.subtle` against SSR (`typeof window === "undefined"`).

---

## 4. Repository map

```
app/
  layout.tsx                 provider tree, Sidebar, PageTransition
  page.tsx                   home: Secure unlock (PIN/password/passkey), chat list, character setup, platform import
  discover/page.tsx          Discover (hero, Must-trys / Popular / tag rows, search)
  search/page.tsx            legacy search (deprecated in favour of Discover)
  chat/page.tsx              THE chat screen: send pipeline, tag extraction, domain hooks, VN player
  experience/create/         Experience character creator (AI personality writer, statuses, invocations, domain attributes, export)
  experience/domain/         Domain and World hub: chats/chapters, memories, guide, flashcards, branches, summaries, cast, objects, VN setup
  experience/world/create/   9-step World wizard
  secure/page.tsx            PalMirror Secure setup/removal, passkeys, checkpoints
  settings/page.tsx          personas, global config toggles, image generation settings
  sw.ts                      Serwist service worker source (built to public/sw.js)
components/
  chat/                      ChatHeader, ChatSettings (providers/profiles/cascade/theme), MessageInput, AddWorldSpeakerDialog
  chat/bars/                 SuggestionBar (currently not reachable from the UI), DeveloperBar
  chat/vn/DialogueBox.tsx    VN dialogue box
  messages/MessageCard.tsx   one message: rendering, swipes, rewrite options, statuses, invocations, alt greetings
  domains/                   attribute bars, chapter/chat cards, flashcards, world character/object editors, VN sprites/locations
  homescreen/                Sidebar (incl. file import), DiscoverHero, catalog, search area, character drawer
  modals/                    SetupCharacter, MakeReplyModal ("Suggest replies"), SkipToSceneModal, NewcomerDrawer
  notifications/             PMNotification (toasts), Memory and Attribute notification overlays
  secure/, keypad/           unlock prompt, PIN keypad
  settings/                  image generation settings and test panel
  ui/                        shadcn/Radix primitives (button, dialog, drawer, context-menu, …)
  utilities/                 typewriter, stopwatch, token counter, AnimateHeight/Size, CardStack, SlideToConfirm
context/
  PLMGlobalConfig.tsx        global config provider (localStorage PLMGC_*)
  PLMGlobalConfigService.ts  singleton accessor usable outside React
  PLMSecureContext.tsx       Secure API: setKey/verifyKey/get/setSecureData/…
  PLMSecureWebAuthnContext.tsx passkey registration and auth
  PLMRecSystemContext.tsx    tag-based recommendations (RecProvider / usePalRec)
  PalMirrorThemeProvider.tsx chat bubble themes (Original / Sunset / Oceans)
  zustandStore/              small zustand stores (sidebar, chat settings scale)
utils/
  systemMessageGeneration.ts builds the chat system prompt
  domainData.ts              all Domain/World persistence and recall builders
  domainInstructionShaping/  prompt templates: attributes, memories, timesteps, recall, guide, world narrator, VN script/sprites/backgrounds, summarizers, premise
  palMirrorSecureUtils.ts    encrypted IndexedDB layer (with decrypt cache)
  palMirrorSecureSession.ts  in-memory session key and unlock URL helpers
  cryptoUtils.ts             PBKDF2 → AES-GCM helpers
  portableAi.ts              one-shot AI calls outside the chat page (generators)
  imageGeneration*.ts        OpenAI-compatible image generation (chat or images endpoint)
  vnSprites.ts, spriteCutout.ts VN assets and background removal
  worldDialogue.ts           parses **Name:** speaker markers into segments
  worldActions.ts            DO/SAY/ASK/STORY prefixes and second-person rewriting
  searchUtils.ts             chub.ai and JannyAI search
  dbExporter.ts              checkpoints (zip of localStorage and every IndexedDB)
  regenOptInfluence.ts       Flexible…Strict rewrite influence levels
  palmirrorProprietarySysInst.ts "P3", the optional in-character system prompt
types/
  CharacterData.ts           CharacterData, ChatMetadata, DynamicStatus, Invocation
  EEDomain.ts                EXDomain, memories, attributes, timesteps, flashcards, WorldConfig
  ApiProfile.ts, UserPersonality.ts
pages/api/fetch/jannyCharacter.ts  the only server route: proxy-fetches a JannyAI character
store/                       JannyTags (tag list), developerLogs (zustand, devLog)
processor/invocations.ts     empty placeholder
.github/readme/              README media (GIFs, SVG banners)
```

Provider order in `app/layout.tsx` (outermost first):
`PLMGlobalConfigProvider → PLMSecureProvider → RecProvider → WebAuthnProvider → PMThemeProvider → ThemeProvider (next-themes) → PMNotificationProvider → MemoryNotificationProvider → AttributeNotificationProvider → Sidebar + PageTransition(children)`.

---

## 5. Data model

### Character (`types/CharacterData.ts`)

```ts
interface CharacterData {
  image: string;                 // data URL or remote URL
  name: string;
  personality: string;
  initialMessage: string;
  scenario: string;
  userName: string;              // {{user}} replacement in the UI
  userPersonality: string;
  tags: string[];                // also feeds recommendations
  alternateInitialMessages: string[] | { name; initialMessage }[];
  plmex: {                       // "PalMirror EXperience"
    domain?: EXDomain;
    dynamicStatuses: { key; name; defaultValue }[];
    invocations: { key; type: "sound" | "image"; trigger; condition; data }[];
  };
}

interface ChatMetadata extends CharacterData {
  id: string; lastUpdated: string;
  associatedDomain?: string;     // set on chats that live inside a domain
  entryTitle?: string;           // chat/chapter name
  timesteps?: DomainTimestepEntry[];
  parentChapterId?: string;      // continuation chapters (worlds)
  cast?: string[];               // chapter focus characters (worlds)
}
```

### Domain and World (`types/EEDomain.ts`)

```ts
interface EXDomain {
  active: boolean;
  memories: { key; memory; state: "remembering" | "forgotten"; lifetime; associatedMessage }[];
  attributes: { key; attribute; value; history: { associatedMessage; change }[]; target? }[];
  childrenBranches?: string[];
  associatedDomainByBranch?: string;
  guide?: string;
  flashcards?: { id; content; frequency; chance; distance }[];
  usedWorldSumId?: string;
  worldSummary?: { id; summary; timestamp; lastChat }[];
  worldType?: "domain" | "world";      // the ONLY reliable "is this a world" flag
  worldConfig?: {
    narratorPersona: string;
    narrativeMode: "reactive" | "proactive";
    characters: { id; name; personality; image?; isUser?; attributes }[];
    objects: { id; name; description; image?; actions: { id; name; instruction }[] }[];
    skipUserCharacterWarning?: boolean;
  };
}
```

`defaultCharacterData` always includes a `worldConfig`, so **check `worldType === "world"`** (`isWorldDomain()`), never the presence of `worldConfig`.

### Chat messages (`app/chat/page.tsx`)

```ts
interface Message {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  reasoningContent?: string;           // streamed "thinking" from reasoning models, shown collapsible
  extraContent?: { id; content; reasoningContent? }[];  // regenerated alternatives (swipe left)
  focusingOnIdx: number;               // 0 = content, n = extraContent[n-1]
  regenerationOptions?: { rewriteBase?; influence?; recalledFlashcards?; recallDomainGuide? };
  stillGenerating: boolean;
}
```

Regenerations don't create new messages. They append to `extraContent` and move `focusingOnIdx`. When you read "the current text" of an assistant message, resolve `focusingOnIdx`.

---

## 6. Storage

### PalMirror Secure (encrypted IndexedDB)

- DB `PalMirrorSecure`, store `secureStore` (`utils/palMirrorSecureUtils.ts`).
- Key derivation: **PBKDF2 (SHA-256, 100,000 iterations) → AES-GCM 256** (`utils/cryptoUtils.ts`). The salt and IV live in the DB. `localStorage.secureMetadata` marks a PIN-based setup (its length is the PIN length).
- The unlocked `CryptoKey` lives **only in memory** on `window.plmSecureSession` (`palMirrorSecureSession.ts`). **A full page reload locks the app.** Pages that need Secure redirect to `/?returnTo=<path>` (`getSecureUnlockURL`), and the home screen routes back after unlock. Use client-side navigation (`router.push`) inside flows.
- Wrong attempts are counted in `PLMSecureAttempts`. Every 5th failure sets `PLMSecureLockUntil` with exponential backoff (30s, 60s, 120s…).
- Passkeys (WebAuthn) wrap the password locally, with no server involved (`PLMSecureWebAuthnContext.tsx`).
- `palMirrorSecureUtils` caches decrypted JSON per key, scoped to the active key and invalidated on writes.

| Secure key | Holds |
|---|---|
| `METADATA{chatId}` | `ChatMetadata` for a chat. For a domain root it also holds `plmex.domain` (memories, attributes, guide, flashcards, world config) |
| `{chatId}` | the encoded message list of that chat |
| `generalSettings` | legacy `{ proxy: { api_key } }` |
| `apiKey_{profileId}` | API key per provider profile |
| `imageGenApiKey` | image generation key |
| `VNSPRITES{rootDomainId}` | VN base sprite, poses, locations, art style (kept separate so chat lists stay light) |
| `recTagScores`, `recDislikedTags`, `recCharHistory` | recommendation profile |

Branch domains use ids like `{domainId}_branch_{name}`.

### localStorage (not secret)

| Key | Purpose |
|---|---|
| `PLMGC_<key>` | global config values (JSON). See [§13](#13-settings-and-global-config) |
| `Proxy_settings` | `{ baseURL, modelName, temperature, reasoningEffort, modelInstructions }` (legacy single provider, still read) |
| `Proxy_profiles` | `ApiProfile[]` with `cascade: { working, priority }` |
| `Proxy_lastActiveId` | selected profile |
| `characterData` | the character for a *new, non-domain* chat (handoff into `/chat`) |
| `userPersonalities` | personas (`UserPersonality[]`, one has `using: true`) |
| `secureMetadata`, `PLMSecureAttempts`, `PLMSecureLockUntil` | Secure UI state |
| `NewcomerDrawer`, `PMPSIDontShowAgain`, `domainIntroNewcomer` | "seen it" flags |

### sessionStorage (page-to-page handoff)

`/chat` reads these on mount and **removes most of them immediately**, so they're one-shot:

| Key | Meaning |
|---|---|
| `chatSelect` | chat id to load (empty means a new chat) |
| `chatAssociatedDomain`, `chatEntryName` | open a new chat inside a domain with this title |
| `chatFromNewDomain` = `"1"` | generate the opening scene instead of using `initialMessage` |
| `chatChapterCast`, `chatParentChapterId`, `chatTimesteps` | world chapter focus, continuation parent, carried timesteps |
| `palmirror_home_visited` | first visit goes to `/discover` |

### Checkpoints

`utils/dbExporter.ts` zips **all of `localStorage` and every IndexedDB database** (via Dexie export) into one file. Loading a checkpoint wipes and replaces everything. Encrypted data stays encrypted inside the zip.

---

## 7. The tag protocol

The model is instructed (by the prompts in `utils/`) to emit these, and the app parses them out of the text. If you change a prompt, keep the format the parser expects.

| Tag | Example | Parsed in | Effect |
|---|---|---|---|
| Status block | `---\nSTATUS:\nMood=Wary\nTrust=30%` | `MessageCard` (`extractStatusData`), chat `changeStatus` | Status chips under the reply. Removed from display |
| Invocation | `` `img-beam` `` (backticks) or a soundbite phrase | `MessageCard` (`invocationTagsDetection`, `phraseDetection`) | Plays `Audio(data)` or shows image `data`. Matched against `invocation.trigger` exactly |
| Memory | `<NEW_MEMORY She likes strawberry jam.>` | chat `extractMemories` → `addDomainMemory` | Memory saved with `associatedMessage`, plus a notification |
| Attribute | `<ATR_CHANGE Trust +2 Courage -3>` | chat `extractAttributeTags` → `setDomainAttributes(relative)` | Attribute value plus history entry, plus a notification |
| Directed attribute (worlds) | `<ATR_CHANGE Bastian Rook Trust +2>` | chat `extractDirectedAttributeTags` → `applyDirectedAttributeChange` | source → target relationship change |
| Timestep | `<TIMESTEP Ash thanks her. Wren softens.>` | chat `extractTimesteps` → `addDomainTimestep` | One line per exchange, used for cross-chat recall and compression |
| World dialogue | `**Old Bastian:** "Come closer, child."` | `utils/worldDialogue.ts` | Speaker cards with a color per character |
| VN direction | `[bg: Lamp Room]`, `[char: Smug]`, `[char: none]` | `vnScriptSysInst.ts` (`proseToVNScript`, `stripVNDirections`) | Background and sprite changes. Stripped before saving |

`cleanAllTags` in `MessageCard` removes `<ATR_CHANGE>`, `<NEW_MEMORY>` and `<TIMESTEP>` from display. `{{char}}` and `{{user}}` are substituted at render time.

---

## 8. The chat pipeline (`app/chat/page.tsx`)

Everything goes through **`handleSendMessage(e, force, regenerate, optionalMessage, userMSGaddOnList, mode, rewriteBase, destination, existingMessage)`**.

| `mode` | Used for | What's appended after the history |
|---|---|---|
| `send` | normal turn, regenerate, opening scene | optional VN instructions, "continue the story" nudge, opening-scene instructions |
| `rewrite` | (UI hidden) enhance the user's draft | `[SYSTEM NOTE] … rewritten, enhanced version …` |
| `suggest` | **Suggest replies… / Reply from prompt** (`MakeReplyModal`) → preview → input | write {{user}}'s reply from a prompt |
| `suggest-bar` | suggestion chips (SuggestionBar, not currently reachable) | `suggestionBarSysInst` |
| `skip-scene` | **Skip to scene…** | `skipPromptBuilder(rewriteBase)` |
| `status-change` | tapping a status chip | the change request |

`destination` is `"chat"` (stream into the message list), `"input"` (fill the textarea, via `MessagePreview` approval) or `"suggest-bar"`.

### Order of operations for a send

1. **Pick the provider.** With `cascadingApiProviders` on, take the highest-priority profile whose `cascade.working !== false` (key from `apiKey_{id}`). Otherwise use `Proxy_settings` plus `generalSettings`. A new `OpenAI` client is created with `dangerouslyAllowBrowser: true` and `HTTP-Referer` / `X-Title` headers.
2. **Push the user message.** A pending world object action becomes `DO <action>, <typed text>`. Action prefixes (`DO/SAY/ASK/STORY`) come from `MessageInput`.
3. **Build the system prompt** with `getSystemMessage()` (`utils/systemMessageGeneration.ts`):
   character and personality, user persona (unless a world defines the player), scenario, **dynamic status** instructions, **invocation** instructions, the **domain instruction** (`buildFullDomainInstruction`: world narrator, timesteps, attributes for non-worlds, memories, then world summary *or* chat history, then domain guide), and finally **custom instructions** (where P3 goes). With `bestEffortSystemCache` it's cached per chat.
4. **Assemble messages.** The focused alternative of each assistant message is used. The first user message gets a status reminder when statuses exist. VN instructions are added when VN mode is on.
5. **Domain extras:** flashcards are rolled (frequency × chance, placed by distance), `buildAssistantRecall` injects cross-chat recall, and **chat compression** (`domainChatCompressor`) replaces messages beyond the depth with their timesteps. Regeneration options (influence, recalled flashcards, guide) are applied to the last user turn.
6. **Stream.** Content and reasoning deltas update the message. `usage.total_tokens` feeds the token counter. In VN mode the stream is also fed to the VN player.
7. **Post-process** (effect on the finished message): extract memories, attributes (or directed attributes in worlds) and timesteps, persist them, and fire notifications.
8. **Persist.** With Secure active, `METADATA{chatId}` and `{chatId}` are written.

### Regeneration and rewind

- **Swipe left** (`MessageCard` drag, needs a fling or more than 100px elastic travel) → `triggerRegenerate` → `regenerateMessage` → `handleSendMessage(..., regenerate=true, existingMessage)`. Before regenerating, `reverseDomainMessage(lastMessageId)` **removes that message's memories, attribute changes and timesteps.**
- **Swipe right** (fast fling) opens **Rewrite Options**: a note plus an influence level from `utils/regenOptInfluence.ts` (0 = loose … 4 = literal).
- **Rewind to here** (long-press menu) truncates and reverses domain effects for removed messages.
- **Alternate greetings:** long-press the first message.

### Message input (`components/chat/MessageInput.tsx`)

- Long-press or right-click the **send button** to open a `ContextMenu`: *Interact with object…* (worlds only, opens a bottom-sheet `Drawer` listing every object and its actions), *Suggest replies…*, *Skip to scene…*.
- World chats show **Do / Say / Ask / Story** prefix buttons and an attached-object-action chip.

---

## 9. Domains in depth (`utils/domainData.ts`)

- **Memories:** `addDomainMemory`, `deleteMemoryFromMessageIfAny`, `getTrueDomainMemories` (only `state: "remembering"`, and only when Secure is unlocked). Users can **Forget** from *Manage memories*.
- **Attributes:** `setDomainAttributes(domainId, msgId, name, value, relative)` updates `value` and pushes `{ associatedMessage, change }` to `history`. `reverseDomainAttribute(domainId, msgIds)` subtracts history changes for those messages. Non-world domains only (worlds use per-character attributes).
- **Timesteps:** stored per chat (`METADATA{chatId}.timesteps`). `structureDomainTimesteps` and `totalChatsFromDomain` feed the history prompt. `domains_timestep_recall` sets the recall depth.
- **Guide:** free text, injected via `getDomainGuideSysInst`, optionally recalled on regeneration.
- **Flashcards:** `{ content, frequency, chance, distance }`. Considered at a set frequency (from start-only to every message), recalled with probability `chance`, and placed closer to or further from the latest turn (`distance`).
- **World summaries** (experiment `domainSummary`): `worldSummarizerSysInst` / `worldSummarizerRefineSysInst`. When an active summary exists, it replaces the per-chat history in the prompt.
- **Branches:** `branchDomain(domainId, name, fromChatId)` is an **async generator** that copies chats, memories and attributes up to a chosen chat into `{domainId}_branch_{name}`. The UI shows progress and warns not to reload.
- **Opening scenes:** new domain chats set `chatFromNewDomain`, so the first assistant message is generated rather than taken from `initialMessage`.

---

## 10. Worlds

- Created by `app/experience/world/create` (genre → name/picture → premise (AI: `worldPremiseSysInst`) → cast → objects → story drive → narrator (AI: `worldNarratorGenSysInst`) → statuses → review). It saves a domain with `worldType: "world"` and lands on `/experience/domain`.
- **Narrator prompt:** `getWorldNarratorSysInst(worldConfig, cast, showDialogueFormat)`. It includes dialogue-marker rules (shown for the first 3 assistant turns), cast focus, the player character, objects and actions, narrative mode, and per-character attributes.
- **Player character:** a cast member with `isUser: true` (exclusive, see `setWorldUserCharacterExclusive`). Without one, chapters fall back to the active persona, after a "Who are you?" prompt.
- **Chapters and continuations:** `ChapterCard` → *Continue chapter* creates a continuation with `parentChapterId` and a cast picker.
- **Unknown speakers:** `worldDialogue.ts` marks names not in the cast. `AddWorldSpeakerDialog` can add them (AI personality via `worldCharacterPersonalitySysInst`).
- **Action prefixes:** `worldActions.ts` parses `DO/SAY/ASK/STORY` and rewrites first person to second person for display ("You say, …").

---

## 11. Visual Novel mode

- Toggle in Settings → Experiments → **Visual Novel interface** (`PLMGC_novelImageGeneration`), then switch **CHAT / VN** in the chat header.
- The model writes **normal prose plus stage directions** (`getVNModeSysInst(name, poses, locations)`). `proseToVNScript` turns a reply into a line script for the player (`advanceNovelMode`). `stripVNDirections` cleans it before saving, **so chat history never contains directions.**
- **Assets** (`VNSpritesDialog`, `VNLocationsTab`, stored at `VNSPRITES{rootDomainId}`): art style (`VN_ART_STYLES`), base sprite, poses (`VN_POSE_PRESETS`: happy, laughing, sad, crying, angry, annoyed, surprised, embarrassed, smug, worried, plus custom ones), and locations (AI-suggested via `vnLocationSuggestionsSysInst`). Images are downscaled and stored as WebP data URLs (`toStoredSpriteImage`).
- **Image generation** (`utils/imageGeneration.ts`): any OpenAI-compatible provider. It auto-detects the `chat` endpoint (image output in chat completions, e.g. Gemini image models on OpenRouter) or the `images` endpoint, and supports aspect ratio, quality, resolution, reference images and transparent backgrounds when the model allows. Settings are `PLMGC_imageGeneration` plus the secure `imageGenApiKey`, with a test panel in Settings.
- **Cutouts** (`spriteCutout.ts`, `CutoutPicker`): *Simple remove* (border color key with tolerance and soft edges, only when the border is one flat color), *AI model* (`onnxruntime-web`, downloaded once, with a progress toast), or *Keep background*.

---

## 12. Characters in and out

- **Create:** `app/experience/create`. *Need some help?* uses `portableAi` to stream a SillyTavern-style personality block with a progress bar. **Export** writes a `.plmc`.
- **`.plmc` format:** a text credit header, a blank line, then **gzip(JSON of CharacterData)** (pako). The importer splits on the second `"\n\n"`. Files whose name contains `ucm` are read as uncompressed JSON.
- **Import** (`components/homescreen/Sidebar.tsx`): `.plmc` or **`.card.png`** (Tavern cards: `chara` EXIF/tEXt chunk, base64 JSON, via `exifreader`). Domain-enabled characters need Secure. They get `METADATA{newId}` and open the domain hub. Non-domain characters go to `localStorage.characterData` and then `/chat`.
- **From a platform** (home → *Get from a platform*): chub.ai links are parsed (`/characters/{author}/{id}`) and fetched from chub's API. JannyAI goes through `pages/api/fetch/jannyCharacter.ts` and is often blocked by Cloudflare, in which case the UI offers *Go to external page*.
- **Discover** (`app/discover`, `DiscoverHero`, `searchUtils.ts`): curated rows plus search across chub.ai and JannyAI (`store/JannyTags.ts` for tag ids). `/search` is the deprecated older page.
- **Recommendations** (`PLMRecSystemContext`): tag scores from visits and chats, likes and blocks, and `buildRecommendationQuery()` → `{ include, exclude }` tags. Persisted in Secure.

---

## 13. Settings and global config

Read with `usePLMGlobalConfig().get(key)` in React, or `PLMGlobalConfigServiceInstance.get(key)` anywhere. Persisted as `localStorage["PLMGC_" + key]`.

| Key | Setting |
|---|---|
| `highend` | Enhanced textures and effects (blur and heavy effects. Gate expensive visuals on this) |
| `tokenCounter` | Response token watching (stopwatch and token count) |
| `limitChatRenders`, `limitChatRendersCount` | render only the last N messages |
| `enterSendsChat` | Enter sends (Shift+Enter for a newline) |
| `autoCloseFormatting` | auto-close `*` and `"` |
| `domains_timestep_recall` | timestep recall depth |
| `domainChatCompressor`, `domainChatCompressorDepth` | compress older messages into timesteps |
| `cascadingApiProviders` | provider fallbacks |
| `haptics` | `navigator.vibrate` (always check this flag before vibrating) |
| `typing` | typewriter effect |
| `cardFlyIn` | home card fly-in animation (experiment) |
| `novelImageGeneration` | Visual Novel interface (experiment) |
| `bestEffortSystemCache` | cache the system prompt per chat (experiment) |
| `domainSummary` | World Summaries (experiment) |
| `developerMode` | debug info, developer bar, logs viewer |
| `imageGeneration` | `{ baseURL, model }` for VN images |

**AI providers** (`components/chat/ChatSettings.tsx`): profiles (`Proxy_profiles`), base URL (default **PalAI** `https://cvai.mhi.im/v1`, community-hosted and sometimes offline), model, API key (Secure), custom instructions (shared across profiles; **Use P3** fills in `pmPropSysInst`), temperature, reasoning effort, chat export/import, and bubble theme. With cascade on, a failing request prompts `CascadeAskToMove` to mark the profile **Dormant** and retry with the next one.

**Personas:** Settings → *Your Personalities* (`components/UserPersonalities.tsx`).

---

## 14. UI conventions

- **Primitives:** `components/ui/*`. Use `Button` variants (`default`, `outline`, `ghost`, `destructive`, and `palmirror` for the gradient Experience style), `Dialog`, `Drawer`, `ContextMenu`, `Select`, `Slider`, `Tabs`, `Checkbox`.
- **Experience styling:** `.palmirror-exc` (animated gradient border) and `.palmirror-exc-text` (pastel gradient text) in `app/globals.css`. Brand gradient: `#ff8ca1 → #ffb3c6 → #8cc1e6 → #9e8ce6`.
- **Motion:** framer-motion springs (stiffness about 100–250, damping about 16–22). Use `AnimateChangeInHeight` for collapsing sections. Keep animations interruptible.
- **Toasts:** `usePMNotification()` → `PMNotify.success/error/info`. Domain events use the Memory and Attribute notification providers.
- **Sheets over popovers on mobile.** Radix `ContextMenu` is triggered by long-press on touch. Anything nested inside it can render off-screen on a phone, so put lists of choices in a `Drawer`.
- **Drawers inside context menus:** open them from `onSelect` (call `e.stopPropagation()`), the same pattern as *Suggest replies…*. If a Radix overlay leaves `body { pointer-events: none }` behind, clear it after the drawer closes, the way `MessageCard` does for its alternate-greeting drawer.
- **Debug logging:** `devLog(message, level, data)` (zustand store, shown in Developer mode). Never log secrets or full chat content at `info` in production paths.

---

## 15. PWA, desktop, deployment

- **PWA:** `@serwist/next` builds `app/sw.ts` into `public/sw.js`. `app/manifest.json` sets standalone display with a black theme.
- **Desktop (Tauri):** `next.config.ts` switches to `output: "export"` with unoptimized images and disables the service worker when `TAURI_ENV_PLATFORM` is set. The Tauri project itself lives on the `feat/tauri` branch, and there is a `tauri` npm script.
- **Hosting:** the public instance is on Vercel (`palmirror.vercel.app`). The only server code is `pages/api/fetch/jannyCharacter.ts`.

---

## 16. How to verify a change

1. `npx tsc --noEmit` and `npm run lint` (existing `<img>` warnings are expected).
2. `npm run dev`, then open the app at **phone size** (DevTools device mode, about 390×844).
3. **Set up an AI:** chat ⚙️ → Base URL of any OpenAI-compatible endpoint (OpenRouter, OpenAI, LM Studio, Ollama `/v1`, …) plus a model. Keys need Secure.
4. **Set up Secure** at `/secure` with a throwaway PIN. Most Experience features (domains, memories, saving, VN assets) silently do nothing without it.
5. Exercise the path you touched:
   - **Chat:** send, swipe left (regenerate), swipe right (rewrite), long-press menu (*Suggest replies*, *Skip to scene*), edit, rewind.
   - **Domain:** import or create a domain character → *Start a new chat* → check memory and attribute notifications → *Manage memories* → start a second chat and check continuity.
   - **World:** create a world with a player character and an object with an action → start a chapter → *Say* / *Do* → *Interact with object*.
   - **VN:** enable the experiment, configure image generation, set up sprites in the domain hub → toggle VN.
6. **Reload test:** a full reload locks Secure. Make sure your page handles the `/?returnTo=` round trip.

---

## 17. Gotchas and rough edges

- **Reload = locked.** The secure session is an in-memory `CryptoKey`. Code that needs Secure must handle the locked state (`getActivePLMSecureSession()` returns `null`) and must not assume data loads after a hard navigation.
- **sessionStorage handoff keys are consumed on read** by `/chat`. If you add a new entry point, set them right before `router.push("/chat")`.
- **`worldConfig` always exists** on domain data. Use `worldType` / `isWorldDomain()`.
- **`setDomainAttributes` returns before it finishes writing** (its promise chain isn't returned). Several attribute changes from one message do read-modify-write in parallel and can overwrite each other. Also, `reverseDomainAttribute` subtracts history changes but never removes those history entries, so reversing the same message id twice double-subtracts. Keep both in mind when touching attribute persistence. (Observed while writing this guide: in-chat Trust/Warmth changes did not show up on the Domain page after a session with swipes and rewrites.)
- **`MessagePreview`** (the *Suggest replies* preview) can overflow its drawer on small screens and cover the *Approve* button when the generated reply is long.
- **World header:** worlds whose name starts with "The" render as "The The …" in the domain hub header.
- **`components/chat/bars/SuggestionBar.tsx`** is wired up but no UI opens it right now (*Suggest replies…* opens `MakeReplyModal`).
- **`processor/invocations.ts`** is empty. Invocation logic lives in `MessageCard`.
- **Reasoning models:** `reasoning_content` deltas render in a collapsible *Thinking* box above the reply.
- **Hydration:** anything reading `localStorage` must run in an effect or behind a `typeof window` guard.
- **Big files:** avoid whole-file rewrites of `app/chat/page.tsx`, `MessageCard.tsx` and `app/experience/domain/page.tsx`. Unrelated churn makes reviews painful.

---

## 18. Pull request checklist

- [ ] Smallest change that fully solves the problem. No drive-by refactors.
- [ ] No new comments unless they explain a non-obvious *why*.
- [ ] `npx tsc --noEmit` and `npm run lint` pass (apart from existing warnings).
- [ ] Tested in the browser at phone width, with Secure on if the feature touches saved data.
- [ ] Prompts changed? Tested with a real model, and tags still parse.
- [ ] No secrets in `localStorage`, logs or URLs.
- [ ] UI change? Add a screenshot or GIF to the PR. README media lives in `.github/readme/`: phone-width GIFs (around 340px wide, ideally under 4 MB) played at **real speed**, with only the AI's thinking pauses fast-forwarded; SVG banners use system fonts and CSS/SMIL animation, no scripts. Always write the name as **PalMirror** (never all caps).
- [ ] PR description says **what** changed, **why**, and **how you tested it**. If an agent did the work, a human should still have run it.
