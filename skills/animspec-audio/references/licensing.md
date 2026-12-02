# Licensing discipline

Applies to every library track and effect.

1. **Save the proof with the file.** The track page (saved as PDF or HTML), the download receipt and the licence terms go
   in the project (`licences/`), named after the cue. Set `source.licence.proof`. The deliverable and its rights travel together.
2. **Credits.** Every CC-BY item and every credit-code track needs its line: put it in `source.licence.credit`;
   `audio.mjs credits` collects them for the description. Keep a running list per channel as well.
3. **Royalty-free is not rule-free.** Redistributing a library track on its own is prohibited everywhere. A Content ID claim
   on a legally used track is a dispute you win with the saved proof.
4. **Pull at production time.** Terms change: the proof should show the terms in force the day you downloaded.
5. **Generated audio** (Kokoro, the chip synth, the user's Suno account) needs no proof file, but say who made it in `rights`.

`audio.mjs check` fails a library cue without a licence name, URL and an existing proof file, and a CC-BY cue without a credit.
