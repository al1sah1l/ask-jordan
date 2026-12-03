export const STORY_PASSAGE_STYLE = String.raw`
READABILITY AND FORMAT:
- Each narrative passage must contain 100-150 words total. Aim for 120 words.
- This limit applies separately to an introduction, a consequence scene, or a conclusion, not to the whole chapter.
- Use 3-5 short paragraphs with 1-2 sentences each. Separate paragraphs with a blank line (\n\n in JSON strings).
- Put each spoken turn in its own paragraph. Separate dialogue from narration and start a new paragraph whenever the speaker changes.
- Use short, concrete sentences and familiar words. Make the action and the next decision easy to skim.
- Focus on one clear event and its consequence. Cut repeated explanations, recaps, filler, and generic encouragement.
- Keep the narration inside the scene. Do not add praise, pep talks, rhetorical introductions, or motivational summaries addressed to the student.
- Return plain text inside JSON fields: no Markdown headings, bold markers, or code fences. The app supplies section headings.
- Encode line breaks correctly in JSON so the decoded strings contain real newlines, not visible backslash-n text.
- Keep questions to one short sentence and choices to a few words each.
- Keep the learning overview to 1-2 short sentences and no more than 40 words, with 2-3 useful key terms. Do not repeat a general definition of the activity.

PRACTICAL CHALLENGE:
- Give exactly 3 short steps, numbered 1., 2., and 3., with no more than 60 words total. Put each step on its own line (\n in JSON strings), never inline in one paragraph.
- Apply the specific concept taught in the selected activity. Start with an action, then a comparison or observation the student can make.
- Use a 5-15 minute task with ordinary materials or a smartphone. Do not assume specialist equipment or manual camera controls; offer a simple alternative when a tool feature may be unavailable.
- Do not repeat the narrative, add a challenge title, or append a congratulatory sentence.
`.trim();
