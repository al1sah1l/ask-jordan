import { expect, test } from "bun:test";
import { activitySteps, narrativeParagraphs } from "../web/src/utils/narrative.ts";
import { chapterProgress, explorationPercent } from "../web/src/utils/storyProgress.ts";

test("dialogue and speaker turns stay separate while older dense prose becomes skimmable", () => {
  const prose = "Alex opened the notebook. Jordan pointed to a blank page. The first scene needed a clear goal. Alex wrote one sentence.";
  expect(narrativeParagraphs(prose)).toEqual([
    "Alex opened the notebook. Jordan pointed to a blank page.",
    "The first scene needed a clear goal. Alex wrote one sentence.",
  ]);
  expect(narrativeParagraphs('Alex opened the notebook.\r\n\r\n“Where should we begin?”\r\n“With the main character,” Jordan said.')).toEqual([
    "Alex opened the notebook.", "“Where should we begin?”", "“With the main character,” Jordan said.",
  ]);
});

test("presentation keeps user-generated markup as plain text", () => {
  expect(narrativeParagraphs('<script>alert("test")</script>')).toEqual(['<script>alert("test")</script>']);
  expect(narrativeParagraphs(" \n ")).toEqual([]);
});

test("chapter progress fills at each milestone, including saved reflection completion", () => {
  expect(chapterProgress().percent).toBe(0);
  expect(chapterProgress("first-choice").percent).toBe(25);
  expect(chapterProgress("second-choice").percent).toBe(50);
  expect(chapterProgress("awaiting-reflection").percent).toBe(75);
  expect(chapterProgress("reflected").percent).toBe(100);
});

test("a flattened mini challenge renders as separate steps even when the first number is missing", () => {
  const steps = [
    "Find an action scene nearby, like people running or pets playing.",
    "Take photos using fast shutter speeds to freeze motion clearly.",
    "Compare pictures to see how sharp action looks and what details stand out.",
  ];
  expect(activitySteps(`${steps[0]} 2. ${steps[1]} 3. ${steps[2]}`)).toEqual(steps);
  expect(activitySteps(`1. ${steps[0]} 2. ${steps[1]} 3. ${steps[2]}`)).toEqual(steps);
  expect(activitySteps(steps.map((step, index) => `${index + 1}) ${step}`).join("\r\n"))).toEqual(steps);
  expect(activitySteps(steps.map(step => `• ${step}`).join("\n"))).toEqual(steps);
});

test("challenge formatting preserves multi-sentence steps, decimals, and continued lines", () => {
  expect(activitySteps("1. Set a timer for 2.5 minutes. Keep it nearby.\n2. Take a photo.\nCompare it with your first attempt."))
    .toEqual(["Set a timer for 2.5 minutes. Keep it nearby.", "Take a photo. Compare it with your first attempt."]);
  expect(activitySteps("Set the power to level 2. Compare the results."))
    .toEqual(["Set the power to level 2.", "Compare the results."]);
  expect(activitySteps(" \n ")).toEqual([]);
  expect(activitySteps("1. <script>alert('test')</script> 2. Keep this as text."))
    .toEqual(["<script>alert('test')</script>", "Keep this as text."]);
});

test("exploration progress continues across chapters instead of resetting after each chapter", () => {
  expect(explorationPercent([])).toBe(0);
  expect(explorationPercent([{ stage: "reflected" }])).toBe(33);
  expect(explorationPercent([{ stage: "reflected" }, { stage: "first-choice" }])).toBe(42);
  expect(explorationPercent([{ stage: "reflected" }, { stage: "reflected" }, { stage: "awaiting-reflection" }])).toBe(92);
  expect(explorationPercent([{ stage: "reflected" }, { stage: "reflected" }, { stage: "reflected" }])).toBe(100);
});
