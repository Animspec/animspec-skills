# Direct pronunciation before recording

Listen for names, units, abbreviations and words with more than one reading. In “The lead engineer found a lead pipe,” only the second “lead” rhymes with “red.” A phrase rule for “lead pipe” preserves that distinction. Confirm a person’s preferred pronunciation before reusing it.

## Try a line

Copy [the example audio plan](../examples/pronunciation.json) into a fresh project as `audio-plan.json`. Keep the installed skill’s `providers` and `scripts` directories together. Set `S` to that skill directory. A preview uses Node.js alone.

```sh
node "$S/scripts/audio.mjs" speech audio-plan.json
node "$S/scripts/audio.mjs" speech audio-plan.json log
```

Each row shows the written `text` and the exact `spoken` input. In the example the guest sees “Yesterday I read the API log.” Kokoro receives “Yesterday I red the A P I log.”

## Choose a scope

1. **Plan** — Set `"pronunciation": {"API":"A P I","lead pipe":"led pipe"}` alongside `speakers`. Copy only verified recurring terms into future plans.
2. **Speaker** — Add a map beside a speaker’s `voice` for a particular delivery, such as `"pronunciation":{"SQL":"sequel"}`.
3. **Cue** — Limit a special reading to the relevant sentence.

```json
{
  "id": "log", "layer": "voice", "speaker": "guest", "at": 4,
  "text": "Yesterday I read the API log.",
  "pronunciation": {"Yesterday I read": "Yesterday I red"},
  "file": "takes/log.wav"
}
```

For a complete take, set `"spoken":"The timeout was two hundred fifty milliseconds."` alongside `"text":"The timeout was 250 ms."`. Omit the cue’s own map. The full take bypasses plan and speaker rules. Use plain words. These fields do not interpret IPA or SSML.

Matching is literal and case sensitive at word boundaries. The longest phrase at a position wins. For the same phrase a cue overrides its speaker, which overrides the plan. Replacements run once. The reader applies explicit rules without guessing meaning. For dialogue, add the fields after generating the plan from the text script.

## Audition and verify

With [Kokoro configured](voice.md), use a fresh filename for a revised take or archive the old WAV and its timing file first. The provider writes to the cue’s configured path.

```sh
python "$S/providers/kokoro_say.py" --plan audio-plan.json --only log
```

Listen in the selected voice. Generate remaining cues, rerun dialogue layout where applicable and run `node "$S/scripts/audio.mjs" check audio-plan.json` before mixing. A changed reading invalidates a previous Kokoro take with stored speech metadata. Review older files manually.

Other providers marked `tts` can use the preview’s `spoken` field. Human recordings are unchanged. The Kokoro timing file preserves the original line, its spoken input and raw spoken tokens. Use `audio.mjs words` for written tokens or `dialogue.mjs captions` for subtitles. When an expansion changes token counts, the former reports estimated word times and the latter keeps the line together. Review synchronisation after changing a reading.
