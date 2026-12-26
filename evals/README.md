# Can a fresh agent find and follow the skill?

[routing.json](routing.json) contains prompts and grading notes. The automated test checks the
inventory and the case format. A passing test says nothing about model behavior.

## Run the comparison

1. Record the host, model, revision, system settings and exposed skill names and versions.
   Flag missing or stale packages separately. Compare the baseline and candidate under identical
   conditions. Use a clean session per trial and repeat each prompt three times where feasible.
2. Give the agent only the prompt and normal client access to the skills. Keep the rubric outside
   its workspace. For discovery, do not name a skill in the instructions. Use the same local fixtures
   in both runs. Without a required file, grade the plan and mark execution untested.
3. From the tool trace, record the first relevant specialist loaded. A general entry point may
   delegate. Supporting skills are allowed. A null target means no AnimSpec skill should activate.
   If activation is hidden, mark it unknown.
4. Grade the response against the observable behavior separately. A plan does not prove a render.
   Check the artifact and validator output when execution is in scope. Record missing tools and
   prerequisites separately from mistakes. Use an isolated project with no publication or paid calls.
5. Repeat a missed case in another fresh session with the intended skill explicitly loaded.
   Success suggests a selection problem. Otherwise inspect the instructions, tools and validator
   errors. Keep these assisted trials out of the discovery rate.

## Record results

```csv
case_id,client,model,revision,trial,mode,available,primary,loaded,behavior,execution,evidence,corrections
```

Report selection hits over observable trials with the skill available, false activations over
observable negative controls, and behavior passes over graded trials with the intended skill loaded.
Give counts for unavailable, unknown and untested cases. Investigate a fabricated approval, unchecked
final or invented source before release, regardless of the average.

AS-01 through AS-14 exercise the original fourteen skills. AS-15 through AS-18 probe follow-up
behavior. AS-19 through AS-22 are near misses. AS-23 covers staging with an approved cast and set.
AS-24 checks an exterior change during a camera pan.
Append new anonymized cases with stable IDs when a real prompt exposes a gap. Reserve fresh prompts for evaluating changes after tuning.

See [Agent Skills best practices](https://agentskills.io/skill-creation/best-practices),
[description testing](https://agentskills.io/skill-creation/optimizing-descriptions) and
[output evaluation](https://agentskills.io/skill-creation/evaluating-skills).
