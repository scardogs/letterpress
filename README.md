# Out of Sorts

A letterpress studio you can use in the browser. Drag wood type onto the bed of a press, pick your inks, then drag the cylinder across and watch the backwards type turn into a print that reads the right way round.

Out of Sorts is a fictional studio, built as a portfolio project. Nothing is for sale.

**Built with** Next.js 16, React 19, TypeScript, Tailwind CSS 4, shadcn/ui (on Base UI), Zod and sharp. It needs no database, API keys or environment variables.

## What to try

A short tutorial opens on your first visit. **How to print** brings it back.

1. **Drag the red handle** across the bed. The sheet comes up behind the cylinder.
2. Press **Pull another** a few times without inking. Each sheet comes out drier than the last.
3. Press **Clear**, type a word under **Set a line** and set it. Try `PIZZA`: the case only has one Z.
4. **Add a colour**, drag the large sun or disc over your word and pull again. Where the inks cross they mix.
5. Open the print, then download the **300 dpi PNG** or the **PDF of plates**.
6. Copy the link and open it in another browser. The print is stored in the address itself.

Everything works from the keyboard: Tab to a letter, arrow keys to move it (hold Shift for fine steps), Delete to put it back, Ctrl+Z to undo.

## How it works

| Part | Where | What it does |
| --- | --- | --- |
| Typesetting rules | `lib/forme.ts` | Collision, snapping to neighbours, finding the nearest gap, limited letters, line setting |
| Bench state | `lib/bench.ts` | A pure reducer with undo and redo, tested without React |
| Print codes | `lib/code.ts` | Packs a print into a short URL-safe string, bit by bit, with a checksum |
| Ink model | `lib/impression.ts` | Turns flat shapes into a print: dry patches, ink squeeze, overprinting, dents in the paper |
| Image rendering | `lib/server/render.ts` | Runs the ink model on the server at up to 2400 × 3000 pixels |
| PDF plates | `lib/plates.ts` | Writes a vector PDF by hand, with named spot colours and crop marks |
| Press | `components/press/` | Pointer dragging, the cylinder, the type case and ink controls |

**One ink model, two places.** The browser draws the type on a canvas and the server draws it with sharp. Both hand the flat shapes to the same function, so the preview and the downloaded file match closely, down to the grain. The grain is seeded by the sheet number, so a given link always gives the same print.

**The type is outlines, not fonts.** `npm run cut-type` reads three open fonts and writes their shapes to `lib/type-data.json`. The server never has to load a font.

**Links are not trusted.** A code from a URL is checked for length, checksum and every rule of the bench before anything is drawn. A print with overlapping type or six Es is refused, even if the code is well formed. Image sizes come from a fixed list.

**Images are cached for good.** A code fully describes its picture, so image responses are marked immutable and Vercel's CDN can serve repeats.

## Routes

| Route | Purpose |
| --- | --- |
| `/` | The press. `/?set=<code>` opens with a print's type on the bed |
| `/print/[code]` | One print, with its details and downloads |
| `/print/[code]/image?w=480\|960\|2400` | WebP previews, or a 300 dpi PNG at 2400 |
| `/print/[code]/plates` | PDF with a composite and one page per ink |
| `/type` | Every letter and ornament in the case |

Your own recent prints, and whether you have seen the tutorial, are kept in this browser's local storage. Nothing you make is stored on the server.

## Run it

Needs Node 20.9 or newer.

```bash
npm install
npm run dev
```

Checks:

```bash
npm test
npm run lint
npm run typecheck
npm run build
```

## Deploy to Vercel

1. Push this folder to a GitHub repository.
2. In Vercel, choose **Add New → Project** and import the repository.
3. Leave every setting as it is and press **Deploy**. There are no environment variables to add.

Link previews use the production address Vercel provides, so they work without setup.

## Credits

Letter shapes come from [League Gothic](https://github.com/theleagueof/league-gothic), [Ultra](https://fonts.google.com/specimen/Ultra) and [Sancreek](https://fonts.google.com/specimen/Sancreek). League Gothic and Sancreek are under the SIL Open Font License, and Ultra is under Apache 2.0. The licences are in `licenses/`. The ornaments are drawn in `scripts/cut-type.mjs`.
