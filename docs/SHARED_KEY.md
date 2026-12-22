# Shared AI key

With this set up, nobody on the team, and no judge, has to paste a key. A key saved in the extension's settings still takes priority.

```
Doppler (holds the key) -> Vercel function (uses the key) -> extension (never sees the key)
```

The key cannot go in the extension or this repository. Anyone who installs an extension can read everything inside it.

The server is deployed at `https://permissionlens-ai.vercel.app/api/ai`, and the extension already points to it.

## Set up once

1. **Make a key with a spending limit.** On [OpenRouter](https://openrouter.ai/keys), create a key only for this and give it a small credit limit. The server's address is public, so this limit is what caps the cost.
2. **Create the Vercel project.** From the project folder:

   ```bash
   vercel link --cwd server
   ```

   Create a new project named `permissionlens-ai`.
3. **Put the key in Doppler.** Create a project named `permissionlens`. In its `prd` config add `OPENROUTER_API_KEY`, or `OPENAI_API_KEY`, or both. OpenAI is tried first. `OPENAI_MODEL` and `OPENROUTER_MODEL` are optional.
4. **Connect Doppler to Vercel.** In Doppler, add the [Vercel integration](https://docs.doppler.com/docs/vercel) and sync `prd` to the project's **Production** environment.
5. **Deploy.**

   ```bash
   npm run build:server && vercel deploy --cwd server --prebuilt --prod
   ```

6. **Tell the extension.** Put the production address, ending in `/api/ai`, in `src/shared/hosted.ts` and commit it. The address is not a secret. Everyone then pulls, builds and reloads the extension.

Deploy again after changing a key in Doppler, because Vercel applies new values only to new deployments.

## Run it on your computer

```bash
doppler run -- npm run server
```

Then build the extension with `VITE_HOSTED_AI_URL=http://127.0.0.1:8787/api/ai npm run build`.

## What protects it

- It does two jobs only, reading a policy and answering a question about a report, with our prompts and model.
- Sizes are limited, and each address gets 30 requests in 10 minutes. Vercel can run several copies that count separately, so this slows abuse but does not stop it.
- Other websites cannot call it from a browser.
- It does not log or store requests. Vercel, like any host, sees each caller's IP address.

If the key is misused, delete it at the provider, add a new one in Doppler and deploy again.
