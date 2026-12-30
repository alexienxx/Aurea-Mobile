# Aurea · Prompt Studio

Turn a few words into a prompt you can take anywhere. Choose a use case, add your own details and compare different versions without losing the choices you made.

**Created by Alexièn · Developed with Codex**

An independent [Arrakis Lab](https://github.com/alexienxx/Arrakis-Lab) project.

![Aurea showing the options for a warm invitation to a colleague alongside the generated prompt](docs/aurea.png)

## Try it locally

This is a **source preview** for the browser, Android and iPhone. The editor works offline and needs no account, API key or AI service. This repository contains no signed app downloads or hosted service.

With [Node.js](https://nodejs.org/) installed, run the following command from the project root.

```sh
node web/build.cjs
```

Open `web/build/index.html` in a current browser. The generated page is self-contained. To use a local server instead, run `node web/serve.cjs` and open [Aurea on this computer](http://127.0.0.1:8422/). Press Ctrl+C to stop the server. Both commands use only Node built-ins.

## Make your first prompt

1. Open **Use case**. Try **Gaming** and pick a fantasy setting, or choose **Agent tasks** and **Write an email**.
2. Enter a phrase and press Enter or tap **+**. Each phrase becomes a removable tag. Try *golden towers*, *waterfalls* and *a lost map*.
3. Choose **Generate**. Use **Regenerate** for another take and **Previous** or **Next** to compare drafts.
4. Review the text and choose **Copy prompt**. If the browser denies clipboard access, copy the selected text manually.

| Use case | An idea to try |
|---|---|
| Agent tasks | Turn a meeting time and a guest list into an invitation brief |
| Companion | Pick a fictional friend and a style of conversation |
| Gaming | Build a quest around a map and a hidden courtyard |
| Role play | Give two characters different clues to a mystery |
| Romance | Write a non-explicit scene between consenting fictional adults |
| Business | Turn an idea into assumptions your team can test |
| Technology | Describe a software change and define how to verify it |
| Everyday life | Plan a week of short practice sessions |
| Creative | Develop a story from an object and a place |

Aurea creates text. It cannot send an email, operate an account or start a chat. Your prompts stay in the editor until you choose to copy them. Use fictional names and avoid sensitive information. The system clipboard can sync across devices. The browser clears a draft on normal navigation or reload. See [privacy and content notes](PRIVACY.md) for limitations.

## Project guide

- [Build and test](DEVELOPMENT.md) includes the platform setup and the limits of the current checks.
- [Shared editor](shared/Aurea.html) contains the catalog, contextual choices and prompt composition.
- [Browser](web), [Android](android) and [iPhone](ios) contain the platform-specific code.
- [Security](SECURITY.md) explains how to report a problem privately.
- [Rights and third-party notices](NOTICE.md) covers the project and its build tools.
