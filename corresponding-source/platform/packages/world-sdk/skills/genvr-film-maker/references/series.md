# Episodes and series

Studio's Scene inspector has a **Production mode: Film / series**. A series is made of episodes; an
episode is a sequence of scenes; a scene is one or more shots (takes) on the timeline.

## Plan before filming

- Read the episode outline and existing scenes. For each new shot, [save the plan](tools.md#planned-shots) with the action, camera and duration. Show the ordered episode plan, cast, dialogue by language and total time in chat. Wait for approval before making new media.
- Keep a **cast sheet** for the series: each character's library ID, saved voice ID per language and
  usual expressions, so every episode sounds and looks the same. Assign the same IDs every time.
- Reuse the same world (or a copy) for recurring places; Build and Filming share the live world.

## Building an episode

1. Prepare cues and any approved voices, close Avatar Live and record with `scene_id`. Inspect the new take and link its video media ID to the correct plan entry with `scene.plan.set`.
2. Continue with the next unfilled entry. Reuse an existing recording for consecutive beats in one approved continuous take.
3. Next scene: add a marker, then use `dialogue_track` with `append:true` and the scene's start.
4. Transitions between scenes: Transitions workspace (`transition.add`); they may trim clips to make
   handles — check timing after adding.
5. Export each episode as the full film; export single shots for review.

## Honest limits

- Each project holds one timeline; a long series is easier as one project per episode.
- Several independent imported cast members in one shot are not guaranteed; the reliable path is
  one acting avatar per take (My avatar), plus scene actors directed by cues.
- Lip sync needs facial controls on the character; check before casting an imported rig.
