# Lesson shots

## Quiz

```json
{ "quiz": "Which gas does a plant take in from the air?", "options": ["Oxygen", "Carbon dioxide", "Nitrogen"], "answer": 1 }
{ "quiz": "Which gas does a plant take in from the air?", "options": ["Oxygen", "Carbon dioxide", "Nitrogen"], "answer": 1, "reveal": true }
```

The first shot (on the question's sentence) types the question, shows the 2-4 options and runs a countdown ring that
empties smoothly through the shot, including the `<!-- pause N -->` after it. The second (on the answer's sentence)
marks the right option with a tick and dims the others. `"countdown": false` hides the ring.

## Steps

`{ "steps": ["Light", "Water", "Carbon dioxide", "Sugar + oxygen"], "title": "Photosynthesis", "upTo": 3 }`: boxes
joined by arrows, 1-8 of them. With `upTo`, steps 1 to upTo show and step upTo draws on in the accent colour (repeat
the shot with a higher `upTo` on each sentence, so the diagram builds with the explanation). Without it, every step
appears in turn across the shot.

## Word

`{ "word": "la manzana", "say": "lah mahn-SAH-nah", "meaning": "the apple", "example": "Me gusta la manzana." }`: a
vocabulary card. The word types in, then the pronunciation, the meaning and an example. For a language lesson, let one
voice speak the language (a Kokoro voice for it) and the other translate.

## Also available

Cards (`card`), quotes (`quote`), charts (`chart`, with a source), equations and plots from the math kinds: every
collage shot works in a lesson.

## Pacing a lesson

- **Hook with the learner's question**, not the teacher's answer.
- **One idea per sentence**, one shot per sentence; build diagrams over several sentences.
- **Check understanding once or twice** with a quiz; give 3-5 seconds of pause; then let the learner answer aloud.
- **End with a recap shot** (the full diagram) and one sentence that says what they can now do.
