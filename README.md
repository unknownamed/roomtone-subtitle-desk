# Roomtone

Roomtone retimes an SRT subtitle track into the gaps around its existing cues. It keeps the original caption visible for the entire original interval, does not rewrite the text, and allocates no time across an editor-supplied shot cut. All subtitle processing runs in the browser.

## Try the editor

Open [the live desk](https://unknownamed.github.io/roomtone-subtitle-desk/). The supplied five-cue short scene has three captions above the default 17 characters per second. Set maximum extension to zero, then move it to 1.2 seconds. Compare the two timeline rows, select a cue, and export the new SRT. A real file stays on the device.

![Five captions retimed into adjacent gaps](media/workbench.png)

## Allocation

Each original interval is a speech anchor. Each cue can grow by the configured amount on either side, within surrounding anchors and cuts. First the editor finds the greatest feasible common fraction of the requested extra duration, to one part in a thousand and millisecond rounding. Requests are capped at twice the per-side extension. With that minimum preserved, the editor gives any remaining available time to the earliest cue that can use it. When several schedules satisfy the chosen lengths, earlier speech starts are preserved wherever possible by placing cues from the end backwards.

Characters are counted as visible grapheme clusters, including spaces. The target is adjustable. Sound is never analyzed. The editor treats each source interval as protected and uses supplied cuts, so the editor remains responsible for watching the result against the footage. If a source cue already spans a cut, Roomtone leaves that cut within the source interval. The prototype accepts one ordered track of up to 600 cues, with a 2 MB file limit.

## Verification

Run `node verify.mjs`. An independent exhaustive enumerator checked 18,371 legal allocations across 220 short randomized reels. The test compares the optimized vector of durations and verifies containment, shot boundaries and overlap. It also checks multiline SRT round-trip, overlap rejection, combining Hangul and a flag emoji. Browser checks covered sample import, invalid shot cuts, export, 390-pixel layout and the 3-to-0 result in the sample.

To run locally, serve the folder with a static HTTP server, for example `python -m http.server 8000`, then open `http://localhost:8000`.

Built for Silicon Valley Buildathon in December 2026. Application code, sample dialogue, styling and automated tests were developed with an OpenAI assistant under Daegyeom Hwang’s direction. The editor has no third-party fonts, libraries, analytics, or external media dependencies.
