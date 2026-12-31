# Makerbase

Keep a workshop notebook in Home Assistant OS. Group drawings, photos, FreeCAD models and parts by project. See what to buy, estimate the cost and reopen any saved version. Project data stays on your Home Assistant device.

[![Add the Makerbase repository to Home Assistant](https://my.home-assistant.io/badges/supervisor_add_addon_repository.svg)](https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https%3A%2F%2Fgithub.com%2FNyzeix%2FMakerbase)

## Install

1. Click the button above and confirm. To add the repository manually, open **Settings → Apps → Install app → ⋮ → Repositories**, enter `https://github.com/Nyzeix/Makerbase` and select **Add**.
2. Select **Makerbase → Install**. Home Assistant downloads the matching ARM64 or AMD64 image.
3. Before the first start, open **Configuration**. Choose **Default language** (`fr` for French or `en` for English), then **Save**.
4. Select **Start → Open web UI**. Enable **Show in sidebar** for quick access. Switch instantly with **FR** or **EN**. Each browser remembers its choice when local storage is available.

The workshop starts empty. No GitHub account, Samba share or API key is needed. If you already have a local installation, back it up and keep it installed. The repository app uses separate storage.

[User guide](makerbase/DOCS.md) · [Changelog](makerbase/CHANGELOG.md) · [Report an issue](https://github.com/Nyzeix/Makerbase/issues)

![Three sample projects with stock levels and missing parts](docs/workshop.png)

[First launch](docs/empty.png) · [Dark theme](docs/dark.png) · [Project](docs/project.png) · [Mobile](docs/mobile.png) · [Shopping](docs/shopping-dark.png) · [Design](docs/design.md)

<details>
<summary>Development and releases</summary>

Use Python 3.13, Node.js and Docker. Run from the repository root.

```sh
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install -r makerbase/requirements.txt
python3 -m unittest discover -s tests -v
node tests/translations.cjs
python3 -B tests/preview.py --language en
```

Open the printed loopback URL. The preview simulates an Ingress path and deletes its temporary database on exit. Use `--empty` for a blank workshop. For browser tests, install Playwright and Chromium with `npm install --no-save --package-lock=false playwright` and `npx playwright install chromium`.

```sh
node tests/browser.cjs
MAKERBASE_TEST_LANGUAGE=en node tests/browser.cjs
docker build -t makerbase:test makerbase
docker run --rm -i --network none makerbase:test python - < tests/test_app.py
docker run --rm -i --network none makerbase:test python - < tests/docker_smoke.py
```

Update `VERSION` and the changelog on `main`. [GitHub Actions](https://github.com/Nyzeix/Makerbase/actions/workflows/publish.yml) tests both architectures, publishes the images to [GHCR](https://github.com/Nyzeix/Makerbase/pkgs/container/makerbase) and checks anonymous downloads before updating `makerbase/config.yaml`. Pull requests only run checks.

The app serves [Space Grotesk](https://fontsource.org/fonts/space-grotesk) and [JetBrains Mono](https://fontsource.org/fonts/jetbrains-mono) locally. Their SIL Open Font Licenses are in [web/fonts](makerbase/web/fonts).

</details>
