# Using Makerbase

## Start and choose a language

Before starting, open **Configuration → Default language**, select French (`fr`, default) or English (`en`), then **Save → Start → Open web UI**. To change the default later, save and restart Makerbase.

Use **FR** or **EN** for an immediate change, even while editing. A saved browser choice takes priority over the default. Your notes, custom types and file names stay as written. The sun and moon buttons switch themes.

## Create a project

Select **New project**, give it a name and describe its style, purpose and constraints. Choose **Mixed** for mechanical and electronic assemblies or **Other** for a custom type. Select a stage and save. The title block shows the type, stage and version. The progress bar shows how many required parts are available.

Search by name, type, style, text, part or file name. Filter by type or stage. **Archived** projects retain their history and disappear from Shopping.

## Track parts and purchases

Enter the required quantity and stock for each part. Stock is specific to the project. Purchase links and unit prices in euros are optional. An asterisk marks totals that exclude missing prices.

For eight screws at €0.20 each with six in stock, **Shopping** shows two to buy for €0.40. Select **Received** to add the missing quantity and save a version. For partial deliveries, edit the stock manually.

## Add photos and drawings

Drop files into the editor or select them from your device. The first photo is the cover. Use the star to choose another. Without a photo, a generic drawing illustrates the project type. Use the original design file for measurements.

- Photos support JPEG, PNG, WebP, HEIC, HEIF and AVIF up to 52 megapixels.
- Models include FreeCAD, STEP, STL, OBJ, 3MF, IGES, DXF, OpenSCAD and F3D. Makerbase shows embedded FreeCAD thumbnails when available. Download the original to edit it.
- Attach KiCad, Gerber, Arduino, PDF, CSV, text, Markdown, SVG or ZIP files. Zip linked assemblies with their folder structure intact.

Previews are generated locally. Originals are preserved. Each version supports up to 400 part entries and 80 files. Allow up to 64 MiB per file and 128 MiB per request, including form data. Save larger batches in separate versions.

## Review and restore versions

Each save creates a numbered version. Add a label and note to explain a change. Upload a file with the same name and confirm to replace it in the new version. Earlier versions retain the previous file.

Open **Versions → View** to inspect a snapshot. **Restore** copies its details, files and stock into a new version. Check quantities if deliveries arrived since that snapshot.

**Export ZIP** downloads the displayed version with project JSON, a parts CSV and original files. JSON prices are in euro cents. English CSV uses commas and decimal points. French CSV uses semicolons and decimal commas.

## Back up and update

Everyone with access shares one workshop. **Delete** requires the exact project name and permanently removes all versions. Archive projects you might need again.

Include Makerbase in Home Assistant backups. The app stops briefly during backup. Its database at `/data/atelier.sqlite3` holds projects, files and history. A project ZIP covers one version only.

Install updates from the app page after backing up. To roll back, restore a compatible Home Assistant backup. Keep any older local installation until you have verified your data. Its storage is separate from the repository installation.

## Troubleshooting

- **Missing from the store** — Check the repository URL, refresh the app store and check Supervisor logs.
- **Cannot open** — Check Makerbase logs and open the web UI through Home Assistant Ingress. Direct HTTP access is blocked.
- **Save failed** — Check file limits and free space. If another tab saved a newer version, copy your draft text before reopening the project.
